import * as XLSX from "xlsx";
import type {
  Product,
  StockMovement,
  StockMovementSource,
  StockMovementType,
} from "../context/AppDataContext";

const DAY_MS = 24 * 60 * 60 * 1000;

const moneyFormatterCache = new Map<string, Intl.NumberFormat>();

const getMoneyFormatter = (currency: string): Intl.NumberFormat => {
  let formatter = moneyFormatterCache.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    });
    moneyFormatterCache.set(currency, formatter);
  }
  return formatter;
};

export const formatMoney = (amount: number, currency = "TRY"): string =>
  getMoneyFormatter(currency).format(amount);

export const formatDateTime = (value?: string): string => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("tr-TR");
};

export const formatDateOnly = (value?: string): string => {
  if (!value) return "—";
  const normalized = value.length === 10 ? `${value}T00:00:00` : value;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("tr-TR");
};

const escapeCSV = (value: string | number): string =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;

export const downloadCSV = (
  filename: string,
  headers: string[],
  rows: (string | number)[][],
): void => {
  const csvContent = [
    headers.map(escapeCSV).join(";"),
    ...rows.map((row) => row.map(escapeCSV).join(";")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF", csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export type ExcelSheetSpec = {
  name: string;
  headers: string[];
  rows: (string | number)[][];
};

export const downloadExcel = (
  filename: string,
  sheets: ExcelSheetSpec[],
): void => {
  const workbook = XLSX.utils.book_new();
  const usedSheetNames = new Set<string>();

  for (const sheet of sheets) {
    const baseName =
      sheet.name.replace(/[\\/*?:[\]]/g, " ").trim().slice(0, 31) || "Sayfa";
    let safeName = baseName;
    let counter = 2;

    while (usedSheetNames.has(safeName)) {
      const suffix = ` (${counter})`;
      safeName = `${baseName.slice(0, 31 - suffix.length)}${suffix}`;
      counter += 1;
    }

    usedSheetNames.add(safeName);
    const worksheet = XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows]);
    XLSX.utils.book_append_sheet(workbook, worksheet, safeName);
  }

  XLSX.writeFile(
    workbook,
    filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`,
  );
};

export type StockHealthStatus = "empty" | "below_min" | "at_min" | "normal";

export const getStockHealthStatus = (product: Product): StockHealthStatus => {
  if (product.stock <= 0) return "empty";
  if (product.stock < product.minimumStock) return "below_min";
  if (product.stock === product.minimumStock) return "at_min";
  return "normal";
};

export const stockHealthLabel: Record<StockHealthStatus, string> = {
  empty: "Stok tükendi",
  below_min: "Minimumun altında",
  at_min: "Minimum seviyede",
  normal: "Normal",
};

export const getReorderSuggestion = (
  product: Product,
  movements: StockMovement[],
  defaultMultiplier = 2,
) => {
  const thirtyDaysAgo = Date.now() - 30 * DAY_MS;

  let recentOut30Days = 0;
  for (const m of movements) {
    if (
      m.productId === product.id &&
      m.status === "active" &&
      m.type === "out" &&
      new Date(m.createdAt).getTime() >= thirtyDaysAgo
    ) {
      recentOut30Days += m.quantity;
    }
  }

  const multiplierTarget = Math.max(
    Math.round(product.minimumStock * Math.max(1, defaultMultiplier)),
    product.minimumStock + 5,
  );
  const velocityTarget =
    recentOut30Days > 0 ? Math.ceil(recentOut30Days * 1.2) : 0;

  const targetStock =
    product.reorderTarget && product.reorderTarget > 0
      ? product.reorderTarget
      : Math.max(multiplierTarget, velocityTarget);

  const suggestedQty = Math.max(0, targetStock - product.stock);
  const estimatedCost = suggestedQty * product.purchasePrice;
  const priority =
    product.stock <= 0
      ? "Acil"
      : product.stock < product.minimumStock
        ? "Yüksek"
        : "Orta";

  return {
    targetStock,
    suggestedQty,
    recentOut30Days,
    estimatedCost,
    priority,
  };
};

export const getExpiryStatus = (
  expiryDate: string | undefined,
  warningDays = 30,
) => {
  if (!expiryDate) {
    return {
      status: "none" as const,
      daysLeft: null as number | null,
      label: "SKT yok",
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return {
      status: "none" as const,
      daysLeft: null as number | null,
      label: expiryDate,
    };
  }

  const diffDays = Math.ceil((target.getTime() - today.getTime()) / DAY_MS);

  if (diffDays < 0) {
    return {
      status: "expired" as const,
      daysLeft: diffDays,
      label: `${Math.abs(diffDays)} gün geçti`,
    };
  }

  if (diffDays <= warningDays) {
    return {
      status: "expiring" as const,
      daysLeft: diffDays,
      label: diffDays === 0 ? "Bugün son gün" : `${diffDays} gün kaldı`,
    };
  }

  return {
    status: "ok" as const,
    daysLeft: diffDays,
    label: `${diffDays} gün var`,
  };
};

export const movementTypeLabel: Record<StockMovementType, string> = {
  in: "Giriş",
  out: "Çıkış",
  transfer: "Transfer",
};

export const movementSourceLabel: Record<StockMovementSource, string> = {
  manual: "Manuel",
  sale: "Satış (Oto)",
  sale_cancel: "Satış İadesi (Oto)",
  transfer: "Depo Transferi",
  stock_count: "Sayım Farkı",
  import: "Veri Aktarımı",
};