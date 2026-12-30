export type Currency = "TRY" | "USD" | "EUR";

export interface Business {
  id: string;
  name: string;
  currency: Currency;
  createdAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  email: string;
  phone: string;
  segment: "Yeni" | "Düzenli" | "VIP" | "Pasif";
  totalSpent: number;
  createdAt: string;
}

export interface Sale {
  id: string;
  businessId: string;
  customerId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  date: string;
  status: "Tamamlandı" | "Beklemede" | "İptal";
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  category: string;
  sku: string;
  stock: number;
  minimumStock: number;
  purchasePrice: number;
  salePrice: number;
}

export interface Transaction {
  id: string;
  businessId: string;
  type: "income" | "expense";
  category: string;
  description: string;
  amount: number;
  date: string;
}

export interface AppData {
  businesses: Business[];
  customers: Customer[];
  sales: Sale[];
  products: Product[];
  transactions: Transaction[];
}