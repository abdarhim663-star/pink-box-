import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { clampString } from '../lib/validation';
import {
  BLUEPRINT_LIMITS,
  Employee,
  Expense,
  PartnerLedgerEntry,
  Product,
  Purchase,
  RentalBooking,
  Sale,
  WorkspaceBackupPayload,
} from '../types/models';
import { useAuth } from './AuthContext';

interface StoreContextValue {
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  rentals: RentalBooking[];
  employees: Employee[];
  partnerLedger: PartnerLedgerEntry[];
  loading: boolean;

  addProduct: (input: Omit<Product, 'id' | 'ownerId' | 'memberEmails' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProduct: (id: string, input: Partial<Omit<Product, 'id' | 'ownerId' | 'createdAt'>>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  recordSale: (input: {
    productId: string;
    quantity: number;
    unitPrice: number;
    employeeName?: string;
    customerName?: string;
    soldAt: string;
    notes?: string;
  }) => Promise<void>;
  deleteSale: (sale: Sale) => Promise<void>;

  recordPurchase: (input: {
    supplierName: string;
    productId: string;
    quantity: number;
    unitPurchasePrice: number;
    purchasedAt: string;
    notes?: string;
  }) => Promise<void>;
  deletePurchase: (purchase: Purchase) => Promise<void>;

  addExpense: (input: Omit<Expense, 'id' | 'ownerId' | 'memberEmails' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateExpense: (id: string, input: Partial<Omit<Expense, 'id' | 'ownerId' | 'createdBy' | 'createdAt'>>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  addRental: (input: Omit<RentalBooking, 'id' | 'ownerId' | 'memberEmails' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateRental: (id: string, input: Partial<Omit<RentalBooking, 'id' | 'ownerId' | 'createdBy' | 'createdAt'>>) => Promise<void>;
  deleteRental: (id: string) => Promise<void>;

  addEmployee: (input: Omit<Employee, 'id' | 'ownerId' | 'memberEmails' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateEmployee: (id: string, input: Partial<Omit<Employee, 'id' | 'ownerId' | 'createdAt'>>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;

  addPartnerEntry: (input: Omit<PartnerLedgerEntry, 'id' | 'ownerId' | 'memberEmails' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deletePartnerEntry: (id: string) => Promise<void>;

  updatePartnershipSettings: (input: {
    partner1Name: string;
    partner2Name: string;
    partner1SharePercent: number;
    partner2SharePercent: number;
    lowStockThreshold?: number;
  }) => Promise<void>;

  updatePartnerEmails: (partnerEmails: string[]) => Promise<void>;
  restoreBackup: (payload: WorkspaceBackupPayload) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady, workspace } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [rentals, setRentals] = useState<RentalBooking[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [partnerLedger, setPartnerLedger] = useState<PartnerLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !user.email || !workspace) {
      setProducts([]);
      setSales([]);
      setPurchases([]);
      setExpenses([]);
      setRentals([]);
      setEmployees([]);
      setPartnerLedger([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const wsId = workspace.id;
    const userEmail = user.email;
    let settledCount = 0;
    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= 7) setLoading(false);
    };

    const sub = <T extends { id: string }>(
      subName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      sortFn?: (a: T, b: T) => number
    ) => {
      const path = `workspaces/${wsId}/${subName}`;
      const q = query(
        collection(db, 'workspaces', wsId, subName),
        where('memberEmails', 'array-contains', userEmail)
      );
      return onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
          if (sortFn) items.sort(sortFn);
          setter(items);
          markSettled();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, path)
      );
    };

    const unsubs = [
      sub<Product>('products', setProducts, (a, b) => a.name.localeCompare(b.name)),
      sub<Sale>('sales', setSales, (a, b) => b.soldAt.localeCompare(a.soldAt)),
      sub<Purchase>('purchases', setPurchases, (a, b) => b.purchasedAt.localeCompare(a.purchasedAt)),
      sub<Expense>('expenses', setExpenses, (a, b) => b.expenseDate.localeCompare(a.expenseDate)),
      sub<RentalBooking>('rentals', setRentals, (a, b) => b.rentalDate.localeCompare(a.rentalDate)),
      sub<Employee>('employees', setEmployees, (a, b) => a.fullName.localeCompare(b.fullName)),
      sub<PartnerLedgerEntry>('partnerLedger', setPartnerLedger, (a, b) => b.entryDate.localeCompare(a.entryDate)),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, workspace?.id, user?.email, user?.emailVerified]);

  const requireContext = () => {
    if (!user || !workspace) throw new Error('Not authenticated or workspace unavailable');
    return {
      wsId: workspace.id,
      ownerId: workspace.ownerId,
      memberEmails: workspace.partnerEmails.slice(0, BLUEPRINT_LIMITS.MAX_MEMBERS),
      uid: user.uid,
    };
  };

  // --- Products ---
  const addProduct: StoreContextValue['addProduct'] = async (input) => {
    const { wsId, ownerId, memberEmails } = requireContext();
    const ref = doc(collection(db, 'workspaces', wsId, 'products'));
    const path = `workspaces/${wsId}/products/${ref.id}`;
    const payload: Record<string, unknown> = {
      ownerId,
      memberEmails,
      name: clampString(input.name, BLUEPRINT_LIMITS.NAME_MAX_LEN),
      category: clampString(input.category, BLUEPRINT_LIMITS.CATEGORY_MAX_LEN),
      purchasePrice: input.purchasePrice,
      sellingPrice: input.sellingPrice,
      quantityPurchased: input.quantityPurchased,
      quantityRemaining: input.quantityRemaining,
      minStockAlert: input.minStockAlert,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.sku?.trim()) payload.sku = clampString(input.sku, BLUEPRINT_LIMITS.SKU_MAX_LEN);
    if (input.notes?.trim()) payload.notes = clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX_LEN);

    try {
      await setDoc(ref, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateProduct: StoreContextValue['updateProduct'] = async (id, input) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/products/${id}`;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.name !== undefined) updates.name = clampString(input.name, BLUEPRINT_LIMITS.NAME_MAX_LEN);
    if (input.category !== undefined) updates.category = clampString(input.category, BLUEPRINT_LIMITS.CATEGORY_MAX_LEN);
    if (input.sku !== undefined && input.sku.trim()) updates.sku = clampString(input.sku, BLUEPRINT_LIMITS.SKU_MAX_LEN);
    if (input.purchasePrice !== undefined) updates.purchasePrice = input.purchasePrice;
    if (input.sellingPrice !== undefined) updates.sellingPrice = input.sellingPrice;
    if (input.quantityPurchased !== undefined) updates.quantityPurchased = input.quantityPurchased;
    if (input.quantityRemaining !== undefined) updates.quantityRemaining = input.quantityRemaining;
    if (input.minStockAlert !== undefined) updates.minStockAlert = input.minStockAlert;
    if (input.notes !== undefined && input.notes.trim()) updates.notes = clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX_LEN);

    try {
      await updateDoc(doc(db, 'workspaces', wsId, 'products', id), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteProduct = async (id: string) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/products/${id}`;
    try {
      await deleteDoc(doc(db, 'workspaces', wsId, 'products', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // --- Sales (Atomic transaction updating product stock) ---
  const recordSale: StoreContextValue['recordSale'] = async (input) => {
    const { wsId, ownerId, memberEmails, uid } = requireContext();
    const productRef = doc(db, 'workspaces', wsId, 'products', input.productId);
    const saleRef = doc(collection(db, 'workspaces', wsId, 'sales'));
    const path = `workspaces/${wsId}/sales/${saleRef.id}`;

    try {
      await runTransaction(db, async (tx) => {
        const productSnap = await tx.get(productRef);
        if (!productSnap.exists()) {
          throw new Error('PRODUCT_NOT_FOUND');
        }
        const product = productSnap.data() as Product;
        if (product.quantityRemaining < input.quantity) {
          throw new Error('INSUFFICIENT_STOCK');
        }

        const unitCost = product.purchasePrice;
        const totalAmount = Math.round(input.unitPrice * input.quantity * 100) / 100;
        const profit = Math.round((input.unitPrice - unitCost) * input.quantity * 100) / 100;

        tx.update(productRef, {
          quantityRemaining: product.quantityRemaining - input.quantity,
          updatedAt: serverTimestamp(),
        });

        const saleDoc: Record<string, unknown> = {
          ownerId,
          memberEmails,
          productId: input.productId,
          productName: clampString(product.name, BLUEPRINT_LIMITS.NAME_MAX_LEN),
          category: clampString(product.category, BLUEPRINT_LIMITS.CATEGORY_MAX_LEN),
          quantity: input.quantity,
          unitPrice: input.unitPrice,
          unitCost,
          totalAmount,
          profit,
          soldAt: clampString(input.soldAt, BLUEPRINT_LIMITS.DATE_MAX_LEN),
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.employeeName?.trim()) saleDoc.employeeName = clampString(input.employeeName, 80);
        if (input.customerName?.trim()) saleDoc.customerName = clampString(input.customerName, 100);
        if (input.notes?.trim()) saleDoc.notes = clampString(input.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);

        tx.set(saleRef, saleDoc);
      });
    } catch (err) {
      if (err instanceof Error && (err.message === 'INSUFFICIENT_STOCK' || err.message === 'PRODUCT_NOT_FOUND')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteSale = async (sale: Sale) => {
    const { wsId } = requireContext();
    const saleRef = doc(db, 'workspaces', wsId, 'sales', sale.id);
    const productRef = doc(db, 'workspaces', wsId, 'products', sale.productId);
    const path = `workspaces/${wsId}/sales/${sale.id}`;
    try {
      await runTransaction(db, async (tx) => {
        const prodSnap = await tx.get(productRef);
        if (prodSnap.exists()) {
          const prod = prodSnap.data() as Product;
          tx.update(productRef, {
            quantityRemaining: prod.quantityRemaining + sale.quantity,
            updatedAt: serverTimestamp(),
          });
        }
        tx.delete(saleRef);
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // --- Purchases (Atomic transaction incrementing product stock) ---
  const recordPurchase: StoreContextValue['recordPurchase'] = async (input) => {
    const { wsId, ownerId, memberEmails, uid } = requireContext();
    const productRef = doc(db, 'workspaces', wsId, 'products', input.productId);
    const purchaseRef = doc(collection(db, 'workspaces', wsId, 'purchases'));
    const path = `workspaces/${wsId}/purchases/${purchaseRef.id}`;

    try {
      await runTransaction(db, async (tx) => {
        const productSnap = await tx.get(productRef);
        if (!productSnap.exists()) {
          throw new Error('PRODUCT_NOT_FOUND');
        }
        const product = productSnap.data() as Product;
        const totalCost = Math.round(input.unitPurchasePrice * input.quantity * 100) / 100;

        tx.update(productRef, {
          quantityPurchased: product.quantityPurchased + input.quantity,
          quantityRemaining: product.quantityRemaining + input.quantity,
          purchasePrice: input.unitPurchasePrice,
          updatedAt: serverTimestamp(),
        });

        const purchaseDoc: Record<string, unknown> = {
          ownerId,
          memberEmails,
          supplierName: clampString(input.supplierName, BLUEPRINT_LIMITS.NAME_MAX_LEN),
          productId: input.productId,
          productName: clampString(product.name, BLUEPRINT_LIMITS.NAME_MAX_LEN),
          quantity: input.quantity,
          unitPurchasePrice: input.unitPurchasePrice,
          totalCost,
          purchasedAt: clampString(input.purchasedAt, BLUEPRINT_LIMITS.DATE_MAX_LEN),
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (input.notes?.trim()) purchaseDoc.notes = clampString(input.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);

        tx.set(purchaseRef, purchaseDoc);
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'PRODUCT_NOT_FOUND') {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deletePurchase = async (purchase: Purchase) => {
    const { wsId } = requireContext();
    const purchaseRef = doc(db, 'workspaces', wsId, 'purchases', purchase.id);
    const productRef = doc(db, 'workspaces', wsId, 'products', purchase.productId);
    const path = `workspaces/${wsId}/purchases/${purchase.id}`;
    try {
      await runTransaction(db, async (tx) => {
        const prodSnap = await tx.get(productRef);
        if (prodSnap.exists()) {
          const prod = prodSnap.data() as Product;
          tx.update(productRef, {
            quantityPurchased: Math.max(0, prod.quantityPurchased - purchase.quantity),
            quantityRemaining: Math.max(0, prod.quantityRemaining - purchase.quantity),
            updatedAt: serverTimestamp(),
          });
        }
        tx.delete(purchaseRef);
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // --- Expenses ---
  const addExpense: StoreContextValue['addExpense'] = async (input) => {
    const { wsId, ownerId, memberEmails, uid } = requireContext();
    const ref = doc(collection(db, 'workspaces', wsId, 'expenses'));
    const path = `workspaces/${wsId}/expenses/${ref.id}`;
    const payload: Record<string, unknown> = {
      ownerId,
      memberEmails,
      category: input.category,
      title: clampString(input.title, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      amount: input.amount,
      expenseDate: clampString(input.expenseDate, BLUEPRINT_LIMITS.DATE_MAX_LEN),
      isSharedPartnerExpense: input.isSharedPartnerExpense,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.notes?.trim()) payload.notes = clampString(input.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
    try {
      await setDoc(ref, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateExpense: StoreContextValue['updateExpense'] = async (id, input) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/expenses/${id}`;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.category !== undefined) updates.category = input.category;
    if (input.title !== undefined) updates.title = clampString(input.title, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
    if (input.amount !== undefined) updates.amount = input.amount;
    if (input.expenseDate !== undefined) updates.expenseDate = clampString(input.expenseDate, BLUEPRINT_LIMITS.DATE_MAX_LEN);
    if (input.isSharedPartnerExpense !== undefined) updates.isSharedPartnerExpense = input.isSharedPartnerExpense;
    if (input.notes !== undefined && input.notes.trim()) updates.notes = clampString(input.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
    try {
      await updateDoc(doc(db, 'workspaces', wsId, 'expenses', id), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteExpense = async (id: string) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/expenses/${id}`;
    try {
      await deleteDoc(doc(db, 'workspaces', wsId, 'expenses', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // --- Rentals & Decoration ---
  const addRental: StoreContextValue['addRental'] = async (input) => {
    const { wsId, ownerId, memberEmails, uid } = requireContext();
    const ref = doc(collection(db, 'workspaces', wsId, 'rentals'));
    const path = `workspaces/${wsId}/rentals/${ref.id}`;
    const payload: Record<string, unknown> = {
      ownerId,
      memberEmails,
      serviceType: input.serviceType,
      itemName: clampString(input.itemName, BLUEPRINT_LIMITS.TITLE_MAX_LEN),
      customerName: clampString(input.customerName, BLUEPRINT_LIMITS.NAME_MAX_LEN),
      customerPhone: clampString(input.customerPhone, BLUEPRINT_LIMITS.PHONE_MAX_LEN),
      bookingDate: clampString(input.bookingDate, BLUEPRINT_LIMITS.DATE_MAX_LEN),
      rentalDate: clampString(input.rentalDate, BLUEPRINT_LIMITS.DATE_MAX_LEN),
      returnDate: clampString(input.returnDate, BLUEPRINT_LIMITS.DATE_MAX_LEN),
      price: input.price,
      depositPaid: input.depositPaid,
      paymentStatus: input.paymentStatus,
      returnStatus: input.returnStatus,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.notes?.trim()) payload.notes = clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX_LEN);
    try {
      await setDoc(ref, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateRental: StoreContextValue['updateRental'] = async (id, input) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/rentals/${id}`;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.serviceType !== undefined) updates.serviceType = input.serviceType;
    if (input.itemName !== undefined) updates.itemName = clampString(input.itemName, BLUEPRINT_LIMITS.TITLE_MAX_LEN);
    if (input.customerName !== undefined) updates.customerName = clampString(input.customerName, BLUEPRINT_LIMITS.NAME_MAX_LEN);
    if (input.customerPhone !== undefined) updates.customerPhone = clampString(input.customerPhone, BLUEPRINT_LIMITS.PHONE_MAX_LEN);
    if (input.bookingDate !== undefined) updates.bookingDate = clampString(input.bookingDate, BLUEPRINT_LIMITS.DATE_MAX_LEN);
    if (input.rentalDate !== undefined) updates.rentalDate = clampString(input.rentalDate, BLUEPRINT_LIMITS.DATE_MAX_LEN);
    if (input.returnDate !== undefined) updates.returnDate = clampString(input.returnDate, BLUEPRINT_LIMITS.DATE_MAX_LEN);
    if (input.price !== undefined) updates.price = input.price;
    if (input.depositPaid !== undefined) updates.depositPaid = input.depositPaid;
    if (input.paymentStatus !== undefined) updates.paymentStatus = input.paymentStatus;
    if (input.returnStatus !== undefined) updates.returnStatus = input.returnStatus;
    if (input.notes !== undefined && input.notes.trim()) updates.notes = clampString(input.notes, BLUEPRINT_LIMITS.NOTES_MAX_LEN);
    try {
      await updateDoc(doc(db, 'workspaces', wsId, 'rentals', id), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteRental = async (id: string) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/rentals/${id}`;
    try {
      await deleteDoc(doc(db, 'workspaces', wsId, 'rentals', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // --- Employees ---
  const addEmployee: StoreContextValue['addEmployee'] = async (input) => {
    const { wsId, ownerId, memberEmails } = requireContext();
    const ref = doc(collection(db, 'workspaces', wsId, 'employees'));
    const path = `workspaces/${wsId}/employees/${ref.id}`;
    const payload: Record<string, unknown> = {
      ownerId,
      memberEmails,
      fullName: clampString(input.fullName, 100),
      role: clampString(input.role, 80),
      monthlySalary: input.monthlySalary,
      active: input.active,
      hireDate: clampString(input.hireDate, BLUEPRINT_LIMITS.DATE_MAX_LEN),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.phone?.trim()) payload.phone = clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX_LEN);
    if (input.notes?.trim()) payload.notes = clampString(input.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
    try {
      await setDoc(ref, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateEmployee: StoreContextValue['updateEmployee'] = async (id, input) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/employees/${id}`;
    const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.fullName !== undefined) updates.fullName = clampString(input.fullName, 100);
    if (input.role !== undefined) updates.role = clampString(input.role, 80);
    if (input.phone !== undefined && input.phone.trim()) updates.phone = clampString(input.phone, BLUEPRINT_LIMITS.PHONE_MAX_LEN);
    if (input.monthlySalary !== undefined) updates.monthlySalary = input.monthlySalary;
    if (input.active !== undefined) updates.active = input.active;
    if (input.hireDate !== undefined) updates.hireDate = clampString(input.hireDate, BLUEPRINT_LIMITS.DATE_MAX_LEN);
    if (input.notes !== undefined && input.notes.trim()) updates.notes = clampString(input.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
    try {
      await updateDoc(doc(db, 'workspaces', wsId, 'employees', id), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteEmployee = async (id: string) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/employees/${id}`;
    try {
      await deleteDoc(doc(db, 'workspaces', wsId, 'employees', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // --- Partner Ledger ---
  const addPartnerEntry: StoreContextValue['addPartnerEntry'] = async (input) => {
    const { wsId, ownerId, memberEmails, uid } = requireContext();
    const ref = doc(collection(db, 'workspaces', wsId, 'partnerLedger'));
    const path = `workspaces/${wsId}/partnerLedger/${ref.id}`;
    try {
      await setDoc(ref, {
        ownerId,
        memberEmails,
        partnerSlot: input.partnerSlot,
        partnerName: clampString(input.partnerName, 80),
        entryType: input.entryType,
        amount: input.amount,
        entryDate: clampString(input.entryDate, BLUEPRINT_LIMITS.DATE_MAX_LEN),
        description: clampString(input.description, BLUEPRINT_LIMITS.DESC_MAX_LEN),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const deletePartnerEntry = async (id: string) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}/partnerLedger/${id}`;
    try {
      await deleteDoc(doc(db, 'workspaces', wsId, 'partnerLedger', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const updatePartnershipSettings: StoreContextValue['updatePartnershipSettings'] = async (input) => {
    const { wsId } = requireContext();
    const path = `workspaces/${wsId}`;
    try {
      await updateDoc(doc(db, 'workspaces', wsId), {
        partner1Name: clampString(input.partner1Name, 80),
        partner2Name: clampString(input.partner2Name, 80),
        partner1SharePercent: input.partner1SharePercent,
        partner2SharePercent: input.partner2SharePercent,
        ...(input.lowStockThreshold !== undefined ? { lowStockThreshold: input.lowStockThreshold } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const updatePartnerEmails = async (partnerEmails: string[]) => {
    const { wsId } = requireContext();
    const sanitized = Array.from(new Set(partnerEmails.map((e) => e.trim()).filter(Boolean))).slice(
      0,
      BLUEPRINT_LIMITS.MAX_MEMBERS
    );
    const path = `workspaces/${wsId}`;
    try {
      await updateDoc(doc(db, 'workspaces', wsId), {
        partnerEmails: sanitized,
        updatedAt: serverTimestamp(),
      });

      // Sync memberEmails across existing subcollection records in batches of 400
      const allRefs = [
        ...products.map((x) => doc(db, 'workspaces', wsId, 'products', x.id)),
        ...sales.map((x) => doc(db, 'workspaces', wsId, 'sales', x.id)),
        ...purchases.map((x) => doc(db, 'workspaces', wsId, 'purchases', x.id)),
        ...expenses.map((x) => doc(db, 'workspaces', wsId, 'expenses', x.id)),
        ...rentals.map((x) => doc(db, 'workspaces', wsId, 'rentals', x.id)),
        ...employees.map((x) => doc(db, 'workspaces', wsId, 'employees', x.id)),
        ...partnerLedger.map((x) => doc(db, 'workspaces', wsId, 'partnerLedger', x.id)),
      ];

      for (let i = 0; i < allRefs.length; i += 400) {
        const batch = writeBatch(db);
        allRefs.slice(i, i + 400).forEach((ref) => {
          batch.update(ref, { memberEmails: sanitized, updatedAt: serverTimestamp() });
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const restoreBackup = async (payload: WorkspaceBackupPayload) => {
    const { wsId, ownerId, memberEmails, uid } = requireContext();

    const commitInChunks = async (ops: Array<(batch: ReturnType<typeof writeBatch>) => void>) => {
      for (let i = 0; i < ops.length; i += 350) {
        const batch = writeBatch(db);
        ops.slice(i, i + 350).forEach((fn) => fn(batch));
        await batch.commit();
      }
    };

    try {
      // 1. Restore Products first (needed for sales/purchases exists() rule check)
      const productOps = (payload.products || []).map((p) => (batch: ReturnType<typeof writeBatch>) => {
        const id = p.id && BLUEPRINT_LIMITS.ID_PATTERN.test(p.id) ? p.id : doc(collection(db, 'workspaces', wsId, 'products')).id;
        const data: Record<string, unknown> = {
          ownerId,
          memberEmails,
          name: clampString(p.name || 'Product', BLUEPRINT_LIMITS.NAME_MAX_LEN),
          category: clampString(p.category || 'Other', BLUEPRINT_LIMITS.CATEGORY_MAX_LEN),
          purchasePrice: Math.max(0, Number(p.purchasePrice) || 0),
          sellingPrice: Math.max(0, Number(p.sellingPrice) || 0),
          quantityPurchased: Math.max(0, Number(p.quantityPurchased) || 0),
          quantityRemaining: Math.max(0, Number(p.quantityRemaining) || 0),
          minStockAlert: Math.max(0, Number(p.minStockAlert) || 0),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (p.sku?.trim()) data.sku = clampString(p.sku, BLUEPRINT_LIMITS.SKU_MAX_LEN);
        if (p.notes?.trim()) data.notes = clampString(p.notes, BLUEPRINT_LIMITS.NOTES_MAX_LEN);
        batch.set(doc(db, 'workspaces', wsId, 'products', id), data);
      });
      await commitInChunks(productOps);

      // 2. Restore remaining collections
      const secondaryOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

      const validProductIds = new Set((payload.products || []).map((p) => p.id));

      (payload.sales || []).forEach((s) => {
        if (!s.productId || !validProductIds.has(s.productId)) return;
        secondaryOps.push((batch) => {
          const ref = doc(collection(db, 'workspaces', wsId, 'sales'));
          const data: Record<string, unknown> = {
            ownerId,
            memberEmails,
            productId: s.productId,
            productName: clampString(s.productName || 'Product', BLUEPRINT_LIMITS.NAME_MAX_LEN),
            quantity: Math.max(1, Number(s.quantity) || 1),
            unitPrice: Math.max(0, Number(s.unitPrice) || 0),
            unitCost: Math.max(0, Number(s.unitCost) || 0),
            totalAmount: Math.max(0, Number(s.totalAmount) || 0),
            profit: Number(s.profit) || 0,
            soldAt: clampString(s.soldAt || new Date().toISOString().slice(0, 16), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (s.category?.trim()) data.category = clampString(s.category, BLUEPRINT_LIMITS.CATEGORY_MAX_LEN);
          if (s.employeeName?.trim()) data.employeeName = clampString(s.employeeName, 80);
          if (s.customerName?.trim()) data.customerName = clampString(s.customerName, 100);
          if (s.notes?.trim()) data.notes = clampString(s.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
          batch.set(ref, data);
        });
      });

      (payload.purchases || []).forEach((p) => {
        if (!p.productId || !validProductIds.has(p.productId)) return;
        secondaryOps.push((batch) => {
          const ref = doc(collection(db, 'workspaces', wsId, 'purchases'));
          const data: Record<string, unknown> = {
            ownerId,
            memberEmails,
            supplierName: clampString(p.supplierName || 'Supplier', BLUEPRINT_LIMITS.NAME_MAX_LEN),
            productId: p.productId,
            productName: clampString(p.productName || 'Product', BLUEPRINT_LIMITS.NAME_MAX_LEN),
            quantity: Math.max(1, Number(p.quantity) || 1),
            unitPurchasePrice: Math.max(0, Number(p.unitPurchasePrice) || 0),
            totalCost: Math.max(0, Number(p.totalCost) || 0),
            purchasedAt: clampString(p.purchasedAt || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (p.notes?.trim()) data.notes = clampString(p.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
          batch.set(ref, data);
        });
      });

      (payload.expenses || []).forEach((e) => {
        secondaryOps.push((batch) => {
          const ref = doc(collection(db, 'workspaces', wsId, 'expenses'));
          const data: Record<string, unknown> = {
            ownerId,
            memberEmails,
            category: e.category || 'other',
            title: clampString(e.title || 'Expense', BLUEPRINT_LIMITS.TITLE_MAX_LEN),
            amount: Math.max(0, Number(e.amount) || 0),
            expenseDate: clampString(e.expenseDate || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            isSharedPartnerExpense: Boolean(e.isSharedPartnerExpense),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (e.notes?.trim()) data.notes = clampString(e.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
          batch.set(ref, data);
        });
      });

      (payload.rentals || []).forEach((r) => {
        secondaryOps.push((batch) => {
          const ref = doc(collection(db, 'workspaces', wsId, 'rentals'));
          const data: Record<string, unknown> = {
            ownerId,
            memberEmails,
            serviceType: r.serviceType === 'decoration' ? 'decoration' : 'rental',
            itemName: clampString(r.itemName || 'Decor Item', BLUEPRINT_LIMITS.TITLE_MAX_LEN),
            customerName: clampString(r.customerName || 'Client', BLUEPRINT_LIMITS.NAME_MAX_LEN),
            customerPhone: clampString(r.customerPhone || '0000000000', BLUEPRINT_LIMITS.PHONE_MAX_LEN),
            bookingDate: clampString(r.bookingDate || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            rentalDate: clampString(r.rentalDate || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            returnDate: clampString(r.returnDate || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            price: Math.max(0, Number(r.price) || 0),
            depositPaid: Math.max(0, Number(r.depositPaid) || 0),
            paymentStatus: r.paymentStatus || 'unpaid',
            returnStatus: r.returnStatus || 'pending',
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (r.notes?.trim()) data.notes = clampString(r.notes, BLUEPRINT_LIMITS.NOTES_MAX_LEN);
          batch.set(ref, data);
        });
      });

      (payload.employees || []).forEach((emp) => {
        secondaryOps.push((batch) => {
          const ref = doc(collection(db, 'workspaces', wsId, 'employees'));
          const data: Record<string, unknown> = {
            ownerId,
            memberEmails,
            fullName: clampString(emp.fullName || 'Employee', 100),
            role: clampString(emp.role || 'Staff', 80),
            monthlySalary: Math.max(0, Number(emp.monthlySalary) || 0),
            active: emp.active !== false,
            hireDate: clampString(emp.hireDate || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (emp.phone?.trim()) data.phone = clampString(emp.phone, BLUEPRINT_LIMITS.PHONE_MAX_LEN);
          if (emp.notes?.trim()) data.notes = clampString(emp.notes, BLUEPRINT_LIMITS.SHORT_NOTES_MAX_LEN);
          batch.set(ref, data);
        });
      });

      (payload.partnerLedger || []).forEach((entry) => {
        secondaryOps.push((batch) => {
          const ref = doc(collection(db, 'workspaces', wsId, 'partnerLedger'));
          batch.set(ref, {
            ownerId,
            memberEmails,
            partnerSlot: entry.partnerSlot || 'partner1',
            partnerName: clampString(entry.partnerName || 'Partner', 80),
            entryType: entry.entryType || 'capital',
            amount: Math.max(0, Number(entry.amount) || 0),
            entryDate: clampString(entry.entryDate || new Date().toISOString().slice(0, 10), BLUEPRINT_LIMITS.DATE_MAX_LEN),
            description: clampString(entry.description || 'Entry', BLUEPRINT_LIMITS.DESC_MAX_LEN),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      });

      await commitInChunks(secondaryOps);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `workspaces/${wsId}`);
    }
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        sales,
        purchases,
        expenses,
        rentals,
        employees,
        partnerLedger,
        loading,
        addProduct,
        updateProduct,
        deleteProduct,
        recordSale,
        deleteSale,
        recordPurchase,
        deletePurchase,
        addExpense,
        updateExpense,
        deleteExpense,
        addRental,
        updateRental,
        deleteRental,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        addPartnerEntry,
        deletePartnerEntry,
        updatePartnershipSettings,
        updatePartnerEmails,
        restoreBackup,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
