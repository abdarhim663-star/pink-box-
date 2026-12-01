export type Language = 'ar' | 'fr';

export type ModuleKey =
  | 'dashboard'
  | 'products'
  | 'inventory'
  | 'sales'
  | 'purchases'
  | 'expenses'
  | 'rentals'
  | 'employees'
  | 'partners'
  | 'reports'
  | 'backup';

export type ExpenseCategory =
  | 'rent'
  | 'salary'
  | 'electricity'
  | 'transport'
  | 'marketing'
  | 'maintenance'
  | 'other';

export type RentalServiceType = 'rental' | 'decoration';
export type PaymentStatus = 'paid' | 'partial' | 'unpaid';
export type ReturnStatus = 'pending' | 'delivered' | 'returned';
export type PartnerSlot = 'partner1' | 'partner2' | 'shared';
export type PartnerEntryType = 'capital' | 'withdrawal' | 'shared_expense';

export interface Workspace {
  id: string;
  ownerId: string;
  ownerEmail: string;
  businessName: string;
  currency: 'DZD';
  partnerEmails: string[];
  memberUids: string[];
  partner1Name: string;
  partner2Name: string;
  partner1SharePercent: number;
  partner2SharePercent: number;
  lowStockThreshold: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  ownerId: string;
  memberEmails: string[];
  name: string;
  category: string;
  sku?: string;
  purchasePrice: number;
  sellingPrice: number;
  quantityPurchased: number;
  quantityRemaining: number;
  minStockAlert: number;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Sale {
  id: string;
  ownerId: string;
  memberEmails: string[];
  productId: string;
  productName: string;
  category?: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  totalAmount: number;
  profit: number;
  employeeName?: string;
  customerName?: string;
  soldAt: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Purchase {
  id: string;
  ownerId: string;
  memberEmails: string[];
  supplierName: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPurchasePrice: number;
  totalCost: number;
  purchasedAt: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Expense {
  id: string;
  ownerId: string;
  memberEmails: string[];
  category: ExpenseCategory;
  title: string;
  amount: number;
  expenseDate: string;
  isSharedPartnerExpense: boolean;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RentalBooking {
  id: string;
  ownerId: string;
  memberEmails: string[];
  serviceType: RentalServiceType;
  itemName: string;
  customerName: string;
  customerPhone: string;
  bookingDate: string;
  rentalDate: string;
  returnDate: string;
  price: number;
  depositPaid: number;
  paymentStatus: PaymentStatus;
  returnStatus: ReturnStatus;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  ownerId: string;
  memberEmails: string[];
  fullName: string;
  role: string;
  phone?: string;
  monthlySalary: number;
  active: boolean;
  hireDate: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PartnerLedgerEntry {
  id: string;
  ownerId: string;
  memberEmails: string[];
  partnerSlot: PartnerSlot;
  partnerName: string;
  entryType: PartnerEntryType;
  amount: number;
  entryDate: string;
  description: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceBackupPayload {
  version: number;
  exportedAt: string;
  projectId: string;
  workspace: Partial<Workspace>;
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  rentals: RentalBooking[];
  employees: Employee[];
  partnerLedger: PartnerLedgerEntry[];
}

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX_LEN: 128,
  NAME_MAX_LEN: 120,
  CATEGORY_MAX_LEN: 60,
  SKU_MAX_LEN: 60,
  PHONE_MAX_LEN: 30,
  DATE_MAX_LEN: 40,
  TITLE_MAX_LEN: 140,
  NOTES_MAX_LEN: 500,
  SHORT_NOTES_MAX_LEN: 400,
  DESC_MAX_LEN: 300,
  EMAIL_MAX_LEN: 200,
  MAX_MEMBERS: 5,
  MAX_NUMERIC: 1_000_000_000,
} as const;
