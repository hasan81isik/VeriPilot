import { initialData } from "../data/initialData";
import type { AppData } from "../types";

const STORAGE_KEY = "veripilot_database_v1";

function cloneInitialData(): AppData {
  return structuredClone(initialData);
}

export function loadDatabase(): AppData {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);

    if (!savedData) {
      const freshData = cloneInitialData();
      saveDatabase(freshData);
      return freshData;
    }

    const parsed = JSON.parse(savedData) as Partial<AppData> | null;
    if (!parsed || typeof parsed !== "object") {
      return cloneInitialData();
    }

    const fallback = cloneInitialData();
    return {
      ...fallback,
      ...parsed,
      businesses: Array.isArray(parsed.businesses)
        ? parsed.businesses
        : fallback.businesses,
      customers: Array.isArray(parsed.customers)
        ? parsed.customers
        : fallback.customers,
      sales: Array.isArray(parsed.sales) ? parsed.sales : fallback.sales,
      products: Array.isArray(parsed.products)
        ? parsed.products
        : fallback.products,
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : fallback.transactions,
    };
  } catch (error) {
    console.error("VeriPilot verileri okunamadı:", error);
    return cloneInitialData();
  }
}

export function saveDatabase(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("VeriPilot verileri kaydedilemedi:", error);
    throw new Error(
      "Veriler kaydedilemedi. Tarayıcı depolama alanını kontrol edin.",
      { cause: error },
    );
  }
}

export function resetDatabase(): AppData {
  const freshData = cloneInitialData();
  saveDatabase(freshData);
  return freshData;
}