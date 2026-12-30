import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Language = "tr" | "en";
export type Currency = "TRY" | "USD" | "EUR";

export type Business = {
  id: string;
  name: string;
  currency: Currency;
  createdAt: string;
};

export type Customer = {
  id: string;
  businessId: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  createdAt: string;
};

export type Category = {
  id: string;
  businessId: string;
  name: string;
  description?: string;
  createdAt: string;
};

export type Supplier = {
  id: string;
  businessId: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  taxNumber: string;
  notes: string;
  createdAt: string;
};

export type Warehouse = {
  id: string;
  businessId: string;
  name: string;
  code: string;
  location: string;
  manager: string;
  isDefault: boolean;
  notes: string;
  createdAt: string;
};

export type Product = {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  barcode?: string;
  category: string;
  stock: number;
  purchasePrice: number;
  salePrice: number;
  minimumStock: number;
  reorderTarget?: number;
  unit?: string;
  description?: string;
  supplierId?: string | null;
  trackLotSerial?: boolean;
  warehouseStocks?: Record<string, number>;
  createdAt: string;
};

export type StockMovementType = "in" | "out" | "transfer";
export type StockMovementStatus = "active" | "cancelled";
export type StockMovementSource =
  | "manual"
  | "sale"
  | "sale_cancel"
  | "transfer"
  | "stock_count"
  | "import";

export type StockMovement = {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantity: number;
  note: string;
  warehouseId?: string | null;
  toWarehouseId?: string | null;
  lotId?: string | null;
  lotNumber?: string;
  serialNumber?: string;
  expiryDate?: string;
  supplierId?: string | null;
  status: StockMovementStatus;
  performedBy: string;
  source: StockMovementSource;
  referenceId?: string | null;
  previousStock?: number;
  newStock?: number;
  originalQuantity?: number;
  editedAt?: string;
  editedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  createdAt: string;
};

export type StockLot = {
  id: string;
  businessId: string;
  productId: string;
  warehouseId: string;
  lotNumber: string;
  serialNumber: string;
  quantity: number;
  expiryDate: string;
  supplierId?: string | null;
  notes: string;
  createdAt: string;
};

export type StockCountItem = {
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  systemStock: number;
  countedStock: number;
  difference: number;
  unitCost: number;
  unitSalePrice: number;
};

export type StockCountSession = {
  id: string;
  businessId: string;
  title: string;
  warehouseId: string;
  status: "draft" | "completed";
  countedAt: string;
  performedBy: string;
  notes: string;
  items: StockCountItem[];
  createdAt: string;
  completedAt?: string;
};

export type StockAutomationSettings = {
  operatorName: string;
  autoDeductOnSale: boolean;
  autoRestoreOnSaleCancel: boolean;
  autoAlertOnLowStock: boolean;
  expiryWarningDays: number;
  defaultReorderMultiplier: number;
};

export type Sale = {
  id: string;
  businessId: string;
  customerId: string | null;
  productId?: string | null;
  quantity?: number;
  unitPrice?: number;
  warehouseId?: string | null;
  stockDeducted?: boolean;
  description: string;
  amount: number;
  date: string;
  status: "completed" | "pending" | "cancelled";
  createdAt: string;
};

export type Expense = {
  id: string;
  businessId: string;
  description: string;
  category: string;
  amount: number;
  date: string;
  createdAt: string;
};

type AppData = {
  businesses: Business[];
  activeBusinessId: string | null;
  language: Language;
  customers: Customer[];
  categories: Category[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  products: Product[];
  stockMovements: StockMovement[];
  stockLots: StockLot[];
  stockCounts: StockCountSession[];
  stockSettings: Record<string, StockAutomationSettings>;
  sales: Sale[];
  expenses: Expense[];
};

type NewRecord<T> = Omit<T, "id" | "businessId" | "createdAt">;
type RecordChanges<T> = Partial<Omit<T, "id" | "businessId" | "createdAt">>;

export type StockMovementOptions = {
  warehouseId?: string;
  lotId?: string;
  lotNumber?: string;
  serialNumber?: string;
  expiryDate?: string;
  supplierId?: string | null;
  performedBy?: string;
  source?: StockMovementSource;
  referenceId?: string | null;
};

export type TransferStockInput = {
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  lotId?: string;
  note?: string;
  performedBy?: string;
};

export type BusinessBackupPayload = {
  customers?: Partial<Customer>[];
  categories?: Partial<Category>[];
  suppliers?: Partial<Supplier>[];
  warehouses?: Partial<Warehouse>[];
  products?: Partial<Product>[];
  stockMovements?: Partial<StockMovement>[];
  stockLots?: Partial<StockLot>[];
  stockCounts?: Partial<StockCountSession>[];
  sales?: Partial<Sale>[];
  expenses?: Partial<Expense>[];
};

type AppDataContextValue = AppData & {
  activeBusiness: Business | null;
  activeStockSettings: StockAutomationSettings;
  defaultWarehouse: Warehouse | null;
  setLanguage: (language: Language) => void;
  setActiveBusiness: (businessId: string) => void;
  addBusiness: (name: string, currency?: Currency) => Business;
  updateBusiness: (
    id: string,
    changes: Partial<Pick<Business, "name" | "currency">>,
  ) => void;
  addCustomer: (data: NewRecord<Customer>) => Customer;
  updateCustomer: (id: string, changes: RecordChanges<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addCategory: (name: string, description?: string) => Category;
  updateCategory: (
    id: string,
    changes: { name?: string; description?: string },
  ) => void;
  deleteCategory: (id: string) => void;
  addSupplier: (data: NewRecord<Supplier>) => Supplier;
  updateSupplier: (id: string, changes: RecordChanges<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  addWarehouse: (
    data: Omit<NewRecord<Warehouse>, "isDefault"> & { isDefault?: boolean },
  ) => Warehouse;
  updateWarehouse: (id: string, changes: RecordChanges<Warehouse>) => void;
  deleteWarehouse: (id: string) => void;
  addProduct: (
    data: NewRecord<Product>,
    initialWarehouseId?: string,
  ) => Product;
  updateProduct: (id: string, changes: RecordChanges<Product>) => void;
  deleteProduct: (id: string) => void;
  addStockMovement: (
    productId: string,
    type: "in" | "out",
    quantity: number,
    note?: string,
    options?: StockMovementOptions,
  ) => StockMovement;
  updateStockMovement: (
    id: string,
    changes: {
      quantity?: number;
      note?: string;
      warehouseId?: string;
      lotNumber?: string;
      serialNumber?: string;
      expiryDate?: string;
      performedBy?: string;
    },
  ) => void;
  cancelStockMovement: (id: string, reason?: string) => void;
  transferStock: (input: TransferStockInput) => StockMovement;
  addStockLot: (data: NewRecord<StockLot>) => StockLot;
  updateStockLot: (id: string, changes: RecordChanges<StockLot>) => void;
  deleteStockLot: (id: string) => void;
  createStockCount: (data: {
    title: string;
    warehouseId: string;
    countedAt?: string;
    performedBy?: string;
    notes?: string;
    items: StockCountItem[];
  }) => StockCountSession;
  updateStockCount: (
    id: string,
    changes: Partial<
      Pick<StockCountSession, "title" | "countedAt" | "notes" | "items">
    >,
  ) => void;
  completeStockCount: (id: string) => void;
  deleteStockCount: (id: string) => void;
  updateStockSettings: (changes: Partial<StockAutomationSettings>) => void;
  addSale: (data: NewRecord<Sale>) => Sale;
  updateSale: (id: string, changes: RecordChanges<Sale>) => void;
  deleteSale: (id: string) => void;
  addExpense: (data: NewRecord<Expense>) => Expense;
  updateExpense: (id: string, changes: RecordChanges<Expense>) => void;
  deleteExpense: (id: string) => void;
  restoreBusinessBackup: (payload: BusinessBackupPayload) => number;
  resetActiveBusiness: () => number;
};

const STORAGE_KEY = "veripilot_app_data_v1";

const DEFAULT_STOCK_SETTINGS: StockAutomationSettings = {
  operatorName: "Hesap sahibi",
  autoDeductOnSale: true,
  autoRestoreOnSaleCancel: true,
  autoAlertOnLowStock: true,
  expiryWarningDays: 30,
  defaultReorderMultiplier: 2,
};

const createId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const normalizeText = (value: string): string =>
  value.trim().toLocaleLowerCase("tr-TR");

const isSameText = (a: string, b: string): boolean =>
  normalizeText(a) === normalizeText(b);

const createDefaultWarehouse = (businessId: string): Warehouse => ({
  id: createId(),
  businessId,
  name: "Ana Depo",
  code: "DEPO-01",
  location: "Merkez",
  manager: "Hesap sahibi",
  isDefault: true,
  notes: "Varsayılan ana stok deposu",
  createdAt: new Date().toISOString(),
});

const sumWarehouseStocks = (map: Record<string, number> | undefined): number => {
  if (!map) return 0;
  return Object.values(map).reduce(
    (sum, qty) => sum + (Number.isFinite(qty) ? Math.max(0, qty) : 0),
    0,
  );
};

const ensureWarehouseStocks = (
  product: Product,
  defaultWarehouseId: string,
): Record<string, number> => {
  if (
    product.warehouseStocks &&
    Object.keys(product.warehouseStocks).length > 0
  ) {
    const cleaned: Record<string, number> = {};
    for (const [wId, qty] of Object.entries(product.warehouseStocks)) {
      cleaned[wId] = Number.isFinite(qty) ? Math.max(0, Math.round(qty)) : 0;
    }
    const total = sumWarehouseStocks(cleaned);
    if (total === product.stock) return cleaned;

    const diff = product.stock - total;
    const targetId =
      cleaned[defaultWarehouseId] !== undefined
        ? defaultWarehouseId
        : Object.keys(cleaned)[0];
    cleaned[targetId] = Math.max(0, (cleaned[targetId] || 0) + diff);
    return cleaned;
  }

  return {
    [defaultWarehouseId]: Math.max(0, Math.round(product.stock || 0)),
  };
};

const appendMissingCategory = (
  categories: Category[],
  businessId: string,
  rawName: string | undefined,
  createdAt?: string,
): Category[] => {
  const name = rawName?.trim();
  if (!name) return categories;

  const exists = categories.some(
    (c) => c.businessId === businessId && isSameText(c.name, name),
  );
  if (exists) return categories;

  return [
    ...categories,
    {
      id: createId(),
      businessId,
      name,
      createdAt: createdAt || new Date().toISOString(),
    },
  ];
};

const createInitialData = (): AppData => {
  const businessId = createId();
  return {
    businesses: [
      {
        id: businessId,
        name: "İşletmem",
        currency: "TRY",
        createdAt: new Date().toISOString(),
      },
    ],
    activeBusinessId: businessId,
    language: "tr",
    customers: [],
    categories: [],
    suppliers: [],
    warehouses: [createDefaultWarehouse(businessId)],
    products: [],
    stockMovements: [],
    stockLots: [],
    stockCounts: [],
    stockSettings: {
      [businessId]: { ...DEFAULT_STOCK_SETTINGS },
    },
    sales: [],
    expenses: [],
  };
};

const normalizeLoadedData = (parsed: Partial<AppData>): AppData => {
  if (!Array.isArray(parsed.businesses) || parsed.businesses.length === 0) {
    return createInitialData();
  }

  const businesses: Business[] = parsed.businesses.map(
    (business): Business => ({
      ...business,
      currency:
        business.currency === "USD" || business.currency === "EUR"
          ? business.currency
          : "TRY",
    }),
  );

  const activeBusinessId = businesses.some(
    (business) => business.id === parsed.activeBusinessId,
  )
    ? (parsed.activeBusinessId ?? null)
    : (businesses[0]?.id ?? null);

  let warehouses: Warehouse[] = Array.isArray(parsed.warehouses)
    ? (parsed.warehouses as Warehouse[])
    : [];

  const defaultWarehouseByBusiness = new Map<string, string>();
  for (const business of businesses) {
    const bizWarehouses = warehouses.filter(
      (w) => w.businessId === business.id,
    );
    let defaultW = bizWarehouses.find((w) => w.isDefault) || bizWarehouses[0];
    if (!defaultW) {
      defaultW = createDefaultWarehouse(business.id);
      warehouses = [...warehouses, defaultW];
    } else if (!defaultW.isDefault) {
      warehouses = warehouses.map((w) =>
        w.id === defaultW!.id ? { ...w, isDefault: true } : w,
      );
    }
    defaultWarehouseByBusiness.set(business.id, defaultW.id);
  }

  const rawProducts = Array.isArray(parsed.products)
    ? (parsed.products as Product[])
    : [];

  const products: Product[] = rawProducts.map((product) => {
    const defWhId =
      defaultWarehouseByBusiness.get(product.businessId) ||
      warehouses[0]?.id ||
      "default";
    const warehouseStocks = ensureWarehouseStocks(product, defWhId);
    return {
      ...product,
      barcode: product.barcode ?? "",
      unit: product.unit || "Adet",
      description: product.description ?? "",
      supplierId: product.supplierId ?? null,
      trackLotSerial: Boolean(product.trackLotSerial),
      warehouseStocks,
      stock: sumWarehouseStocks(warehouseStocks),
    };
  });

  let categories: Category[] = Array.isArray(parsed.categories)
    ? (parsed.categories as Category[])
    : [];

  for (const product of products) {
    categories = appendMissingCategory(
      categories,
      product.businessId,
      product.category,
      product.createdAt,
    );
  }

  const rawMovements = Array.isArray(parsed.stockMovements)
    ? (parsed.stockMovements as StockMovement[])
    : [];

  const stockMovements: StockMovement[] = rawMovements.map((movement) => ({
    ...movement,
    type:
      movement.type === "out" || movement.type === "transfer"
        ? movement.type
        : "in",
    status: movement.status === "cancelled" ? "cancelled" : "active",
    performedBy: movement.performedBy || "Hesap sahibi",
    source: movement.source || "manual",
    warehouseId:
      movement.warehouseId ??
      defaultWarehouseByBusiness.get(movement.businessId) ??
      null,
  }));

  const stockSettings: Record<string, StockAutomationSettings> = {
    ...(parsed.stockSettings || {}),
  };
  for (const business of businesses) {
    stockSettings[business.id] = {
      ...DEFAULT_STOCK_SETTINGS,
      ...(stockSettings[business.id] || {}),
    };
  }

  return {
    businesses,
    activeBusinessId,
    language: parsed.language === "en" ? "en" : "tr",
    customers: Array.isArray(parsed.customers)
      ? (parsed.customers as Customer[])
      : [],
    categories,
    suppliers: Array.isArray(parsed.suppliers)
      ? (parsed.suppliers as Supplier[])
      : [],
    warehouses,
    products,
    stockMovements,
    stockLots: Array.isArray(parsed.stockLots)
      ? (parsed.stockLots as StockLot[])
      : [],
    stockCounts: Array.isArray(parsed.stockCounts)
      ? (parsed.stockCounts as StockCountSession[])
      : [],
    stockSettings,
    sales: Array.isArray(parsed.sales) ? (parsed.sales as Sale[]) : [],
    expenses: Array.isArray(parsed.expenses)
      ? (parsed.expenses as Expense[])
      : [],
  };
};

const loadInitialData = (): AppData => {
  if (typeof window === "undefined") return createInitialData();

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return createInitialData();

    const parsed = JSON.parse(saved) as Partial<AppData>;
    if (
      !Array.isArray(parsed.businesses) ||
      !Array.isArray(parsed.customers) ||
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.sales) ||
      !Array.isArray(parsed.expenses)
    ) {
      return createInitialData();
    }

    return normalizeLoadedData(parsed);
  } catch {
    return createInitialData();
  }
};

const AppDataContext = createContext<AppDataContextValue | undefined>(
  undefined,
);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadInitialData);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("VeriPilot verileri kaydedilemedi:", error);
    }
  }, [data]);

  const activeBusiness = useMemo(
    () =>
      data.businesses.find(
        (business) => business.id === data.activeBusinessId,
      ) ?? null,
    [data.businesses, data.activeBusinessId],
  );

  const activeStockSettings: StockAutomationSettings = useMemo(
    () =>
      activeBusiness
        ? {
          ...DEFAULT_STOCK_SETTINGS,
          ...(data.stockSettings[activeBusiness.id] || {}),
        }
        : { ...DEFAULT_STOCK_SETTINGS },
    [activeBusiness, data.stockSettings],
  );

  const defaultWarehouse = useMemo(() => {
    if (!activeBusiness) return null;
    const bizWarehouses = data.warehouses.filter(
      (w) => w.businessId === activeBusiness.id,
    );
    return bizWarehouses.find((w) => w.isDefault) || bizWarehouses[0] || null;
  }, [activeBusiness, data.warehouses]);

  const requireActiveBusiness = useCallback((): Business => {
    if (!activeBusiness) {
      throw new Error("Önce bir işletme seçmelisiniz.");
    }
    return activeBusiness;
  }, [activeBusiness]);

  const operatorName = activeStockSettings.operatorName || "Hesap sahibi";

  const setLanguage = useCallback((language: Language) => {
    setData((current) => ({ ...current, language }));
  }, []);

  const setActiveBusiness = useCallback((businessId: string) => {
    setData((current) => {
      if (!current.businesses.some((business) => business.id === businessId)) {
        return current;
      }
      return { ...current, activeBusinessId: businessId };
    });
  }, []);

  const addBusiness = useCallback(
    (name: string, currency: Currency = "TRY") => {
      const trimmedName = name.trim();
      if (!trimmedName) {
        throw new Error("İşletme adı zorunludur.");
      }

      const business: Business = {
        id: createId(),
        name: trimmedName,
        currency,
        createdAt: new Date().toISOString(),
      };

      setData((current) => ({
        ...current,
        businesses: [...current.businesses, business],
        warehouses: [...current.warehouses, createDefaultWarehouse(business.id)],
        stockSettings: {
          ...current.stockSettings,
          [business.id]: { ...DEFAULT_STOCK_SETTINGS },
        },
        activeBusinessId: business.id,
      }));

      return business;
    },
    [],
  );

  const updateBusiness = useCallback(
    (id: string, changes: Partial<Pick<Business, "name" | "currency">>) => {
      if (changes.name !== undefined && !changes.name.trim()) {
        throw new Error("İşletme adı boş bırakılamaz.");
      }

      setData((current) => ({
        ...current,
        businesses: current.businesses.map((business) =>
          business.id === id
            ? {
              ...business,
              ...(changes.name !== undefined
                ? { name: changes.name.trim() }
                : {}),
              ...(changes.currency !== undefined
                ? { currency: changes.currency }
                : {}),
            }
            : business,
        ),
      }));
    },
    [],
  );

  const addRecord = useCallback(
    <T extends { id: string; businessId: string; createdAt: string }>(
      collection: "customers" | "suppliers" | "expenses",
      record: Omit<T, "id" | "businessId" | "createdAt">,
    ): T => {
      const biz = requireActiveBusiness();

      if (
        (collection === "customers" || collection === "suppliers") &&
        !("name" in record && String(record.name).trim())
      ) {
        throw new Error(
          collection === "customers"
            ? "Müşteri adı zorunludur."
            : "Tedarikçi adı zorunludur.",
        );
      }

      if (collection === "expenses") {
        const description =
          "description" in record ? record.description : undefined;
        const amount = "amount" in record ? record.amount : undefined;

        if (typeof description !== "string" || !description.trim()) {
          throw new Error("Gider açıklaması zorunludur.");
        }
        if (
          typeof amount !== "number" ||
          !Number.isFinite(amount) ||
          amount < 0
        ) {
          throw new Error("Gider tutarı geçerli bir sayı olmalıdır.");
        }
      }

      const newRecord = {
        ...record,
        id: createId(),
        businessId: biz.id,
        createdAt: new Date().toISOString(),
      } as T;

      setData((current) => ({
        ...current,
        [collection]: [...current[collection], newRecord],
      }));

      return newRecord;
    },
    [requireActiveBusiness],
  );

  const updateRecord = useCallback(
    <T extends { id: string; businessId: string }>(
      collection: "customers" | "suppliers" | "expenses",
      id: string,
      changes: Partial<Omit<T, "id" | "businessId" | "createdAt">>,
    ) => {
      const biz = requireActiveBusiness();

      if (
        (collection === "customers" || collection === "suppliers") &&
        "name" in changes &&
        !String(changes.name ?? "").trim()
      ) {
        throw new Error(
          collection === "customers"
            ? "Müşteri adı boş bırakılamaz."
            : "Tedarikçi adı boş bırakılamaz.",
        );
      }

      if (collection === "expenses") {
        const expChanges = changes as RecordChanges<Expense>;
        if (
          expChanges.description !== undefined &&
          !expChanges.description.trim()
        ) {
          throw new Error("Gider açıklaması boş bırakılamaz.");
        }
        if (
          expChanges.amount !== undefined &&
          (!Number.isFinite(expChanges.amount) || expChanges.amount < 0)
        ) {
          throw new Error("Gider tutarı geçerli bir sayı olmalıdır.");
        }
      }

      setData((current) => ({
        ...current,
        [collection]: current[collection].map((record) =>
          record.id === id && record.businessId === biz.id
            ? { ...record, ...changes }
            : record,
        ),
      }));
    },
    [requireActiveBusiness],
  );

  const deleteRecord = useCallback(
    (collection: "customers" | "suppliers" | "expenses", id: string) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        [collection]: current[collection].filter(
          (record) =>
            !(record.id === id && record.businessId === activeBusiness.id),
        ),
        ...(collection === "suppliers"
          ? {
            products: current.products.map((product) =>
              product.businessId === activeBusiness.id &&
                product.supplierId === id
                ? { ...product, supplierId: null }
                : product,
            ),
          }
          : {}),
      }));
    },
    [activeBusiness],
  );

  const addCategory = useCallback(
    (name: string, description = ""): Category => {
      const biz = requireActiveBusiness();
      const trimmed = name.trim();
      if (!trimmed) {
        throw new Error("Kategori adı zorunludur.");
      }

      const duplicate = data.categories.some(
        (c) => c.businessId === biz.id && isSameText(c.name, trimmed),
      );
      if (duplicate) {
        throw new Error("Bu isimde bir kategori zaten mevcut.");
      }

      const category: Category = {
        id: createId(),
        businessId: biz.id,
        name: trimmed,
        description: description.trim(),
        createdAt: new Date().toISOString(),
      };

      setData((current) => ({
        ...current,
        categories: [...current.categories, category],
      }));

      return category;
    },
    [requireActiveBusiness, data.categories],
  );

  const updateCategory = useCallback(
    (id: string, changes: { name?: string; description?: string }) => {
      if (!activeBusiness) return;

      const target = data.categories.find(
        (c) => c.id === id && c.businessId === activeBusiness.id,
      );
      if (!target) return;

      const nextName =
        changes.name !== undefined ? changes.name.trim() : target.name;
      if (!nextName) {
        throw new Error("Kategori adı boş bırakılamaz.");
      }

      const duplicate = data.categories.some(
        (c) =>
          c.id !== id &&
          c.businessId === activeBusiness.id &&
          isSameText(c.name, nextName),
      );
      if (duplicate) {
        throw new Error("Bu isimde başka bir kategori zaten mevcut.");
      }

      setData((current) => ({
        ...current,
        categories: current.categories.map((c) =>
          c.id === id && c.businessId === activeBusiness.id
            ? {
              ...c,
              name: nextName,
              ...(changes.description !== undefined
                ? { description: changes.description.trim() }
                : {}),
            }
            : c,
        ),
        products:
          nextName !== target.name
            ? current.products.map((p) =>
              p.businessId === activeBusiness.id &&
                isSameText(p.category, target.name)
                ? { ...p, category: nextName }
                : p,
            )
            : current.products,
      }));
    },
    [activeBusiness, data.categories],
  );

  const deleteCategory = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      const target = data.categories.find(
        (c) => c.id === id && c.businessId === activeBusiness.id,
      );
      if (!target) return;

      setData((current) => ({
        ...current,
        categories: current.categories.filter(
          (c) => !(c.id === id && c.businessId === activeBusiness.id),
        ),
        products: current.products.map((p) =>
          p.businessId === activeBusiness.id &&
            isSameText(p.category, target.name)
            ? { ...p, category: "" }
            : p,
        ),
      }));
    },
    [activeBusiness, data.categories],
  );

  const addWarehouse = useCallback(
    (
      input: Omit<NewRecord<Warehouse>, "isDefault"> & { isDefault?: boolean },
    ): Warehouse => {
      const biz = requireActiveBusiness();

      if (!input.name.trim()) {
        throw new Error("Depo adı zorunludur.");
      }

      const bizWarehouses = data.warehouses.filter(
        (w) => w.businessId === biz.id,
      );
      const makeDefault = Boolean(input.isDefault) || bizWarehouses.length === 0;

      const warehouse: Warehouse = {
        id: createId(),
        businessId: biz.id,
        name: input.name.trim(),
        code:
          input.code.trim() ||
          `DEPO-${String(bizWarehouses.length + 1).padStart(2, "0")}`,
        location: input.location.trim(),
        manager: input.manager.trim() || operatorName,
        isDefault: makeDefault,
        notes: input.notes.trim(),
        createdAt: new Date().toISOString(),
      };

      setData((current) => ({
        ...current,
        warehouses: [
          ...current.warehouses.map((w) =>
            makeDefault && w.businessId === biz.id
              ? { ...w, isDefault: false }
              : w,
          ),
          warehouse,
        ],
      }));

      return warehouse;
    },
    [requireActiveBusiness, operatorName, data.warehouses],
  );

  const updateWarehouse = useCallback(
    (id: string, changes: RecordChanges<Warehouse>) => {
      if (!activeBusiness) return;

      if (changes.name !== undefined && !changes.name.trim()) {
        throw new Error("Depo adı zorunludur.");
      }

      setData((current) => {
        const bizWarehouses = current.warehouses.filter(
          (w) => w.businessId === activeBusiness.id,
        );
        const currentTarget = bizWarehouses.find((w) => w.id === id);
        const keepDefault =
          changes.isDefault === false &&
          currentTarget?.isDefault &&
          !bizWarehouses.some((w) => w.id !== id && w.isDefault);

        return {
          ...current,
          warehouses: current.warehouses.map((w) => {
            if (w.businessId !== activeBusiness.id) return w;
            if (w.id === id) {
              return {
                ...w,
                ...changes,
                ...(changes.name !== undefined
                  ? { name: changes.name.trim() }
                  : {}),
                ...(changes.code !== undefined
                  ? { code: changes.code.trim() || w.code }
                  : {}),
                ...(changes.location !== undefined
                  ? { location: changes.location.trim() }
                  : {}),
                ...(changes.manager !== undefined
                  ? { manager: changes.manager.trim() }
                  : {}),
                ...(changes.notes !== undefined
                  ? { notes: changes.notes.trim() }
                  : {}),
                ...(keepDefault ? { isDefault: true } : {}),
              };
            }
            return changes.isDefault ? { ...w, isDefault: false } : w;
          }),
        };
      });
    },
    [activeBusiness],
  );

  const deleteWarehouse = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      const bizWarehouses = data.warehouses.filter(
        (w) => w.businessId === activeBusiness.id,
      );
      const target = bizWarehouses.find((w) => w.id === id);
      if (!target) return;

      if (bizWarehouses.length <= 1) {
        throw new Error("İşletmede en az bir depo bulunmalıdır.");
      }

      const hasStock = data.products.some(
        (p) =>
          p.businessId === activeBusiness.id &&
          (p.warehouseStocks?.[id] || 0) > 0,
      );
      if (hasStock) {
        throw new Error(
          "İçinde stok bulunan depo silinemez. Önce stokları başka bir depoya transfer edin.",
        );
      }

      const fallback = bizWarehouses.find((w) => w.id !== id)!;

      setData((current) => ({
        ...current,
        warehouses: current.warehouses
          .filter((w) => !(w.id === id && w.businessId === activeBusiness.id))
          .map((w) =>
            target.isDefault && w.id === fallback.id
              ? { ...w, isDefault: true }
              : w,
          ),
        products: current.products.map((p) => {
          if (p.businessId !== activeBusiness.id || !p.warehouseStocks) return p;
          const nextMap = { ...p.warehouseStocks };
          delete nextMap[id];
          return { ...p, warehouseStocks: nextMap };
        }),
      }));
    },
    [activeBusiness, data.products, data.warehouses],
  );

  const addProduct = useCallback(
    (record: NewRecord<Product>, initialWarehouseId?: string): Product => {
      const biz = requireActiveBusiness();

      const defWhId =
        initialWarehouseId || defaultWarehouse?.id || createId();
      const warehouseStocks = record.warehouseStocks
        ? { ...record.warehouseStocks }
        : { [defWhId]: Math.max(0, Math.round(record.stock || 0)) };
      const totalStock = sumWarehouseStocks(warehouseStocks);
      const nowIso = new Date().toISOString();

      const newProduct: Product = {
        ...record,
        id: createId(),
        businessId: biz.id,
        barcode: record.barcode?.trim() ?? "",
        unit: record.unit?.trim() || "Adet",
        description: record.description?.trim() ?? "",
        supplierId: record.supplierId ?? null,
        trackLotSerial: Boolean(record.trackLotSerial),
        warehouseStocks,
        stock: totalStock,
        createdAt: nowIso,
      };

      setData((current) => {
        const initialMovement: StockMovement | null =
          totalStock > 0
            ? {
              id: createId(),
              businessId: biz.id,
              productId: newProduct.id,
              productName: newProduct.name,
              type: "in",
              quantity: totalStock,
              note: "Ürün açılış stoğu",
              warehouseId: defWhId,
              supplierId: newProduct.supplierId ?? null,
              status: "active",
              performedBy: operatorName,
              source: "manual",
              previousStock: 0,
              newStock: totalStock,
              createdAt: nowIso,
            }
            : null;

        return {
          ...current,
          categories: appendMissingCategory(
            current.categories,
            biz.id,
            newProduct.category,
            nowIso,
          ),
          products: [...current.products, newProduct],
          stockMovements: initialMovement
            ? [...current.stockMovements, initialMovement]
            : current.stockMovements,
        };
      });

      return newProduct;
    },
    [requireActiveBusiness, operatorName, defaultWarehouse?.id],
  );

  const updateProduct = useCallback(
    (id: string, changes: RecordChanges<Product>) => {
      if (!activeBusiness) return;

      const defWhId = defaultWarehouse?.id || "default";

      setData((current) => ({
        ...current,
        categories: appendMissingCategory(
          current.categories,
          activeBusiness.id,
          changes.category,
        ),
        products: current.products.map((product) => {
          if (
            product.id !== id ||
            product.businessId !== activeBusiness.id
          ) {
            return product;
          }

          const merged: Product = { ...product, ...changes };
          if (changes.warehouseStocks) {
            merged.warehouseStocks = { ...changes.warehouseStocks };
            merged.stock = sumWarehouseStocks(merged.warehouseStocks);
          } else if (changes.stock !== undefined) {
            const existingMap = {
              ...(product.warehouseStocks || { [defWhId]: product.stock }),
            };
            const currentTotal = sumWarehouseStocks(existingMap);
            const delta = changes.stock - currentTotal;
            const targetKey =
              existingMap[defWhId] !== undefined
                ? defWhId
                : Object.keys(existingMap)[0] || defWhId;
            existingMap[targetKey] = Math.max(
              0,
              (existingMap[targetKey] || 0) + delta,
            );
            merged.warehouseStocks = existingMap;
            merged.stock = sumWarehouseStocks(existingMap);
          }
          return merged;
        }),
      }));
    },
    [activeBusiness, defaultWarehouse?.id],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        products: current.products.filter(
          (product) =>
            !(product.id === id && product.businessId === activeBusiness.id),
        ),
        stockLots: current.stockLots.filter(
          (lot) =>
            !(lot.productId === id && lot.businessId === activeBusiness.id),
        ),
      }));
    },
    [activeBusiness],
  );

  const addStockMovement = useCallback(
    (
      productId: string,
      type: "in" | "out",
      quantity: number,
      note = "",
      options: StockMovementOptions = {},
    ): StockMovement => {
      const biz = requireActiveBusiness();

      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Stok hareket miktarı sıfırdan büyük olmalıdır.");
      }

      const product = data.products.find(
        (item) => item.id === productId && item.businessId === biz.id,
      );
      if (!product) {
        throw new Error("Ürün bulunamadı.");
      }

      const targetWarehouseId =
        options.warehouseId || defaultWarehouse?.id || "";
      const currentMap = ensureWarehouseStocks(
        product,
        defaultWarehouse?.id || targetWarehouseId,
      );
      const currentWhStock = targetWarehouseId
        ? currentMap[targetWarehouseId] || 0
        : product.stock;

      if (type === "out") {
        if (quantity > product.stock) {
          throw new Error(
            `Yetersiz stok. Mevcut toplam stok miktarı: ${product.stock}`,
          );
        }
        if (targetWarehouseId && quantity > currentWhStock) {
          throw new Error(
            `Seçilen depoda yetersiz stok. Depodaki mevcut miktar: ${currentWhStock}`,
          );
        }
        if (options.lotId) {
          const targetLot = data.stockLots.find(
            (l) => l.id === options.lotId && l.businessId === biz.id,
          );
          if (!targetLot || targetLot.quantity < quantity) {
            throw new Error(
              `Seçilen parti/lotta yetersiz stok. Mevcut miktar: ${targetLot?.quantity ?? 0}`,
            );
          }
        }
      }

      const nowIso = new Date().toISOString();
      const operator = options.performedBy?.trim() || operatorName;
      const lotNumber = options.lotNumber?.trim() || "";
      const serialNumber = options.serialNumber?.trim() || "";
      const expiryDate = options.expiryDate?.trim() || "";

      const isCreatingLot =
        type === "in" &&
        Boolean(lotNumber || serialNumber || expiryDate) &&
        Boolean(targetWarehouseId);

      const createdOrUpdatedLotId = isCreatingLot
        ? createId()
        : options.lotId || null;

      const previousStock = product.stock;
      const newStock =
        type === "in" ? product.stock + quantity : product.stock - quantity;

      const movement: StockMovement = {
        id: createId(),
        businessId: biz.id,
        productId: product.id,
        productName: product.name,
        type,
        quantity,
        note: note.trim(),
        warehouseId: targetWarehouseId || null,
        lotId: createdOrUpdatedLotId,
        lotNumber: lotNumber || undefined,
        serialNumber: serialNumber || undefined,
        expiryDate: expiryDate || undefined,
        supplierId: options.supplierId ?? product.supplierId ?? null,
        status: "active",
        performedBy: operator,
        source: options.source || "manual",
        referenceId: options.referenceId ?? null,
        previousStock,
        newStock,
        createdAt: nowIso,
      };

      setData((current) => {
        const nextProducts = current.products.map((item) => {
          if (item.id !== productId || item.businessId !== biz.id) {
            return item;
          }
          const map = ensureWarehouseStocks(
            item,
            defaultWarehouse?.id || targetWarehouseId,
          );
          if (targetWarehouseId) {
            map[targetWarehouseId] =
              type === "in"
                ? (map[targetWarehouseId] || 0) + quantity
                : Math.max(0, (map[targetWarehouseId] || 0) - quantity);
          }
          return {
            ...item,
            warehouseStocks: map,
            stock: targetWarehouseId ? sumWarehouseStocks(map) : newStock,
          };
        });

        let nextLots = current.stockLots;
        if (isCreatingLot && createdOrUpdatedLotId) {
          nextLots = [
            ...nextLots,
            {
              id: createdOrUpdatedLotId,
              businessId: biz.id,
              productId: product.id,
              warehouseId: targetWarehouseId,
              lotNumber: lotNumber || `LOT-${Date.now().toString().slice(-5)}`,
              serialNumber,
              quantity,
              expiryDate,
              supplierId: options.supplierId ?? product.supplierId ?? null,
              notes: note.trim(),
              createdAt: nowIso,
            },
          ];
        } else if (type === "out" && options.lotId) {
          nextLots = nextLots.map((lot) =>
            lot.id === options.lotId && lot.businessId === biz.id
              ? { ...lot, quantity: Math.max(0, lot.quantity - quantity) }
              : lot,
          );
        }

        return {
          ...current,
          products: nextProducts,
          stockLots: nextLots,
          stockMovements: [...current.stockMovements, movement],
        };
      });

      return movement;
    },
    [
      requireActiveBusiness,
      operatorName,
      data.products,
      data.stockLots,
      defaultWarehouse?.id,
    ],
  );

  const updateStockMovement = useCallback(
    (
      id: string,
      changes: {
        quantity?: number;
        note?: string;
        warehouseId?: string;
        lotNumber?: string;
        serialNumber?: string;
        expiryDate?: string;
        performedBy?: string;
      },
    ) => {
      if (!activeBusiness) return;

      const movement = data.stockMovements.find(
        (m) => m.id === id && m.businessId === activeBusiness.id,
      );
      if (!movement) {
        throw new Error("Stok hareketi bulunamadı.");
      }
      if (movement.status === "cancelled") {
        throw new Error("İptal edilmiş stok hareketi düzenlenemez.");
      }

      const nextQty =
        changes.quantity !== undefined ? changes.quantity : movement.quantity;

      if (!Number.isFinite(nextQty) || nextQty <= 0) {
        throw new Error("Miktar sıfırdan büyük olmalıdır.");
      }

      if (movement.type === "transfer" && nextQty !== movement.quantity) {
        throw new Error(
          "Transfer hareketlerinde miktar değiştirmek için hareketi iptal edip yeniden transfer oluşturun.",
        );
      }

      const product = data.products.find(
        (p) =>
          p.id === movement.productId && p.businessId === activeBusiness.id,
      );
      if (!product) {
        throw new Error("İlgili ürün bulunamadı.");
      }

      const defWhId = defaultWarehouse?.id || "";
      const oldWhId = movement.warehouseId || defWhId;
      const newWhId =
        changes.warehouseId !== undefined ? changes.warehouseId : oldWhId;

      const signedOld =
        movement.type === "in" ? movement.quantity : -movement.quantity;
      const signedNew = movement.type === "in" ? nextQty : -nextQty;
      const deltaTotal = signedNew - signedOld;

      const whMap = ensureWarehouseStocks(product, defWhId);
      if (oldWhId) whMap[oldWhId] = (whMap[oldWhId] || 0) - signedOld;
      if (newWhId) whMap[newWhId] = (whMap[newWhId] || 0) + signedNew;

      if (
        (oldWhId && whMap[oldWhId] < 0) ||
        (newWhId && whMap[newWhId] < 0) ||
        product.stock + deltaTotal < 0
      ) {
        throw new Error(
          "Bu düzeltme depo veya toplam stok miktarını sıfırın altına düşüreceği için uygulanamaz.",
        );
      }

      if (movement.lotId) {
        const linkedLot = data.stockLots.find(
          (l) => l.id === movement.lotId && l.businessId === activeBusiness.id,
        );
        if (linkedLot && linkedLot.quantity + deltaTotal < 0) {
          throw new Error(
            "Bu düzeltme ilgili parti/lot stok miktarını sıfırın altına düşüreceği için uygulanamaz.",
          );
        }
      }

      const nowIso = new Date().toISOString();
      const editor = changes.performedBy?.trim() || operatorName;

      setData((current) => ({
        ...current,
        products: current.products.map((item) => {
          if (
            item.id !== movement.productId ||
            item.businessId !== activeBusiness.id
          ) {
            return item;
          }
          const updatedMap = ensureWarehouseStocks(item, defWhId);
          if (oldWhId) {
            updatedMap[oldWhId] = (updatedMap[oldWhId] || 0) - signedOld;
          }
          if (newWhId) {
            updatedMap[newWhId] = (updatedMap[newWhId] || 0) + signedNew;
          }
          return {
            ...item,
            warehouseStocks: updatedMap,
            stock: sumWarehouseStocks(updatedMap),
          };
        }),
        stockLots: movement.lotId
          ? current.stockLots.map((lot) => {
            if (
              lot.id !== movement.lotId ||
              lot.businessId !== activeBusiness.id
            ) {
              return lot;
            }
            return {
              ...lot,
              quantity: Math.max(0, lot.quantity + deltaTotal),
              warehouseId: newWhId || lot.warehouseId,
              ...(changes.lotNumber !== undefined
                ? { lotNumber: changes.lotNumber.trim() }
                : {}),
              ...(changes.serialNumber !== undefined
                ? { serialNumber: changes.serialNumber.trim() }
                : {}),
              ...(changes.expiryDate !== undefined
                ? { expiryDate: changes.expiryDate.trim() }
                : {}),
            };
          })
          : current.stockLots,
        stockMovements: current.stockMovements.map((m) =>
          m.id === id && m.businessId === activeBusiness.id
            ? {
              ...m,
              quantity: nextQty,
              warehouseId: newWhId || null,
              ...(changes.note !== undefined
                ? { note: changes.note.trim() }
                : {}),
              ...(changes.lotNumber !== undefined
                ? { lotNumber: changes.lotNumber.trim() || undefined }
                : {}),
              ...(changes.serialNumber !== undefined
                ? { serialNumber: changes.serialNumber.trim() || undefined }
                : {}),
              ...(changes.expiryDate !== undefined
                ? { expiryDate: changes.expiryDate.trim() || undefined }
                : {}),
              originalQuantity: m.originalQuantity ?? m.quantity,
              newStock: product.stock + deltaTotal,
              editedAt: nowIso,
              editedBy: editor,
            }
            : m,
        ),
      }));
    },
    [
      activeBusiness,
      operatorName,
      data.products,
      data.stockLots,
      data.stockMovements,
      defaultWarehouse?.id,
    ],
  );

  const cancelStockMovement = useCallback(
    (id: string, reason = "") => {
      if (!activeBusiness) return;

      const movement = data.stockMovements.find(
        (m) => m.id === id && m.businessId === activeBusiness.id,
      );
      if (!movement) {
        throw new Error("Stok hareketi bulunamadı.");
      }
      if (movement.status === "cancelled") {
        throw new Error("Bu stok hareketi zaten iptal edilmiş.");
      }

      const product = data.products.find(
        (p) =>
          p.id === movement.productId && p.businessId === activeBusiness.id,
      );
      if (!product) {
        throw new Error("İlgili ürün bulunamadı.");
      }

      const defWhId = defaultWarehouse?.id || "";
      const whId = movement.warehouseId || defWhId;
      const whMap = ensureWarehouseStocks(product, defWhId);

      if (movement.type === "in") {
        if (product.stock < movement.quantity) {
          throw new Error(
            "Bu giriş hareketine ait stok zaten kullanıldığı için iptal edilemiyor.",
          );
        }
        if (whId && (whMap[whId] || 0) < movement.quantity) {
          throw new Error(
            "İlgili depodaki stok yetersiz olduğu için bu giriş hareketi iptal edilemiyor.",
          );
        }
        if (movement.lotId) {
          const linkedLot = data.stockLots.find(
            (l) => l.id === movement.lotId && l.businessId === activeBusiness.id,
          );
          if (linkedLot && linkedLot.quantity < movement.quantity) {
            throw new Error(
              "Bu giriş partisine ait stok kullanıldığı için hareket iptal edilemiyor.",
            );
          }
        }
      } else if (movement.type === "transfer") {
        const toWh = movement.toWarehouseId;
        if (toWh && (whMap[toWh] || 0) < movement.quantity) {
          throw new Error(
            "Hedef depodaki stok harcandığı için bu transfer iptal edilemiyor.",
          );
        }
      }

      const nowIso = new Date().toISOString();

      setData((current) => {
        let nextLots = current.stockLots;
        if (movement.lotId) {
          if (movement.type === "in" || movement.type === "out") {
            nextLots = nextLots.map((lot) => {
              if (
                lot.id !== movement.lotId ||
                lot.businessId !== activeBusiness.id
              ) {
                return lot;
              }
              const nextLotQty =
                movement.type === "in"
                  ? Math.max(0, lot.quantity - movement.quantity)
                  : lot.quantity + movement.quantity;
              return { ...lot, quantity: nextLotQty };
            });
          } else if (movement.type === "transfer" && movement.toWarehouseId) {
            const sourceLot = nextLots.find(
              (l) => l.id === movement.lotId && l.businessId === activeBusiness.id,
            );
            if (sourceLot) {
              const targetLot = nextLots.find(
                (l) =>
                  l.businessId === activeBusiness.id &&
                  l.productId === movement.productId &&
                  l.warehouseId === movement.toWarehouseId &&
                  l.lotNumber === sourceLot.lotNumber,
              );
              nextLots = nextLots.map((lot) => {
                if (lot.id === sourceLot.id) {
                  return { ...lot, quantity: lot.quantity + movement.quantity };
                }
                if (targetLot && lot.id === targetLot.id) {
                  return {
                    ...lot,
                    quantity: Math.max(0, lot.quantity - movement.quantity),
                  };
                }
                return lot;
              });
            }
          }
        }

        return {
          ...current,
          products: current.products.map((item) => {
            if (
              item.id !== movement.productId ||
              item.businessId !== activeBusiness.id
            ) {
              return item;
            }
            const map = ensureWarehouseStocks(item, defWhId);
            if (movement.type === "in" && whId) {
              map[whId] = Math.max(0, (map[whId] || 0) - movement.quantity);
            } else if (movement.type === "out" && whId) {
              map[whId] = (map[whId] || 0) + movement.quantity;
            } else if (
              movement.type === "transfer" &&
              whId &&
              movement.toWarehouseId
            ) {
              map[movement.toWarehouseId] = Math.max(
                0,
                (map[movement.toWarehouseId] || 0) - movement.quantity,
              );
              map[whId] = (map[whId] || 0) + movement.quantity;
            }
            return {
              ...item,
              warehouseStocks: map,
              stock: sumWarehouseStocks(map),
            };
          }),
          stockLots: nextLots,
          stockMovements: current.stockMovements.map((m) =>
            m.id === id && m.businessId === activeBusiness.id
              ? {
                ...m,
                status: "cancelled",
                cancelledAt: nowIso,
                cancelledBy: operatorName,
                cancelReason:
                  reason.trim() || "Kullanıcı tarafından iptal edildi",
              }
              : m,
          ),
        };
      });
    },
    [
      activeBusiness,
      operatorName,
      data.products,
      data.stockLots,
      data.stockMovements,
      defaultWarehouse?.id,
    ],
  );

  const transferStock = useCallback(
    (input: TransferStockInput): StockMovement => {
      const biz = requireActiveBusiness();

      const {
        productId,
        fromWarehouseId,
        toWarehouseId,
        quantity,
        lotId,
        note = "",
        performedBy,
      } = input;

      if (!fromWarehouseId || !toWarehouseId) {
        throw new Error("Kaynak ve hedef depo seçilmelidir.");
      }
      if (fromWarehouseId === toWarehouseId) {
        throw new Error("Kaynak ve hedef depo aynı olamaz.");
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Transfer miktarı sıfırdan büyük olmalıdır.");
      }

      const product = data.products.find(
        (p) => p.id === productId && p.businessId === biz.id,
      );
      if (!product) {
        throw new Error("Ürün bulunamadı.");
      }

      const defWhId = defaultWarehouse?.id || fromWarehouseId;
      const whMap = ensureWarehouseStocks(product, defWhId);
      const sourceQty = whMap[fromWarehouseId] || 0;

      if (sourceQty < quantity) {
        throw new Error(
          `Kaynak depoda yetersiz stok. Mevcut miktar: ${sourceQty}`,
        );
      }

      const sourceLot = lotId
        ? data.stockLots.find(
          (l) => l.id === lotId && l.businessId === biz.id,
        )
        : undefined;

      if (sourceLot && sourceLot.quantity < quantity) {
        throw new Error(
          `Seçilen parti/lotta yetersiz stok. Mevcut miktar: ${sourceLot.quantity}`,
        );
      }

      const fromWh = data.warehouses.find((w) => w.id === fromWarehouseId);
      const toWh = data.warehouses.find((w) => w.id === toWarehouseId);
      const nowIso = new Date().toISOString();
      const operator = performedBy?.trim() || operatorName;

      const movement: StockMovement = {
        id: createId(),
        businessId: biz.id,
        productId: product.id,
        productName: product.name,
        type: "transfer",
        quantity,
        note:
          note.trim() ||
          `${fromWh?.name || "Kaynak depo"} → ${toWh?.name || "Hedef depo"} transfer`,
        warehouseId: fromWarehouseId,
        toWarehouseId,
        lotId: sourceLot?.id ?? null,
        lotNumber: sourceLot?.lotNumber,
        serialNumber: sourceLot?.serialNumber,
        expiryDate: sourceLot?.expiryDate,
        status: "active",
        performedBy: operator,
        source: "transfer",
        previousStock: product.stock,
        newStock: product.stock,
        createdAt: nowIso,
      };

      setData((current) => {
        let nextLots = current.stockLots;
        if (sourceLot) {
          nextLots = [
            ...nextLots.map((l) =>
              l.id === sourceLot.id
                ? { ...l, quantity: Math.max(0, l.quantity - quantity) }
                : l,
            ),
            {
              id: createId(),
              businessId: biz.id,
              productId: product.id,
              warehouseId: toWarehouseId,
              lotNumber: sourceLot.lotNumber,
              serialNumber: sourceLot.serialNumber,
              quantity,
              expiryDate: sourceLot.expiryDate,
              supplierId: sourceLot.supplierId ?? null,
              notes: `${fromWh?.name || "Depo"} transferi`,
              createdAt: nowIso,
            },
          ];
        }

        return {
          ...current,
          products: current.products.map((item) => {
            if (item.id !== productId || item.businessId !== biz.id) {
              return item;
            }
            const nextMap = ensureWarehouseStocks(item, defWhId);
            nextMap[fromWarehouseId] = Math.max(
              0,
              (nextMap[fromWarehouseId] || 0) - quantity,
            );
            nextMap[toWarehouseId] = (nextMap[toWarehouseId] || 0) + quantity;
            return {
              ...item,
              warehouseStocks: nextMap,
              stock: sumWarehouseStocks(nextMap),
            };
          }),
          stockLots: nextLots,
          stockMovements: [...current.stockMovements, movement],
        };
      });

      return movement;
    },
    [
      requireActiveBusiness,
      operatorName,
      data.products,
      data.stockLots,
      data.warehouses,
      defaultWarehouse?.id,
    ],
  );

  const addStockLot = useCallback(
    (record: NewRecord<StockLot>): StockLot => {
      const biz = requireActiveBusiness();

      const lot: StockLot = {
        ...record,
        id: createId(),
        businessId: biz.id,
        createdAt: new Date().toISOString(),
      };

      setData((current) => ({
        ...current,
        stockLots: [...current.stockLots, lot],
      }));

      return lot;
    },
    [requireActiveBusiness],
  );

  const updateStockLot = useCallback(
    (id: string, changes: RecordChanges<StockLot>) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        stockLots: current.stockLots.map((lot) =>
          lot.id === id && lot.businessId === activeBusiness.id
            ? { ...lot, ...changes }
            : lot,
        ),
      }));
    },
    [activeBusiness],
  );

  const deleteStockLot = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        stockLots: current.stockLots.filter(
          (lot) => !(lot.id === id && lot.businessId === activeBusiness.id),
        ),
      }));
    },
    [activeBusiness],
  );

  const createStockCount = useCallback(
    (input: {
      title: string;
      warehouseId: string;
      countedAt?: string;
      performedBy?: string;
      notes?: string;
      items: StockCountItem[];
    }): StockCountSession => {
      const biz = requireActiveBusiness();
      const nowIso = new Date().toISOString();

      const session: StockCountSession = {
        id: createId(),
        businessId: biz.id,
        title: input.title.trim() || `Stok Sayımı ${nowIso.slice(0, 10)}`,
        warehouseId: input.warehouseId || "all",
        status: "draft",
        countedAt: input.countedAt || nowIso.slice(0, 10),
        performedBy: input.performedBy?.trim() || operatorName,
        notes: input.notes?.trim() || "",
        items: input.items,
        createdAt: nowIso,
      };

      setData((current) => ({
        ...current,
        stockCounts: [session, ...current.stockCounts],
      }));

      return session;
    },
    [requireActiveBusiness, operatorName],
  );

  const updateStockCount = useCallback(
    (
      id: string,
      changes: Partial<
        Pick<StockCountSession, "title" | "countedAt" | "notes" | "items">
      >,
    ) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        stockCounts: current.stockCounts.map((session) =>
          session.id === id &&
            session.businessId === activeBusiness.id &&
            session.status === "draft"
            ? { ...session, ...changes }
            : session,
        ),
      }));
    },
    [activeBusiness],
  );

  const completeStockCount = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      const session = data.stockCounts.find(
        (s) => s.id === id && s.businessId === activeBusiness.id,
      );
      if (!session || session.status === "completed") return;

      const defWhId = defaultWarehouse?.id || "";
      const targetWhId =
        session.warehouseId === "all" ? defWhId : session.warehouseId;
      const nowIso = new Date().toISOString();

      setData((current) => {
        const adjustmentMovements: StockMovement[] = [];
        const updatedProducts = current.products.map((product) => {
          if (product.businessId !== activeBusiness.id) return product;
          const countItem = session.items.find(
            (item) => item.productId === product.id,
          );
          if (!countItem) return product;

          const map = ensureWarehouseStocks(product, defWhId);
          const currentWhQty =
            session.warehouseId === "all"
              ? product.stock
              : map[targetWhId] || 0;
          const diff = countItem.countedStock - currentWhQty;

          if (diff === 0) return product;

          const prevStock = product.stock;

          if (session.warehouseId === "all") {
            if (diff > 0) {
              map[defWhId] = (map[defWhId] || 0) + diff;
            } else {
              let remaining = Math.abs(diff);
              for (const key of Object.keys(map)) {
                if (remaining <= 0) break;
                const take = Math.min(map[key] || 0, remaining);
                map[key] = (map[key] || 0) - take;
                remaining -= take;
              }
            }
          } else if (targetWhId) {
            map[targetWhId] = Math.max(0, countItem.countedStock);
          }

          const newTotal = sumWarehouseStocks(map);

          adjustmentMovements.push({
            id: createId(),
            businessId: activeBusiness.id,
            productId: product.id,
            productName: product.name,
            type: diff > 0 ? "in" : "out",
            quantity: Math.abs(diff),
            note: `Sayım farkı düzeltmesi (${session.title})`,
            warehouseId: targetWhId || null,
            status: "active",
            performedBy: session.performedBy || "Hesap sahibi",
            source: "stock_count",
            referenceId: session.id,
            previousStock: prevStock,
            newStock: newTotal,
            createdAt: nowIso,
          });

          return {
            ...product,
            warehouseStocks: map,
            stock: newTotal,
          };
        });

        return {
          ...current,
          products: updatedProducts,
          stockMovements: [...current.stockMovements, ...adjustmentMovements],
          stockCounts: current.stockCounts.map((s) =>
            s.id === id && s.businessId === activeBusiness.id
              ? { ...s, status: "completed", completedAt: nowIso }
              : s,
          ),
        };
      });
    },
    [activeBusiness, data.stockCounts, defaultWarehouse?.id],
  );

  const deleteStockCount = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        stockCounts: current.stockCounts.filter(
          (s) => !(s.id === id && s.businessId === activeBusiness.id),
        ),
      }));
    },
    [activeBusiness],
  );

  const updateStockSettings = useCallback(
    (changes: Partial<StockAutomationSettings>) => {
      if (!activeBusiness) return;

      setData((current) => ({
        ...current,
        stockSettings: {
          ...current.stockSettings,
          [activeBusiness.id]: {
            ...DEFAULT_STOCK_SETTINGS,
            ...(current.stockSettings[activeBusiness.id] || {}),
            ...changes,
          },
        },
      }));
    },
    [activeBusiness],
  );

  const addSale = useCallback(
    (record: NewRecord<Sale>): Sale => {
      const biz = requireActiveBusiness();

      const saleId = createId();
      const nowIso = new Date().toISOString();
      const qty = Number(record.quantity || 0);
      const shouldDeduct =
        activeStockSettings.autoDeductOnSale &&
        record.status === "completed" &&
        Boolean(record.productId) &&
        qty > 0;

      const defWhId = defaultWarehouse?.id || "";
      const targetWhId = record.warehouseId || defWhId;

      if (shouldDeduct && record.productId) {
        const product = data.products.find(
          (p) => p.id === record.productId && p.businessId === biz.id,
        );
        if (!product) {
          throw new Error("Satış için seçilen ürün bulunamadı.");
        }
        const whMap = ensureWarehouseStocks(product, defWhId);
        const whQty = targetWhId ? whMap[targetWhId] || 0 : product.stock;
        if (product.stock < qty) {
          throw new Error(
            `Yetersiz stok! ${product.name} için mevcut stok: ${product.stock}`,
          );
        }
        if (targetWhId && whQty < qty) {
          throw new Error(
            `Seçilen depoda yetersiz stok! Depodaki mevcut miktar: ${whQty}`,
          );
        }
      }

      const newSale: Sale = {
        ...record,
        id: saleId,
        businessId: biz.id,
        stockDeducted: shouldDeduct,
        warehouseId: record.productId ? targetWhId || null : null,
        createdAt: nowIso,
      };

      setData((current) => {
        let nextProducts = current.products;
        let nextMovements = current.stockMovements;

        if (shouldDeduct && record.productId) {
          const targetProduct = current.products.find(
            (p) => p.id === record.productId && p.businessId === biz.id,
          );
          if (targetProduct) {
            const prevStock = targetProduct.stock;
            nextProducts = current.products.map((item) => {
              if (item.id !== record.productId || item.businessId !== biz.id) {
                return item;
              }
              const map = ensureWarehouseStocks(item, defWhId);
              if (targetWhId) {
                map[targetWhId] = Math.max(0, (map[targetWhId] || 0) - qty);
              }
              return {
                ...item,
                warehouseStocks: map,
                stock: sumWarehouseStocks(map),
              };
            });

            nextMovements = [
              ...current.stockMovements,
              {
                id: createId(),
                businessId: biz.id,
                productId: targetProduct.id,
                productName: targetProduct.name,
                type: "out",
                quantity: qty,
                note: `Satış otomatik stok düşümü (${record.description})`,
                warehouseId: targetWhId || null,
                status: "active",
                performedBy: operatorName,
                source: "sale",
                referenceId: saleId,
                previousStock: prevStock,
                newStock: Math.max(0, prevStock - qty),
                createdAt: nowIso,
              },
            ];
          }
        }

        return {
          ...current,
          products: nextProducts,
          stockMovements: nextMovements,
          sales: [...current.sales, newSale],
        };
      });

      return newSale;
    },
    [
      requireActiveBusiness,
      activeStockSettings.autoDeductOnSale,
      operatorName,
      data.products,
      defaultWarehouse?.id,
    ],
  );

  const updateSale = useCallback(
    (id: string, changes: RecordChanges<Sale>) => {
      if (!activeBusiness) return;

      const existing = data.sales.find(
        (s) => s.id === id && s.businessId === activeBusiness.id,
      );
      if (!existing) return;

      const nextStatus = changes.status ?? existing.status;
      const nextProductId =
        changes.productId !== undefined
          ? changes.productId
          : (existing.productId ?? null);
      const nextQty =
        changes.quantity !== undefined
          ? Number(changes.quantity || 0)
          : Number(existing.quantity || 0);
      const defWhId = defaultWarehouse?.id || "";
      const oldWhId = existing.warehouseId || defWhId;
      const nextWhId =
        changes.warehouseId !== undefined
          ? changes.warehouseId || defWhId
          : oldWhId;
      const nextDesc = changes.description ?? existing.description;

      const wasDeducted = Boolean(
        existing.stockDeducted &&
        existing.productId &&
        Number(existing.quantity || 0) > 0,
      );
      const shouldBeDeducted = Boolean(
        activeStockSettings.autoDeductOnSale &&
        nextStatus === "completed" &&
        nextProductId &&
        nextQty > 0,
      );

      const needReapply =
        wasDeducted &&
        shouldBeDeducted &&
        (existing.productId !== nextProductId ||
          Number(existing.quantity || 0) !== nextQty ||
          oldWhId !== nextWhId);

      if ((shouldBeDeducted && !wasDeducted) || needReapply) {
        const targetProduct = data.products.find(
          (p) => p.id === nextProductId && p.businessId === activeBusiness.id,
        );
        if (!targetProduct) {
          throw new Error("Satış için seçilen ürün bulunamadı.");
        }
        const map = ensureWarehouseStocks(targetProduct, defWhId);
        let simulatedTotal = targetProduct.stock;
        let simulatedWh = nextWhId ? map[nextWhId] || 0 : targetProduct.stock;
        if (needReapply && existing.productId === nextProductId) {
          const oldQty = Number(existing.quantity || 0);
          simulatedTotal += oldQty;
          if (oldWhId === nextWhId) {
            simulatedWh += oldQty;
          }
        }
        if (simulatedTotal < nextQty) {
          throw new Error(
            `Yetersiz stok! ${targetProduct.name} için kullanılabilir stok: ${simulatedTotal}`,
          );
        }
        if (nextWhId && simulatedWh < nextQty) {
          throw new Error(
            `Seçilen depoda yetersiz stok! Kullanılabilir miktar: ${simulatedWh}`,
          );
        }
      }

      const nowIso = new Date().toISOString();

      setData((current) => {
        let nextProducts = current.products;
        const addedMovements: StockMovement[] = [];

        const applyDelta = (
          prodId: string,
          whId: string,
          delta: number,
          source: StockMovementSource,
          note: string,
        ) => {
          const prod = nextProducts.find(
            (p) => p.id === prodId && p.businessId === activeBusiness.id,
          );
          if (!prod) return;
          const prevStock = prod.stock;
          nextProducts = nextProducts.map((item) => {
            if (item.id !== prodId || item.businessId !== activeBusiness.id) {
              return item;
            }
            const map = ensureWarehouseStocks(item, defWhId);
            if (whId) {
              map[whId] = Math.max(0, (map[whId] || 0) + delta);
            }
            return {
              ...item,
              warehouseStocks: map,
              stock: sumWarehouseStocks(map),
            };
          });
          const updatedProd = nextProducts.find(
            (p) => p.id === prodId && p.businessId === activeBusiness.id,
          );
          addedMovements.push({
            id: createId(),
            businessId: activeBusiness.id,
            productId: prod.id,
            productName: prod.name,
            type: delta > 0 ? "in" : "out",
            quantity: Math.abs(delta),
            note,
            warehouseId: whId || null,
            status: "active",
            performedBy: operatorName,
            source,
            referenceId: existing.id,
            previousStock: prevStock,
            newStock: updatedProd?.stock ?? Math.max(0, prevStock + delta),
            createdAt: nowIso,
          });
        };

        let nextStockDeductedFlag = existing.stockDeducted ?? false;

        if (wasDeducted && !shouldBeDeducted) {
          if (
            activeStockSettings.autoRestoreOnSaleCancel &&
            existing.productId
          ) {
            applyDelta(
              existing.productId,
              oldWhId,
              Number(existing.quantity || 0),
              "sale_cancel",
              nextStatus === "cancelled"
                ? `İptal edilen satış iadesi (${nextDesc})`
                : `Beklemeye alınan satış iadesi (${nextDesc})`,
            );
            nextStockDeductedFlag = false;
          }
        } else if (!wasDeducted && shouldBeDeducted && nextProductId) {
          applyDelta(
            nextProductId,
            nextWhId,
            -nextQty,
            "sale",
            `Satış otomatik stok düşümü (${nextDesc})`,
          );
          nextStockDeductedFlag = true;
        } else if (needReapply && existing.productId && nextProductId) {
          applyDelta(
            existing.productId,
            oldWhId,
            Number(existing.quantity || 0),
            "sale_cancel",
            `Satış güncelleme stok iadesi (${existing.description})`,
          );
          applyDelta(
            nextProductId,
            nextWhId,
            -nextQty,
            "sale",
            `Satış güncelleme stok düşümü (${nextDesc})`,
          );
          nextStockDeductedFlag = true;
        }

        return {
          ...current,
          products: nextProducts,
          stockMovements: [...current.stockMovements, ...addedMovements],
          sales: current.sales.map((sale) =>
            sale.id === id && sale.businessId === activeBusiness.id
              ? {
                ...sale,
                ...changes,
                warehouseId: nextProductId ? nextWhId || null : null,
                stockDeducted: nextStockDeductedFlag,
              }
              : sale,
          ),
        };
      });
    },
    [
      activeBusiness,
      activeStockSettings.autoDeductOnSale,
      activeStockSettings.autoRestoreOnSaleCancel,
      operatorName,
      data.products,
      data.sales,
      defaultWarehouse?.id,
    ],
  );

  const deleteSale = useCallback(
    (id: string) => {
      if (!activeBusiness) return;

      const existing = data.sales.find(
        (s) => s.id === id && s.businessId === activeBusiness.id,
      );
      if (!existing) return;

      const defWhId = defaultWarehouse?.id || "";
      const targetWhId = existing.warehouseId || defWhId;
      const shouldRestore =
        activeStockSettings.autoRestoreOnSaleCancel &&
        Boolean(existing.stockDeducted) &&
        Boolean(existing.productId) &&
        Number(existing.quantity || 0) > 0;

      const nowIso = new Date().toISOString();

      setData((current) => {
        let nextProducts = current.products;
        let nextMovements = current.stockMovements;

        if (shouldRestore && existing.productId) {
          const qty = Number(existing.quantity || 0);
          const prod = current.products.find(
            (p) =>
              p.id === existing.productId && p.businessId === activeBusiness.id,
          );
          if (prod) {
            const prevStock = prod.stock;
            nextProducts = current.products.map((item) => {
              if (
                item.id !== existing.productId ||
                item.businessId !== activeBusiness.id
              ) {
                return item;
              }
              const map = ensureWarehouseStocks(item, defWhId);
              if (targetWhId) {
                map[targetWhId] = (map[targetWhId] || 0) + qty;
              }
              return {
                ...item,
                warehouseStocks: map,
                stock: sumWarehouseStocks(map),
              };
            });

            nextMovements = [
              ...current.stockMovements,
              {
                id: createId(),
                businessId: activeBusiness.id,
                productId: prod.id,
                productName: prod.name,
                type: "in",
                quantity: qty,
                note: `Silinen satış stok iadesi (${existing.description})`,
                warehouseId: targetWhId || null,
                status: "active",
                performedBy: operatorName,
                source: "sale_cancel",
                referenceId: existing.id,
                previousStock: prevStock,
                newStock: prevStock + qty,
                createdAt: nowIso,
              },
            ];
          }
        }

        return {
          ...current,
          products: nextProducts,
          stockMovements: nextMovements,
          sales: current.sales.filter(
            (s) => !(s.id === id && s.businessId === activeBusiness.id),
          ),
        };
      });
    },
    [
      activeBusiness,
      activeStockSettings.autoRestoreOnSaleCancel,
      operatorName,
      data.sales,
      defaultWarehouse?.id,
    ],
  );

  const restoreBusinessBackup = useCallback(
    (payload: BusinessBackupPayload): number => {
      if (!activeBusiness) {
        throw new Error("Önce bir işletme seçmelisiniz.");
      }

      const bizId = activeBusiness.id;
      const nowIso = new Date().toISOString();
      let restoredCount = 0;

      const customerIdMap = new Map<string, string>();
      const supplierIdMap = new Map<string, string>();
      const warehouseIdMap = new Map<string, string>();
      const productIdMap = new Map<string, string>();

      const newCustomers: Customer[] = [];
      if (Array.isArray(payload.customers)) {
        for (const c of payload.customers) {
          if (!c?.name) continue;
          const nextId = createId();
          if (c.id) customerIdMap.set(c.id, nextId);
          newCustomers.push({
            id: nextId,
            businessId: bizId,
            name: String(c.name).trim(),
            email: String(c.email || "").trim(),
            phone: String(c.phone || "").trim(),
            company: String(c.company || "").trim(),
            notes: String(c.notes || "").trim(),
            createdAt: c.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const newSuppliers: Supplier[] = [];
      if (Array.isArray(payload.suppliers)) {
        for (const s of payload.suppliers) {
          if (!s?.name) continue;
          const nextId = createId();
          if (s.id) supplierIdMap.set(s.id, nextId);
          newSuppliers.push({
            id: nextId,
            businessId: bizId,
            name: String(s.name).trim(),
            contactName: String(s.contactName || "").trim(),
            phone: String(s.phone || "").trim(),
            email: String(s.email || "").trim(),
            address: String(s.address || "").trim(),
            taxNumber: String(s.taxNumber || "").trim(),
            notes: String(s.notes || "").trim(),
            createdAt: s.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const existingWarehouses = data.warehouses.filter(
        (w) => w.businessId === bizId,
      );
      const fallbackWhId = defaultWarehouse?.id || existingWarehouses[0]?.id || "";
      const newWarehouses: Warehouse[] = [];
      if (Array.isArray(payload.warehouses)) {
        for (const w of payload.warehouses) {
          if (!w?.name) continue;
          const existingMatch = existingWarehouses.find(
            (ew) =>
              ew.name.toLocaleLowerCase("tr-TR") ===
              String(w.name).trim().toLocaleLowerCase("tr-TR"),
          );
          if (existingMatch) {
            if (w.id) warehouseIdMap.set(w.id, existingMatch.id);
            continue;
          }
          const nextId = createId();
          if (w.id) warehouseIdMap.set(w.id, nextId);
          newWarehouses.push({
            id: nextId,
            businessId: bizId,
            name: String(w.name).trim(),
            code: String(w.code || `DEPO-${newWarehouses.length + 1}`).trim(),
            location: String(w.location || "").trim(),
            manager: String(w.manager || operatorName).trim(),
            isDefault: false,
            notes: String(w.notes || "").trim(),
            createdAt: w.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const existingCategories = data.categories.filter(
        (c) => c.businessId === bizId,
      );
      const newCategories: Category[] = [];
      if (Array.isArray(payload.categories)) {
        for (const cat of payload.categories) {
          const catName = String(cat?.name || "").trim();
          if (!catName) continue;
          const exists =
            existingCategories.some(
              (ec) =>
                ec.name.toLocaleLowerCase("tr-TR") ===
                catName.toLocaleLowerCase("tr-TR"),
            ) ||
            newCategories.some(
              (nc) =>
                nc.name.toLocaleLowerCase("tr-TR") ===
                catName.toLocaleLowerCase("tr-TR"),
            );
          if (!exists) {
            newCategories.push({
              id: createId(),
              businessId: bizId,
              name: catName,
              description: String(cat?.description || "").trim(),
              createdAt: cat?.createdAt || nowIso,
            });
            restoredCount += 1;
          }
        }
      }

      const newProducts: Product[] = [];
      if (Array.isArray(payload.products)) {
        for (const p of payload.products) {
          if (!p?.name) continue;
          const nextId = createId();
          if (p.id) productIdMap.set(p.id, nextId);
          const mappedSupplierId = p.supplierId
            ? supplierIdMap.get(p.supplierId) ?? null
            : null;
          const rawMap = p.warehouseStocks || {};
          const mappedWarehouseStocks: Record<string, number> = {};
          for (const [oldWhId, qty] of Object.entries(rawMap)) {
            const targetWhId = warehouseIdMap.get(oldWhId) || fallbackWhId;
            if (targetWhId) {
              mappedWarehouseStocks[targetWhId] =
                (mappedWarehouseStocks[targetWhId] || 0) +
                Math.max(0, Math.round(Number(qty) || 0));
            }
          }
          const rawStock = Math.max(0, Math.round(Number(p.stock) || 0));
          if (
            Object.keys(mappedWarehouseStocks).length === 0 &&
            fallbackWhId
          ) {
            mappedWarehouseStocks[fallbackWhId] = rawStock;
          }
          const totalStock = sumWarehouseStocks(mappedWarehouseStocks);
          const catName = String(p.category || "").trim();
          if (
            catName &&
            !existingCategories.some(
              (ec) =>
                ec.name.toLocaleLowerCase("tr-TR") ===
                catName.toLocaleLowerCase("tr-TR"),
            ) &&
            !newCategories.some(
              (nc) =>
                nc.name.toLocaleLowerCase("tr-TR") ===
                catName.toLocaleLowerCase("tr-TR"),
            )
          ) {
            newCategories.push({
              id: createId(),
              businessId: bizId,
              name: catName,
              createdAt: nowIso,
            });
          }

          newProducts.push({
            id: nextId,
            businessId: bizId,
            name: String(p.name).trim(),
            sku: String(p.sku || "").trim(),
            barcode: String(p.barcode || "").trim(),
            category: catName,
            stock: totalStock,
            purchasePrice: Math.max(0, Number(p.purchasePrice) || 0),
            salePrice: Math.max(0, Number(p.salePrice) || 0),
            minimumStock: Math.max(0, Math.round(Number(p.minimumStock) || 0)),
            reorderTarget:
              p.reorderTarget !== undefined
                ? Math.max(0, Math.round(Number(p.reorderTarget) || 0))
                : undefined,
            unit: String(p.unit || "Adet").trim() || "Adet",
            description: String(p.description || "").trim(),
            supplierId: mappedSupplierId,
            trackLotSerial: Boolean(p.trackLotSerial),
            warehouseStocks: mappedWarehouseStocks,
            createdAt: p.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const newMovements: StockMovement[] = [];
      if (Array.isArray(payload.stockMovements)) {
        for (const m of payload.stockMovements) {
          if (!m?.productName) continue;
          const mappedProductId = m.productId
            ? productIdMap.get(m.productId) || m.productId
            : "";
          if (!mappedProductId) continue;
          newMovements.push({
            id: createId(),
            businessId: bizId,
            productId: mappedProductId,
            productName: String(m.productName),
            type:
              m.type === "out" || m.type === "transfer" ? m.type : "in",
            quantity: Math.max(1, Math.round(Number(m.quantity) || 1)),
            note: String(m.note || ""),
            warehouseId: m.warehouseId
              ? warehouseIdMap.get(m.warehouseId) || fallbackWhId || null
              : fallbackWhId || null,
            toWarehouseId: m.toWarehouseId
              ? warehouseIdMap.get(m.toWarehouseId) || null
              : null,
            lotNumber: m.lotNumber,
            serialNumber: m.serialNumber,
            expiryDate: m.expiryDate,
            supplierId: m.supplierId
              ? supplierIdMap.get(m.supplierId) ?? null
              : null,
            status: m.status === "cancelled" ? "cancelled" : "active",
            performedBy: String(m.performedBy || operatorName),
            source: m.source || "manual",
            referenceId: m.referenceId ?? null,
            previousStock: m.previousStock,
            newStock: m.newStock,
            createdAt: m.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const newLots: StockLot[] = [];
      if (Array.isArray(payload.stockLots)) {
        for (const l of payload.stockLots) {
          if (!l?.productId) continue;
          const mappedProductId = productIdMap.get(l.productId) || l.productId;
          newLots.push({
            id: createId(),
            businessId: bizId,
            productId: mappedProductId,
            warehouseId:
              (l.warehouseId && warehouseIdMap.get(l.warehouseId)) ||
              fallbackWhId,
            lotNumber: String(l.lotNumber || ""),
            serialNumber: String(l.serialNumber || ""),
            quantity: Math.max(0, Math.round(Number(l.quantity) || 0)),
            expiryDate: String(l.expiryDate || ""),
            supplierId: l.supplierId
              ? supplierIdMap.get(l.supplierId) ?? null
              : null,
            notes: String(l.notes || ""),
            createdAt: l.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const newCounts: StockCountSession[] = [];
      if (Array.isArray(payload.stockCounts)) {
        for (const sc of payload.stockCounts) {
          if (!sc?.title || !Array.isArray(sc.items)) continue;
          newCounts.push({
            id: createId(),
            businessId: bizId,
            title: String(sc.title),
            warehouseId:
              sc.warehouseId === "all"
                ? "all"
                : (sc.warehouseId && warehouseIdMap.get(sc.warehouseId)) ||
                  fallbackWhId ||
                  "all",
            status: sc.status === "completed" ? "completed" : "draft",
            countedAt: sc.countedAt || nowIso.slice(0, 10),
            performedBy: String(sc.performedBy || operatorName),
            notes: String(sc.notes || ""),
            items: sc.items.map((item) => ({
              ...item,
              productId: productIdMap.get(item.productId) || item.productId,
            })),
            createdAt: sc.createdAt || nowIso,
            completedAt: sc.completedAt,
          });
          restoredCount += 1;
        }
      }

      const newSales: Sale[] = [];
      if (Array.isArray(payload.sales)) {
        for (const s of payload.sales) {
          if (typeof s?.amount !== "number" && !Number.isFinite(Number(s?.amount))) {
            continue;
          }
          const restoredStatus =
            s.status === "pending" || s.status === "cancelled"
              ? s.status
              : "completed";
          newSales.push({
            id: createId(),
            businessId: bizId,
            customerId: s.customerId
              ? customerIdMap.get(s.customerId) ?? null
              : null,
            productId: s.productId
              ? productIdMap.get(s.productId) ?? null
              : null,
            quantity: s.quantity,
            unitPrice: s.unitPrice,
            warehouseId: s.warehouseId
              ? warehouseIdMap.get(s.warehouseId) || fallbackWhId || null
              : null,
            stockDeducted: Boolean(s.stockDeducted),
            description: String(s.description || "Yedekten aktarılan satış"),
            amount: Math.max(0, Number(s.amount) || 0),
            date: s.date || nowIso.slice(0, 10),
            status: restoredStatus,
            createdAt: s.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      const newExpenses: Expense[] = [];
      if (Array.isArray(payload.expenses)) {
        for (const e of payload.expenses) {
          if (typeof e?.amount !== "number" && !Number.isFinite(Number(e?.amount))) {
            continue;
          }
          newExpenses.push({
            id: createId(),
            businessId: bizId,
            description: String(e.description || "Yedekten aktarılan gider"),
            category: String(e.category || "Genel"),
            amount: Math.max(0, Number(e.amount) || 0),
            date: e.date || nowIso.slice(0, 10),
            createdAt: e.createdAt || nowIso,
          });
          restoredCount += 1;
        }
      }

      setData((current) => ({
        ...current,
        customers: [...current.customers, ...newCustomers],
        categories: [...current.categories, ...newCategories],
        suppliers: [...current.suppliers, ...newSuppliers],
        warehouses: [...current.warehouses, ...newWarehouses],
        products: [...current.products, ...newProducts],
        stockMovements: [...current.stockMovements, ...newMovements],
        stockLots: [...current.stockLots, ...newLots],
        stockCounts: [...current.stockCounts, ...newCounts],
        sales: [...current.sales, ...newSales],
        expenses: [...current.expenses, ...newExpenses],
      }));

      return restoredCount;
    },
    [
      activeBusiness,
      data.categories,
      data.warehouses,
      defaultWarehouse?.id,
      operatorName,
    ],
  );

  const resetActiveBusiness = useCallback((): number => {
    if (!activeBusiness) return 0;
    const bizId = activeBusiness.id;

    const totalRemoved =
      data.customers.filter((r) => r.businessId === bizId).length +
      data.categories.filter((r) => r.businessId === bizId).length +
      data.suppliers.filter((r) => r.businessId === bizId).length +
      data.products.filter((r) => r.businessId === bizId).length +
      data.stockMovements.filter((r) => r.businessId === bizId).length +
      data.stockLots.filter((r) => r.businessId === bizId).length +
      data.stockCounts.filter((r) => r.businessId === bizId).length +
      data.sales.filter((r) => r.businessId === bizId).length +
      data.expenses.filter((r) => r.businessId === bizId).length;

    const freshWh = createDefaultWarehouse(bizId);

    setData((current) => ({
      ...current,
      customers: current.customers.filter((r) => r.businessId !== bizId),
      categories: current.categories.filter((r) => r.businessId !== bizId),
      suppliers: current.suppliers.filter((r) => r.businessId !== bizId),
      warehouses: [
        ...current.warehouses.filter((r) => r.businessId !== bizId),
        freshWh,
      ],
      products: current.products.filter((r) => r.businessId !== bizId),
      stockMovements: current.stockMovements.filter(
        (r) => r.businessId !== bizId,
      ),
      stockLots: current.stockLots.filter((r) => r.businessId !== bizId),
      stockCounts: current.stockCounts.filter((r) => r.businessId !== bizId),
      sales: current.sales.filter((r) => r.businessId !== bizId),
      expenses: current.expenses.filter((r) => r.businessId !== bizId),
    }));

    return totalRemoved;
  }, [
    activeBusiness,
    data.categories,
    data.customers,
    data.expenses,
    data.products,
    data.sales,
    data.stockCounts,
    data.stockLots,
    data.stockMovements,
    data.suppliers,
  ]);

  const customers = useMemo(
    () =>
      data.customers.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.customers, data.activeBusinessId],
  );

  const categories = useMemo(
    () =>
      data.categories.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.categories, data.activeBusinessId],
  );

  const suppliers = useMemo(
    () =>
      data.suppliers.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.suppliers, data.activeBusinessId],
  );

  const warehouses = useMemo(
    () =>
      data.warehouses.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.warehouses, data.activeBusinessId],
  );

  const products = useMemo(
    () =>
      data.products.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.products, data.activeBusinessId],
  );

  const stockMovements = useMemo(
    () =>
      data.stockMovements
        .filter((record) => record.businessId === data.activeBusinessId)
        .slice()
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [data.stockMovements, data.activeBusinessId],
  );

  const stockLots = useMemo(
    () =>
      data.stockLots.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.stockLots, data.activeBusinessId],
  );

  const stockCounts = useMemo(
    () =>
      data.stockCounts
        .filter((record) => record.businessId === data.activeBusinessId)
        .slice()
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [data.stockCounts, data.activeBusinessId],
  );

  const sales = useMemo(
    () =>
      data.sales.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.sales, data.activeBusinessId],
  );

  const expenses = useMemo(
    () =>
      data.expenses.filter(
        (record) => record.businessId === data.activeBusinessId,
      ),
    [data.expenses, data.activeBusinessId],
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      ...data,
      activeBusiness,
      activeStockSettings,
      defaultWarehouse,
      customers,
      categories,
      suppliers,
      warehouses,
      products,
      stockMovements,
      stockLots,
      stockCounts,
      sales,
      expenses,
      setLanguage,
      setActiveBusiness,
      addBusiness,
      updateBusiness,
      addCustomer: (record) => addRecord<Customer>("customers", record),
      updateCustomer: (id, changes) =>
        updateRecord<Customer>("customers", id, changes),
      deleteCustomer: (id) => deleteRecord("customers", id),
      addCategory,
      updateCategory,
      deleteCategory,
      addSupplier: (record) => addRecord<Supplier>("suppliers", record),
      updateSupplier: (id, changes) =>
        updateRecord<Supplier>("suppliers", id, changes),
      deleteSupplier: (id) => deleteRecord("suppliers", id),
      addWarehouse,
      updateWarehouse,
      deleteWarehouse,
      addProduct,
      updateProduct,
      deleteProduct,
      addStockMovement,
      updateStockMovement,
      cancelStockMovement,
      transferStock,
      addStockLot,
      updateStockLot,
      deleteStockLot,
      createStockCount,
      updateStockCount,
      completeStockCount,
      deleteStockCount,
      updateStockSettings,
      addSale,
      updateSale,
      deleteSale,
      addExpense: (record) => addRecord<Expense>("expenses", record),
      updateExpense: (id, changes) =>
        updateRecord<Expense>("expenses", id, changes),
      deleteExpense: (id) => deleteRecord("expenses", id),
      restoreBusinessBackup,
      resetActiveBusiness,
    }),
    [
      data,
      activeBusiness,
      activeStockSettings,
      defaultWarehouse,
      customers,
      categories,
      suppliers,
      warehouses,
      products,
      stockMovements,
      stockLots,
      stockCounts,
      sales,
      expenses,
      setLanguage,
      setActiveBusiness,
      addBusiness,
      updateBusiness,
      addRecord,
      updateRecord,
      deleteRecord,
      addCategory,
      updateCategory,
      deleteCategory,
      addWarehouse,
      updateWarehouse,
      deleteWarehouse,
      addProduct,
      updateProduct,
      deleteProduct,
      addStockMovement,
      updateStockMovement,
      cancelStockMovement,
      transferStock,
      addStockLot,
      updateStockLot,
      deleteStockLot,
      createStockCount,
      updateStockCount,
      completeStockCount,
      deleteStockCount,
      updateStockSettings,
      addSale,
      updateSale,
      deleteSale,
      restoreBusinessBackup,
      resetActiveBusiness,
    ],
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() {
  const context = useContext(AppDataContext);

  if (!context) {
    throw new Error("useAppData, AppDataProvider içinde kullanılmalıdır.");
  }

  return context;
}