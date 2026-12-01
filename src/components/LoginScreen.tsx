import React, { useState } from 'react';
import { Eye, EyeOff, Globe, Lock, Mail, RefreshCw, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OWNER_DISPLAY_USERNAME, TRANSLATIONS } from '../i18n/translations';
import { Language } from '../types/models';

interface LoginScreenProps {
  lang: Language;
  onToggleLang: () => void;
}

export function LoginScreen({ lang, onToggleLang }: LoginScreenProps) {
  const t = TRANSLATIONS[lang];
  const {
    user,
    signInWithIdentifier,
    registerWithEmail,
    signInWithGoogle,
    sendVerification,
    refreshVerification,
    resetPassword,
    logout,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState(OWNER_DISPLAY_USERNAME);
  const [displayName, setDisplayName] = useState(OWNER_DISPLAY_USERNAME);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [bannerImgOk, setBannerImgOk] = useState(true);
  const [emblemImgOk, setEmblemImgOk] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!identifier.trim() || password.length < 6) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة مرور لا تقل عن 6 أحرف.'
          : 'Veuillez saisir votre identifiant/e-mail et un mot de passe d’au moins 6 caractères.'
      );
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithIdentifier(identifier, password);
      } else {
        await registerWithEmail(identifier, password, displayName);
        setInfoMsg(t.verifyEmailSentMsg);
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password')) {
        setErrorMsg(
          lang === 'ar'
            ? 'بيانات الدخول غير صحيحة. تأكد من كلمة المرور أو فعّل البريد الإلكتروني في Firebase Auth.'
            : 'Identifiants incorrects. Vérifiez le mot de passe.'
        );
      } else if (code.includes('auth/user-not-found')) {
        setErrorMsg(
          lang === 'ar'
            ? 'لم يتم العثور على حساب بهذا البريد. يمكنك إنشاء حساب جديد أو الدخول بحساب Google.'
            : 'Aucun compte trouvé avec cet e-mail. Créez un compte ou continuez avec Google.'
        );
      } else if (code.includes('auth/email-already-in-use')) {
        setErrorMsg(
          lang === 'ar'
            ? 'هذا البريد الإلكتروني مسجل مسبقاً. اختر تسجيل الدخول.'
            : 'Cet e-mail est déjà enregistré. Passez en mode connexion.'
        );
      } else {
        setErrorMsg(code || t.requiredField);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!identifier.trim()) {
      setErrorMsg(t.requiredField);
      return;
    }
    setBusy(true);
    try {
      await resetPassword(identifier);
      setInfoMsg(t.resetSent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.requiredField);
    } finally {
      setBusy(false);
    }
  };

  // Email verification gate if signed in via Email/Password with emailVerified === false
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-[#111113]">{t.brandName}</span>
            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[44px] px-3 text-xs font-semibold text-zinc-700 hover:text-[#111113] border border-zinc-200 rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>{t.switchLang}</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[#111113]">{t.verifyEmailTitle}</h1>
            <p className="text-sm text-zinc-600 leading-relaxed">{t.verifyEmailDesc}</p>
            <p className="text-xs font-mono-num text-[#9D174D] pt-1">{user.email}</p>
          </div>

          {infoMsg && (
            <div className="p-3 rounded-xl bg-pink-50 border border-pink-200 text-xs text-[#9D174D] font-medium">
              {infoMsg}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  const ok = await refreshVerification();
                  if (!ok) {
                    setInfoMsg(
                      lang === 'ar'
                        ? 'لم يتم تأكيد البريد بعد. افتح رابط التفعيل في بريدك ثم أعد المحاولة.'
                        : 'E-mail pas encore vérifié. Cliquez sur le lien reçu puis réessayez.'
                    );
                  }
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.refreshVerifyBtn}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await sendVerification();
                  setInfoMsg(t.verifyEmailSentMsg);
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : t.requiredField);
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full min-h-[46px] rounded-xl border border-zinc-200 text-sm font-semibold text-[#111113] hover:bg-zinc-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>{t.resendVerifyBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="w-full min-h-[44px] text-xs font-semibold text-zinc-500 hover:text-[#111113] cursor-pointer"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFB] flex flex-col justify-center p-4 sm:p-6 lg:p-10">
      <div className="max-w-5xl w-full mx-auto bg-white border border-zinc-200 rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-2">
        {/* Visual Brand Panel */}
        <div className="relative bg-[#111113] text-white flex flex-col justify-between p-6 sm:p-8 lg:p-10 min-h-[260px] lg:min-h-[600px]">
          {bannerImgOk && (
            <img
              src="/src/assets/images/pink_box_boutique_1796166773056.jpg"
              alt="Pink Box Ain Zerga"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgOk(false)}
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {emblemImgOk ? (
                <img
                  src="/src/assets/images/pink_box_emblem_1796166769962.jpg"
                  alt="Pink Box"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemImgOk(false)}
                  className="w-11 h-11 rounded-xl object-cover border border-white/20"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-[#D9467A] flex items-center justify-center font-bold text-white">
                  PB
                </div>
              )}
              <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
                {t.brandName}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleLang}
              className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-4 h-4" />
              <span>{t.switchLang}</span>
            </button>
          </div>

          <div className="relative z-10 space-y-3 pt-12">
            <p className="text-xs font-semibold text-[#F472B6] tracking-wide">
              {t.brandTagline}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-balance">
              {t.loginTitle}
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed max-w-md">
              {t.loginSubtitle}
            </p>
          </div>
        </div>

        {/* Auth Form Panel */}
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-6">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
            <h2 className="text-xl font-bold text-[#111113]">
              {mode === 'login' ? t.signInBtn : t.createAccountBtn}
            </h2>
            <span className="text-xs font-medium text-zinc-500">
              {OWNER_DISPLAY_USERNAME} · DZD
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-700">
                  {t.emp.fullName}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={80}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">
                {t.usernameOrEmailLabel}
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t.usernameOrEmailPlaceholder}
                  autoComplete="username"
                  className="w-full min-h-[46px] ps-10 pe-3.5 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  required
                />
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                {t.usernameMappingHint}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-zinc-700">
                  {t.passwordLabel}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-medium text-[#D9467A] hover:underline cursor-pointer"
                  >
                    {t.forgotPassword}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full min-h-[46px] ps-10 pe-12 rounded-xl border border-zinc-200 text-sm focus:outline-none focus:border-[#D9467A]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-[#111113] absolute top-1/2 -translate-y-1/2 end-0.5 cursor-pointer"
                  aria-label="Toggle password"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="p-3 rounded-xl bg-pink-50 border border-pink-200 text-xs text-[#9D174D] font-medium">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#111113] text-white text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {busy ? t.loading : mode === 'login' ? t.signInBtn : t.createAccountBtn}
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-zinc-200 w-full" />
            <span className="bg-white px-3 text-xs text-zinc-400 whitespace-nowrap">
              {t.orContinueWith}
            </span>
            <div className="border-t border-zinc-200 w-full" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full min-h-[48px] rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-[#111113] text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            <span className="w-5 h-5 rounded-full bg-[#FDF2F8] text-[#D9467A] font-bold text-xs flex items-center justify-center">
              G
            </span>
            <span>{t.googleSignIn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'login' ? 'register' : 'login'));
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className="w-full min-h-[44px] text-xs font-semibold text-zinc-600 hover:text-[#D9467A] transition-colors cursor-pointer"
          >
            {mode === 'login' ? t.switchToRegister : t.switchToLogin}
          </button>
        </div>
      </div>
    </div>
  );
}
