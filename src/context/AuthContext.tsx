import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_WORKSPACE_ID,
  OWNER_DISPLAY_USERNAME,
  OWNER_FIREBASE_EMAIL,
} from '../i18n/translations';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  resolveLoginIdentifier,
} from '../lib/firebase';
import { Workspace } from '../types/models';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  workspace: Workspace | null;
  workspaceLoading: boolean;
  signInWithIdentifier: (identifier: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  resetPassword: (identifier: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setWorkspace(null);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !user.email) {
      setWorkspace(null);
      setWorkspaceLoading(false);
      return;
    }

    let cancelled = false;
    let unsubWorkspace: (() => void) | undefined;

    async function resolveWorkspace() {
      if (!user || !user.email) return;
      setWorkspaceLoading(true);
      const userEmail = user.email;
      const isPrimaryOwner = userEmail.toLowerCase() === OWNER_FIREBASE_EMAIL.toLowerCase();

      try {
        let targetWorkspaceId: string | null = null;

        // 1. Check if user is already a member/partner of any existing workspace
        const wsQuery = query(
          collection(db, 'workspaces'),
          where('partnerEmails', 'array-contains', userEmail)
        );
        const wsSnap = await getDocs(wsQuery).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'workspaces')
        );

        if (!wsSnap.empty) {
          // Prefer the primary shared workspace if multiple exist
          const primaryMatch = wsSnap.docs.find((d) => d.id === DEFAULT_WORKSPACE_ID);
          targetWorkspaceId = primaryMatch ? primaryMatch.id : wsSnap.docs[0].id;
          const wsData = (primaryMatch || wsSnap.docs[0]).data() as Workspace;

          if (!wsData.memberUids.includes(user.uid) && wsData.memberUids.length < 5) {
            await updateDoc(doc(db, 'workspaces', targetWorkspaceId), {
              memberUids: [...wsData.memberUids, user.uid],
              updatedAt: serverTimestamp(),
            }).catch((err) =>
              handleFirestoreError(err, OperationType.UPDATE, `workspaces/${targetWorkspaceId}`)
            );
          }
        } else if (isPrimaryOwner) {
          // 2. Primary owner creates or connects to the canonical 'pink-box-ain-zerga' workspace
          const defaultRef = doc(db, 'workspaces', DEFAULT_WORKSPACE_ID);
          const defaultSnap = await getDoc(defaultRef).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `workspaces/${DEFAULT_WORKSPACE_ID}`)
          );
          if (!defaultSnap.exists()) {
            await setDoc(defaultRef, {
              id: DEFAULT_WORKSPACE_ID,
              ownerId: user.uid,
              ownerEmail: userEmail,
              businessName: 'Pink Box Ain Zerga',
              currency: 'DZD',
              partnerEmails: [userEmail],
              memberUids: [user.uid],
              partner1Name: 'الشريك 1 / Associé 1',
              partner2Name: 'الشريك 2 / Associé 2',
              partner1SharePercent: 50,
              partner2SharePercent: 50,
              lowStockThreshold: 5,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }).catch((err) =>
              handleFirestoreError(err, OperationType.CREATE, `workspaces/${DEFAULT_WORKSPACE_ID}`)
            );
          }
          targetWorkspaceId = DEFAULT_WORKSPACE_ID;
        } else {
          // 3. Another verified user creates their own isolated workspace
          const personalWsId = `ws_${user.uid}`;
          const personalRef = doc(db, 'workspaces', personalWsId);
          const personalSnap = await getDoc(personalRef).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `workspaces/${personalWsId}`)
          );
          if (!personalSnap.exists()) {
            await setDoc(personalRef, {
              id: personalWsId,
              ownerId: user.uid,
              ownerEmail: userEmail,
              businessName: 'Pink Box Ain Zerga',
              currency: 'DZD',
              partnerEmails: [userEmail],
              memberUids: [user.uid],
              partner1Name: user.displayName || 'الشريك 1',
              partner2Name: 'الشريك 2',
              partner1SharePercent: 50,
              partner2SharePercent: 50,
              lowStockThreshold: 5,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }).catch((err) =>
              handleFirestoreError(err, OperationType.CREATE, `workspaces/${personalWsId}`)
            );
          }
          targetWorkspaceId = personalWsId;
        }

        if (cancelled || !targetWorkspaceId) return;

        // Ensure private user profile doc exists
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef).catch((err) =>
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`)
        );
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            email: userEmail,
            displayName: user.displayName || (isPrimaryOwner ? OWNER_DISPLAY_USERNAME : userEmail.split('@')[0]),
            role: isPrimaryOwner ? 'owner' : 'partner',
            workspaceId: targetWorkspaceId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`)
          );
        }

        if (cancelled) return;

        // Subscribe to real-time workspace updates
        const wsPath = `workspaces/${targetWorkspaceId}`;
        unsubWorkspace = onSnapshot(
          doc(db, 'workspaces', targetWorkspaceId),
          (snap) => {
            if (snap.exists()) {
              setWorkspace({ ...(snap.data() as Workspace), id: snap.id });
            }
            setWorkspaceLoading(false);
          },
          (err) => handleFirestoreError(err, OperationType.GET, wsPath)
        );
      } catch (err) {
        setWorkspaceLoading(false);
        throw err;
      }
    }

    void resolveWorkspace();

    return () => {
      cancelled = true;
      if (unsubWorkspace) unsubWorkspace();
    };
  }, [authReady, user, user?.emailVerified]);

  const signInWithIdentifier = async (identifier: string, password: string) => {
    const email = resolveLoginIdentifier(identifier);
    await signInWithEmailAndPassword(auth, email, password);
  };

  const registerWithEmail = async (email: string, password: string, displayName: string) => {
    const resolvedEmail = resolveLoginIdentifier(email);
    const cred = await createUserWithEmailAndPassword(auth, resolvedEmail, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) });
    }
    await sendEmailVerification(cred.user);
  };

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const sendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshVerification = async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    setUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
    return Boolean(auth.currentUser?.emailVerified);
  };

  const resetPassword = async (identifier: string) => {
    const email = resolveLoginIdentifier(identifier);
    await sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        workspace,
        workspaceLoading,
        signInWithIdentifier,
        registerWithEmail,
        signInWithGoogle,
        sendVerification,
        refreshVerification,
        resetPassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
