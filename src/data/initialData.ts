import type { AppData } from "../types";

const NOW_ISO = new Date().toISOString();
const DEFAULT_BUSINESS_ID = "business-1";

export const initialData: AppData = {
  businesses: [
    {
      id: DEFAULT_BUSINESS_ID,
      name: "VeriPilot Demo İşletmesi",
      currency: "TRY",
      createdAt: NOW_ISO,
    },
  ],

  customers: [
    {
      id: "customer-1",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Ahmet Yılmaz",
      email: "ahmet@example.com",
      phone: "05550000001",
      segment: "VIP",
      totalSpent: 24500,
      createdAt: NOW_ISO,
    },
    {
      id: "customer-2",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Ayşe Demir",
      email: "ayse@example.com",
      phone: "05550000002",
      segment: "Düzenli",
      totalSpent: 12800,
      createdAt: NOW_ISO,
    },
    {
      id: "customer-3",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Mehmet Kaya",
      email: "mehmet@example.com",
      phone: "05550000003",
      segment: "Yeni",
      totalSpent: 3200,
      createdAt: NOW_ISO,
    },
  ],

  sales: [
    {
      id: "sale-1",
      businessId: DEFAULT_BUSINESS_ID,
      customerId: "customer-1",
      productName: "Ürün A",
      quantity: 2,
      unitPrice: 2500,
      total: 5000,
      date: NOW_ISO,
      status: "Tamamlandı",
    },
    {
      id: "sale-2",
      businessId: DEFAULT_BUSINESS_ID,
      customerId: "customer-2",
      productName: "Ürün B",
      quantity: 1,
      unitPrice: 1800,
      total: 1800,
      date: NOW_ISO,
      status: "Tamamlandı",
    },
  ],

  products: [
    {
      id: "product-1",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Ürün A",
      category: "Elektronik",
      sku: "VP-001",
      stock: 45,
      minimumStock: 10,
      purchasePrice: 1500,
      salePrice: 2500,
    },
    {
      id: "product-2",
      businessId: DEFAULT_BUSINESS_ID,
      name: "Ürün B",
      category: "Aksesuar",
      sku: "VP-002",
      stock: 6,
      minimumStock: 10,
      purchasePrice: 900,
      salePrice: 1800,
    },
  ],

  transactions: [
    {
      id: "transaction-1",
      businessId: DEFAULT_BUSINESS_ID,
      type: "income",
      category: "Satış",
      description: "Ürün A satışı",
      amount: 5000,
      date: NOW_ISO,
    },
    {
      id: "transaction-2",
      businessId: DEFAULT_BUSINESS_ID,
      type: "expense",
      category: "Kira",
      description: "Ofis kirası",
      amount: 12000,
      date: NOW_ISO,
    },
  ],
};