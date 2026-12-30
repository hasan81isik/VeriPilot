import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Bot,
  Boxes,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  FolderKanban,
  History,
  Layers,
  Minus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  useAppData,
  type Product,
  type StockMovement,
} from "./context/AppDataContext";
import InventoryAlertsTab from "./inventory/InventoryAlertsTab";
import InventoryAnalyticsTab from "./inventory/InventoryAnalyticsTab";
import InventoryAutomationTab from "./inventory/InventoryAutomationTab";
import InventoryCountsTab from "./inventory/InventoryCountsTab";
import InventoryOperationsTab from "./inventory/InventoryOperationsTab";
import ProductDetailModal from "./inventory/ProductDetailModal";
import {
  downloadCSV,
  downloadExcel,
  formatDateTime,
  formatMoney,
  getExpiryStatus,
  getStockHealthStatus,
  movementSourceLabel,
  movementTypeLabel,
  stockHealthLabel,
} from "./inventory/inventoryUtils";

type InventoryTab =
  | "products"
  | "movements"
  | "alerts"
  | "analytics"
  | "operations"
  | "counts"
  | "automation";

type OperationsSection = "warehouses" | "suppliers" | "categories" | "lots";

type RegionalSettingsState = {
  dateFormat: "DD.MM.YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  numberFormat: "tr-TR" | "en-US";
};

const REGIONAL_STORAGE_KEY = "veripilot_settings_regional_v1";

function readNumberLocale(): RegionalSettingsState["numberFormat"] {
  try {
    const raw = localStorage.getItem(REGIONAL_STORAGE_KEY);
    if (!raw) return "tr-TR";
    const parsed = JSON.parse(raw) as RegionalSettingsState;
    return parsed.numberFormat === "en-US" ? "en-US" : "tr-TR";
  } catch {
    return "tr-TR";
  }
}

const EMPTY_PRODUCT_FORM = {
  name: "",
  sku: "",
  barcode: "",
  category: "",
  supplierId: "",
  warehouseId: "",
  stock: "0",
  purchasePrice: "0",
  salePrice: "0",
  minimumStock: "5",
  reorderTarget: "",
  unit: "Adet",
  description: "",
  trackLotSerial: false,
};

export default function InventoryModule({
  searchTerm,
}: {
  searchTerm: string;
}) {
  const {
    products,
    categories,
    suppliers,
    warehouses,
    stockLots,
    defaultWarehouse,
    activeStockSettings,
    addProduct,
    updateProduct,
    deleteProduct,
    activeBusiness,
    addStockMovement,
    updateStockMovement,
    cancelStockMovement,
    stockMovements,
  } = useAppData();

  const currency = activeBusiness?.currency || "TRY";
  const numberLocale = useMemo(() => readNumberLocale(), []);
  const fmtMoney = (amount: number) => {
    const base = formatMoney(amount, currency);
    if (numberLocale === "en-US") {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(amount);
    }
    return base;
  };

  const [activeTab, setActiveTab] = useState<InventoryTab>("products");
  const [opsInitialSection, setOpsInitialSection] =
    useState<OperationsSection>("warehouses");
  const [transferPresetProductId, setTransferPresetProductId] = useState("");

  // Product form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
  const [error, setError] = useState("");

  // Product detail modal
  const [detailProductId, setDetailProductId] = useState<string | null>(null);

  // Stock movement add form state
  const [movementOpen, setMovementOpen] = useState(false);
  const [movementProductId, setMovementProductId] = useState("");
  const [movementType, setMovementType] = useState<"in" | "out">("in");
  const [movementWarehouseId, setMovementWarehouseId] = useState(
    defaultWarehouse?.id || "",
  );
  const [movementQuantity, setMovementQuantity] = useState("1");
  const [movementNote, setMovementNote] = useState("");
  const [movementLotNumber, setMovementLotNumber] = useState("");
  const [movementSerialNumber, setMovementSerialNumber] = useState("");
  const [movementExpiryDate, setMovementExpiryDate] = useState("");
  const [movementLotId, setMovementLotId] = useState("");
  const [movementOperator, setMovementOperator] = useState(
    activeStockSettings.operatorName,
  );
  const [movementError, setMovementError] = useState("");

  // Movement edit modal/panel state
  const [editingMovement, setEditingMovement] = useState<StockMovement | null>(
    null,
  );
  const [editMoveQty, setEditMoveQty] = useState("");
  const [editMoveNote, setEditMoveNote] = useState("");
  const [editMoveWarehouseId, setEditMoveWarehouseId] = useState("");
  const [editMoveOperator, setEditMoveOperator] = useState("");
  const [editMoveError, setEditMoveError] = useState("");

  // Product filters
  const [localSearch, setLocalSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");

  // Movement filters
  const [historyProductId, setHistoryProductId] = useState("all");
  const [historyType, setHistoryType] = useState("all");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyWarehouseId, setHistoryWarehouseId] = useState("all");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [movementActionError, setMovementActionError] = useState("");

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers],
  );

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const combinedSearch = [searchTerm, localSearch]
    .filter(Boolean)
    .join(" ")
    .trim()
    .toLocaleLowerCase("tr-TR");

  const categoryNames = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...categories.map((c) => c.name.trim()),
            ...products.map((p) => p.category.trim()),
          ].filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b, "tr-TR")),
    [categories, products],
  );

  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        const supplier = product.supplierId
          ? supplierMap.get(product.supplierId)
          : undefined;
        const matchesSearch =
          !combinedSearch ||
          [
            product.name,
            product.sku,
            product.barcode || "",
            product.category,
            supplier?.name || "",
          ]
            .join(" ")
            .toLocaleLowerCase("tr-TR")
            .includes(combinedSearch);

        if (!matchesSearch) return false;

        if (
          categoryFilter !== "all" &&
          product.category.trim() !== categoryFilter
        ) {
          return false;
        }

        if (
          supplierFilter !== "all" &&
          product.supplierId !== supplierFilter
        ) {
          return false;
        }

        if (
          warehouseFilter !== "all" &&
          (product.warehouseStocks?.[warehouseFilter] || 0) <= 0
        ) {
          return false;
        }

        const health = getStockHealthStatus(product);
        if (stockFilter === "all") return true;
        if (stockFilter === "low") {
          return (
            health === "below_min" ||
            health === "at_min" ||
            health === "empty"
          );
        }
        if (stockFilter === "below_min") {
          return health === "below_min" || health === "empty";
        }
        if (stockFilter === "empty") return health === "empty";
        if (stockFilter === "normal") return health === "normal";

        return true;
      }),
    [
      products,
      supplierMap,
      combinedSearch,
      categoryFilter,
      supplierFilter,
      warehouseFilter,
      stockFilter,
    ],
  );

  const {
    outOfStockCount,
    lowStockCount,
    totalStock,
    totalStockCost,
    totalStockSaleValue,
    totalProfitPotential,
  } = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let units = 0;
    let cost = 0;
    let sale = 0;

    for (const p of products) {
      if (p.stock <= 0) outCount += 1;
      else if (p.stock <= p.minimumStock) lowCount += 1;

      units += p.stock;
      cost += p.stock * p.purchasePrice;
      sale += p.stock * p.salePrice;
    }

    return {
      outOfStockCount: outCount,
      lowStockCount: lowCount,
      totalStock: units,
      totalStockCost: cost,
      totalStockSaleValue: sale,
      totalProfitPotential: sale - cost,
    };
  }, [products]);

  const expiringLotsCount = useMemo(() => {
    let count = 0;
    for (const lot of stockLots) {
      if (lot.quantity <= 0 || !lot.expiryDate) continue;
      const exp = getExpiryStatus(
        lot.expiryDate,
        activeStockSettings.expiryWarningDays,
      );
      if (exp.status === "expired" || exp.status === "expiring") {
        count += 1;
      }
    }
    return count;
  }, [stockLots, activeStockSettings.expiryWarningDays]);

  const totalAlertsCount = outOfStockCount + lowStockCount + expiringLotsCount;

  const { totalIncoming, totalOutgoing } = useMemo(() => {
    let incoming = 0;
    let outgoing = 0;

    for (const m of stockMovements) {
      if (m.status === "cancelled") continue;
      if (m.type === "in") incoming += m.quantity;
      else if (m.type === "out") outgoing += m.quantity;
    }

    return { totalIncoming: incoming, totalOutgoing: outgoing };
  }, [stockMovements]);

  const filteredMovements = useMemo(
    () =>
      stockMovements.filter((movement) => {
        if (
          historyProductId !== "all" &&
          movement.productId !== historyProductId
        ) {
          return false;
        }
        if (historyType !== "all" && movement.type !== historyType) {
          return false;
        }
        if (historyStatus !== "all" && movement.status !== historyStatus) {
          return false;
        }
        if (
          historyWarehouseId !== "all" &&
          movement.warehouseId !== historyWarehouseId &&
          movement.toWarehouseId !== historyWarehouseId
        ) {
          return false;
        }
        const moveDate = movement.createdAt.slice(0, 10);
        if (historyStartDate && moveDate < historyStartDate) return false;
        if (historyEndDate && moveDate > historyEndDate) return false;
        if (combinedSearch) {
          const hay = [
            movement.productName,
            movement.note,
            movement.performedBy,
            movement.lotNumber || "",
            movement.serialNumber || "",
          ]
            .join(" ")
            .toLocaleLowerCase("tr-TR");
          if (!hay.includes(combinedSearch)) return false;
        }
        return true;
      }),
    [
      stockMovements,
      historyProductId,
      historyType,
      historyStatus,
      historyWarehouseId,
      historyStartDate,
      historyEndDate,
      combinedSearch,
    ],
  );

  const openNewForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_PRODUCT_FORM,
      warehouseId: defaultWarehouse?.id || warehouses[0]?.id || "",
    });
    setError("");
    setFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    setEditingId(product.id);
    setForm({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode || "",
      category: product.category,
      supplierId: product.supplierId || "",
      warehouseId: defaultWarehouse?.id || warehouses[0]?.id || "",
      stock: String(product.stock),
      purchasePrice: String(product.purchasePrice),
      salePrice: String(product.salePrice),
      minimumStock: String(product.minimumStock),
      reorderTarget:
        product.reorderTarget !== undefined
          ? String(product.reorderTarget)
          : "",
      unit: product.unit || "Adet",
      description: product.description || "",
      trackLotSerial: Boolean(product.trackLotSerial),
    });
    setError("");
    setFormOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.name.trim()) {
      setError("Ürün adı zorunludur.");
      return;
    }

    const numbers = {
      stock: Number(form.stock),
      purchasePrice: Number(form.purchasePrice),
      salePrice: Number(form.salePrice),
      minimumStock: Number(form.minimumStock),
    };

    if (
      Object.values(numbers).some(
        (value) => !Number.isFinite(value) || value < 0,
      )
    ) {
      setError(
        "Stok ve fiyat alanlarına sıfır veya daha büyük geçerli sayılar gir.",
      );
      return;
    }

    if (
      !Number.isInteger(numbers.stock) ||
      !Number.isInteger(numbers.minimumStock)
    ) {
      setError("Stok miktarları tam sayı olmalıdır.");
      return;
    }

    const reorderTargetNum = form.reorderTarget.trim()
      ? Number(form.reorderTarget)
      : undefined;
    if (
      reorderTargetNum !== undefined &&
      (!Number.isFinite(reorderTargetNum) || reorderTargetNum < 0)
    ) {
      setError("Hedef stok miktarı geçerli bir sayı olmalıdır.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      barcode: form.barcode.trim(),
      category: form.category.trim(),
      supplierId: form.supplierId || null,
      unit: form.unit.trim() || "Adet",
      description: form.description.trim(),
      trackLotSerial: form.trackLotSerial,
      reorderTarget: reorderTargetNum,
      ...numbers,
    };

    try {
      if (editingId) {
        updateProduct(editingId, payload);
      } else {
        addProduct(payload, form.warehouseId || defaultWarehouse?.id);
      }

      setForm(EMPTY_PRODUCT_FORM);
      setFormOpen(false);
      setEditingId(null);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ürün kaydedilemedi.");
    }
  };

  const handleDelete = (product: Product) => {
    if (
      window.confirm(`${product.name} adlı ürünü silmek istediğine emin misin?`)
    ) {
      deleteProduct(product.id);
      if (detailProductId === product.id) {
        setDetailProductId(null);
      }
    }
  };

  const openMovementForm = (product: Product, type: "in" | "out") => {
    setMovementProductId(product.id);
    setMovementType(type);
    setMovementWarehouseId(defaultWarehouse?.id || warehouses[0]?.id || "");
    setMovementQuantity("1");
    setMovementNote("");
    setMovementLotNumber("");
    setMovementSerialNumber("");
    setMovementExpiryDate("");
    setMovementLotId("");
    setMovementOperator(activeStockSettings.operatorName || "Hesap sahibi");
    setMovementError("");
    setMovementOpen(true);
  };

  const handleMovementSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const quantity = Number(movementQuantity);
    if (
      !Number.isInteger(quantity) ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setMovementError("Miktar sıfırdan büyük bir tam sayı olmalıdır.");
      return;
    }

    try {
      addStockMovement(
        movementProductId,
        movementType,
        quantity,
        movementNote,
        {
          warehouseId: movementWarehouseId || undefined,
          lotId: movementLotId || undefined,
          lotNumber: movementLotNumber,
          serialNumber: movementSerialNumber,
          expiryDate: movementExpiryDate,
          performedBy: movementOperator,
          source: "manual",
        },
      );

      setMovementOpen(false);
      setMovementError("");
      setMovementNote("");
      setMovementQuantity("1");
    } catch (err) {
      setMovementError(
        err instanceof Error ? err.message : "Stok hareketi kaydedilemedi.",
      );
    }
  };

  const openEditMovement = (movement: StockMovement) => {
    setEditingMovement(movement);
    setEditMoveQty(String(movement.quantity));
    setEditMoveNote(movement.note);
    setEditMoveWarehouseId(movement.warehouseId || defaultWarehouse?.id || "");
    setEditMoveOperator(
      movement.performedBy || activeStockSettings.operatorName || "Hesap sahibi",
    );
    setEditMoveError("");
  };

  const handleEditMovementSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingMovement) return;
    setEditMoveError("");
    const qty = Number(editMoveQty);
    if (!Number.isInteger(qty) || qty <= 0) {
      setEditMoveError("Miktar sıfırdan büyük bir tam sayı olmalıdır.");
      return;
    }

    try {
      updateStockMovement(editingMovement.id, {
        quantity: qty,
        note: editMoveNote,
        warehouseId: editMoveWarehouseId || undefined,
        performedBy: editMoveOperator,
      });
      setEditingMovement(null);
    } catch (err) {
      setEditMoveError(
        err instanceof Error ? err.message : "Hareket güncellenemedi.",
      );
    }
  };

  const handleCancelMovement = (movement: StockMovement) => {
    setMovementActionError("");
    const reason = window.prompt(
      `"${movement.productName}" hareketini iptal etmek ve stok etkisini geri almak istiyor musunuz?\nİptal nedeni (opsiyonel):`,
      "Hatalı işlem iptali",
    );
    if (reason === null) return;
    try {
      cancelStockMovement(movement.id, reason);
    } catch (err) {
      setMovementActionError(
        err instanceof Error ? err.message : "Hareket iptal edilemedi.",
      );
    }
  };

  const selectedMovementProduct = movementProductId
    ? productMap.get(movementProductId)
    : undefined;

  const selectedMovementWarehouseStock =
    selectedMovementProduct && movementWarehouseId
      ? selectedMovementProduct.warehouseStocks?.[movementWarehouseId] || 0
      : selectedMovementProduct?.stock || 0;

  const movementQtyNum = Number(movementQuantity) || 0;
  const exceedsOutStock =
    movementType === "out" &&
    Boolean(selectedMovementProduct) &&
    movementQtyNum > selectedMovementWarehouseStock;

  const availableLotsForOut = useMemo(
    () =>
      stockLots.filter(
        (l) =>
          l.productId === movementProductId &&
          (!movementWarehouseId || l.warehouseId === movementWarehouseId) &&
          l.quantity > 0,
      ),
    [stockLots, movementProductId, movementWarehouseId],
  );

  const detailProduct = detailProductId
    ? productMap.get(detailProductId) || null
    : null;

  const exportProducts = (format: "csv" | "xlsx") => {
    const headers = [
      "Ürün adı",
      "SKU",
      "Barkod",
      "Kategori",
      "Tedarikçi",
      "Birim",
      "Mevcut stok",
      "Minimum stok",
      "Alış fiyatı",
      "Satış fiyatı",
      "Birim Kâr",
      "Toplam stok maliyeti",
      "Toplam satış değeri",
      "Kâr potansiyeli",
      "Stok durumu",
    ];
    const rows = filteredProducts.map((product) => {
      const sup = product.supplierId
        ? supplierMap.get(product.supplierId)
        : undefined;
      const health = getStockHealthStatus(product);
      const unitProfit = product.salePrice - product.purchasePrice;
      return [
        product.name,
        product.sku,
        product.barcode || "",
        product.category || "Kategorisiz",
        sup?.name || "",
        product.unit || "Adet",
        product.stock,
        product.minimumStock,
        product.purchasePrice,
        product.salePrice,
        unitProfit,
        product.stock * product.purchasePrice,
        product.stock * product.salePrice,
        product.stock * unitProfit,
        stockHealthLabel[health],
      ];
    });

    if (format === "csv") {
      downloadCSV("veripilot-stok-listesi.csv", headers, rows);
    } else {
      downloadExcel("veripilot-stok-listesi.xlsx", [
        { name: "Ürün Listesi", headers, rows },
      ]);
    }
  };

  const exportMovements = (format: "csv" | "xlsx") => {
    const headers = [
      "Tarih & Saat",
      "Ürün",
      "İşlem Türü",
      "Kaynak",
      "Miktar",
      "Depo",
      "Lot / Seri",
      "İşlem Yapan",
      "Durum",
      "Açıklama",
    ];
    const rows = filteredMovements.map((m) => {
      const wh = m.warehouseId ? warehouseMap.get(m.warehouseId) : undefined;
      const toWh = m.toWarehouseId
        ? warehouseMap.get(m.toWarehouseId)
        : undefined;
      const whLabel =
        m.type === "transfer"
          ? `${wh?.name || "?"} -> ${toWh?.name || "?"}`
          : wh?.name || "—";
      return [
        formatDateTime(m.createdAt),
        m.productName,
        movementTypeLabel[m.type],
        movementSourceLabel[m.source || "manual"],
        m.quantity,
        whLabel,
        [m.lotNumber, m.serialNumber].filter(Boolean).join(" / ") || "—",
        m.performedBy || "Hesap sahibi",
        m.status === "cancelled" ? "İptal Edildi" : "Aktif",
        m.note,
      ];
    });

    if (format === "csv") {
      downloadCSV("veripilot-stok-hareketleri.csv", headers, rows);
    } else {
      downloadExcel("veripilot-stok-hareketleri.xlsx", [
        { name: "Stok Hareketleri", headers, rows },
      ]);
    }
  };

  return (
    <section className="vp-data-module">
      <div className="vp-module-header">
        <div>
          <div className="vp-eyebrow">ENVANTER, DEPO VE OTOMASYON MERKEZİ</div>
          <h2>Stok Yönetimi</h2>
          <p>
            Ürünlerini, barkodlarını, depolarını, parti/SKT takibini ve stok
            otomasyonunu tek merkezden yönet.
          </p>
        </div>

        <div className="vp-row-actions">
          <button
            type="button"
            className="vp-secondary-button"
            onClick={() => {
              setOpsInitialSection("categories");
              setActiveTab("operations");
            }}
          >
            <FolderKanban size={16} /> Kategoriler
          </button>
          <button
            type="button"
            className="vp-primary-button"
            onClick={() => {
              setActiveTab("products");
              openNewForm();
            }}
          >
            <Plus size={17} /> Ürün ekle
          </button>
        </div>
      </div>

      <div className="vp-inv-tabs" role="tablist">
        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "products" ? "active" : ""}`}
          onClick={() => setActiveTab("products")}
        >
          <Boxes size={16} />
          <span>Ürünler & Stok</span>
          <small>{products.length}</small>
        </button>

        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "movements" ? "active" : ""}`}
          onClick={() => setActiveTab("movements")}
        >
          <History size={16} />
          <span>Stok Hareketleri</span>
          <small>{stockMovements.length}</small>
        </button>

        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "alerts" ? "active" : ""}`}
          onClick={() => setActiveTab("alerts")}
        >
          <BellRing size={16} />
          <span>Uyarılar & Sipariş</span>
          {totalAlertsCount > 0 && (
            <small className="danger">{totalAlertsCount}</small>
          )}
        </button>

        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "analytics" ? "active" : ""}`}
          onClick={() => setActiveTab("analytics")}
        >
          <BarChart3 size={16} />
          <span>Raporlar & Analiz</span>
        </button>

        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "operations" ? "active" : ""}`}
          onClick={() => setActiveTab("operations")}
        >
          <Layers size={16} />
          <span>Depo, Tedarikçi & Lot</span>
        </button>

        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "counts" ? "active" : ""}`}
          onClick={() => setActiveTab("counts")}
        >
          <ClipboardCheck size={16} />
          <span>Sayım & Fark Raporu</span>
        </button>

        <button
          type="button"
          className={`vp-inv-tab ${activeTab === "automation" ? "active" : ""}`}
          onClick={() => setActiveTab("automation")}
        >
          <Bot size={16} />
          <span>Otomasyon & Kullanıcı</span>
        </button>
      </div>

      {activeTab === "products" && (
        <>
          <div className="vp-report-stats">
            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Toplam Ürün Çeşidi</span>
                <div className="vp-report-stat-icon result">
                  <Package size={19} />
                </div>
              </div>
              <strong>{products.length}</strong>
              <small>{totalStock} toplam adet stok</small>
            </article>

            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Kritik & Biten Stok</span>
                <div className="vp-report-stat-icon pending">
                  <AlertTriangle size={19} />
                </div>
              </div>
              <strong>
                {outOfStockCount} bitti · {lowStockCount} kritik
              </strong>
              <small>{expiringLotsCount} SKT uyarısı mevcut</small>
            </article>

            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Toplam Stok Maliyeti</span>
                <div className="vp-report-stat-icon expense">
                  <Wallet size={19} />
                </div>
              </div>
              <strong>{fmtMoney(totalStockCost)}</strong>
              <small>Alış bedeli üzerinden toplam</small>
            </article>

            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Potansiyel Satış Değeri</span>
                <div className="vp-report-stat-icon income">
                  <TrendingUp size={19} />
                </div>
              </div>
              <strong>{fmtMoney(totalStockSaleValue)}</strong>
              <small>
                Kâr potansiyeli:{" "}
                <b className="vp-finance-positive">
                  {fmtMoney(totalProfitPotential)}
                </b>
              </small>
            </article>
          </div>

          {(outOfStockCount > 0 ||
            lowStockCount > 0 ||
            expiringLotsCount > 0) && (
              <div className="vp-stock-warning">
                <AlertTriangle size={19} />
                <div style={{ flex: 1 }}>
                  <strong>
                    {outOfStockCount > 0
                      ? `${outOfStockCount} ürünün stoğu tamamen tükendi! `
                      : ""}
                    {lowStockCount > 0
                      ? `${lowStockCount} ürün minimum stok seviyesinde veya altında. `
                      : ""}
                    {expiringLotsCount > 0
                      ? `${expiringLotsCount} parti/lot son kullanma tarihi uyarısı veriyor.`
                      : ""}
                  </strong>
                  <span>
                    Otomatik yeniden sipariş önerilerini görmek ve tek tıkla stok
                    girişi yapmak için Uyarılar & Sipariş sekmesine geçebilirsin.
                  </span>
                </div>
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => setActiveTab("alerts")}
                >
                  Önerileri Gör
                </button>
              </div>
            )}

          {formOpen && (
            <form className="vp-form-panel" onSubmit={handleSubmit}>
              <div className="vp-form-heading">
                <div>
                  <h3>{editingId ? "Ürünü düzenle" : "Yeni ürün"}</h3>
                  <p>
                    Ürün, barkod, tedarikçi, depo ve stok eşik bilgilerini gir.
                  </p>
                </div>

                <button
                  type="button"
                  className="vp-icon-button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Formu kapat"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="vp-form-grid">
                <label className="vp-field">
                  <span>Ürün adı *</span>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ürün adı"
                  />
                </label>

                <label className="vp-field">
                  <span>Stok kodu / SKU</span>
                  <input
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="Örn. URN-001"
                  />
                </label>

                <label className="vp-field">
                  <span>Barkod Numarası</span>
                  <input
                    value={form.barcode}
                    onChange={(e) =>
                      setForm({ ...form, barcode: e.target.value })
                    }
                    placeholder="Örn. 8690000123456"
                  />
                </label>

                <label className="vp-field">
                  <span>Kategori</span>
                  <input
                    list="vp-inventory-categories"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    placeholder="Kategori seç veya yaz"
                  />
                  <datalist id="vp-inventory-categories">
                    {categoryNames.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </label>

                <label className="vp-field">
                  <span>Tedarikçi</span>
                  <select
                    value={form.supplierId}
                    onChange={(e) =>
                      setForm({ ...form, supplierId: e.target.value })
                    }
                  >
                    <option value="">Tedarikçi seçilmedi</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>

                {!editingId && (
                  <label className="vp-field">
                    <span>Başlangıç Deposu</span>
                    <select
                      value={form.warehouseId}
                      onChange={(e) =>
                        setForm({ ...form, warehouseId: e.target.value })
                      }
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="vp-field">
                  <span>Mevcut stok</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) =>
                      setForm({ ...form, stock: e.target.value })
                    }
                  />
                </label>

                <label className="vp-field">
                  <span>Birim</span>
                  <input
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="Adet, Kg, Kutu, Litre..."
                  />
                </label>

                <label className="vp-field">
                  <span>Alış fiyatı</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.purchasePrice}
                    onChange={(e) =>
                      setForm({ ...form, purchasePrice: e.target.value })
                    }
                  />
                </label>

                <label className="vp-field">
                  <span>Satış fiyatı</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.salePrice}
                    onChange={(e) =>
                      setForm({ ...form, salePrice: e.target.value })
                    }
                  />
                </label>

                <label className="vp-field">
                  <span>Minimum stok uyarısı</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.minimumStock}
                    onChange={(e) =>
                      setForm({ ...form, minimumStock: e.target.value })
                    }
                  />
                </label>

                <label className="vp-field">
                  <span>Yeniden Sipariş Hedef Stok (Opsiyonel)</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.reorderTarget}
                    onChange={(e) =>
                      setForm({ ...form, reorderTarget: e.target.value })
                    }
                    placeholder="Boş bırakılırsa otomatik hesaplanır"
                  />
                </label>

                <label className="vp-field vp-field-full">
                  <span>Açıklama / Not</span>
                  <input
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Ürün teknik detayı veya raf bilgisi"
                  />
                </label>

                <label className="vp-inv-checkbox">
                  <input
                    type="checkbox"
                    checked={form.trackLotSerial}
                    onChange={(e) =>
                      setForm({ ...form, trackLotSerial: e.target.checked })
                    }
                  />
                  <span>
                    Bu üründe parti/lot, seri numarası ve SKT takibi yap
                  </span>
                </label>
              </div>

              {error && <p className="vp-form-error">{error}</p>}

              <div className="vp-form-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => setFormOpen(false)}
                >
                  Vazgeç
                </button>
                <button type="submit" className="vp-primary-button">
                  <Save size={17} />
                  {editingId ? "Değişiklikleri kaydet" : "Ürünü kaydet"}
                </button>
              </div>
            </form>
          )}

          {movementOpen && (
            <form className="vp-form-panel" onSubmit={handleMovementSubmit}>
              <div className="vp-form-heading">
                <div>
                  <h3>
                    {movementType === "in" ? "Stok girişi" : "Stok çıkışı"}
                  </h3>
                  <p>
                    {selectedMovementProduct?.name || "Ürün"} için depo, lot/SKT
                    ve kullanıcı bilgisiyle stok hareketi kaydet.
                  </p>
                </div>

                <button
                  type="button"
                  className="vp-icon-button"
                  onClick={() => setMovementOpen(false)}
                  aria-label="Formu kapat"
                >
                  <X size={19} />
                </button>
              </div>

              {selectedMovementProduct && (
                <div className="vp-data-stats" style={{ marginBottom: 16 }}>
                  <div className="vp-data-stat">
                    <span>Toplam mevcut stok</span>
                    <strong>{selectedMovementProduct.stock}</strong>
                  </div>
                  <div className="vp-data-stat">
                    <span>Seçili depo stoğu</span>
                    <strong>{selectedMovementWarehouseStock}</strong>
                  </div>
                  <div className="vp-data-stat">
                    <span>Minimum stok</span>
                    <strong>{selectedMovementProduct.minimumStock}</strong>
                  </div>
                </div>
              )}

              <div className="vp-form-grid">
                <label className="vp-field">
                  <span>İşlem türü</span>
                  <select
                    value={movementType}
                    onChange={(e) =>
                      setMovementType(e.target.value as "in" | "out")
                    }
                  >
                    <option value="in">Stok girişi</option>
                    <option value="out">Stok çıkışı</option>
                  </select>
                </label>

                <label className="vp-field">
                  <span>Depo *</span>
                  <select
                    value={movementWarehouseId}
                    onChange={(e) => setMovementWarehouseId(e.target.value)}
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.code})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="vp-field">
                  <span>Miktar *</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={movementQuantity}
                    onChange={(e) => setMovementQuantity(e.target.value)}
                  />
                </label>

                <label className="vp-field">
                  <span>İşlem Yapan Kullanıcı</span>
                  <input
                    value={movementOperator}
                    onChange={(e) => setMovementOperator(e.target.value)}
                    placeholder="Örn. Hesap sahibi"
                  />
                </label>

                {movementType === "in" ? (
                  <>
                    <label className="vp-field">
                      <span>Parti / Lot Numarası (Opsiyonel)</span>
                      <input
                        value={movementLotNumber}
                        onChange={(e) => setMovementLotNumber(e.target.value)}
                        placeholder="Örn. LOT-2026-A"
                      />
                    </label>
                    <label className="vp-field">
                      <span>Seri Numarası (Opsiyonel)</span>
                      <input
                        value={movementSerialNumber}
                        onChange={(e) =>
                          setMovementSerialNumber(e.target.value)
                        }
                        placeholder="Örn. SN-100293"
                      />
                    </label>
                    <label className="vp-field">
                      <span>Son Kullanma Tarihi (Opsiyonel)</span>
                      <input
                        type="date"
                        value={movementExpiryDate}
                        onChange={(e) => setMovementExpiryDate(e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  availableLotsForOut.length > 0 && (
                    <label className="vp-field">
                      <span>Düşülecek Parti / Lot (Opsiyonel)</span>
                      <select
                        value={movementLotId}
                        onChange={(e) => setMovementLotId(e.target.value)}
                      >
                        <option value="">Lot seçilmedi</option>
                        {availableLotsForOut.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.lotNumber || l.serialNumber} (Kalan:{" "}
                            {l.quantity})
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                )}

                <label className="vp-field">
                  <span>Hareket açıklaması</span>
                  <input
                    value={movementNote}
                    onChange={(e) => setMovementNote(e.target.value)}
                    placeholder={
                      movementType === "in"
                        ? "Örn. Tedarikçiden ürün alımı"
                        : "Örn. Hasarlı ürün / fire"
                    }
                  />
                </label>
              </div>

              {exceedsOutStock && (
                <div
                  className="vp-finance-explanation"
                  style={{
                    marginTop: 14,
                    borderColor: "rgba(239, 68, 68, 0.35)",
                    color: "#ef4444",
                  }}
                >
                  <AlertTriangle size={16} />
                  <span>
                    Seçili depodaki stok ({selectedMovementWarehouseStock})
                    çıkış miktarından ({movementQtyNum}) az.
                  </span>
                </div>
              )}

              {movementError && <p className="vp-form-error">{movementError}</p>}

              <div className="vp-form-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => setMovementOpen(false)}
                >
                  Vazgeç
                </button>
                <button type="submit" className="vp-primary-button">
                  <Save size={17} /> Hareketi kaydet
                </button>
              </div>
            </form>
          )}

          <div className="vp-table-panel">
            <div className="vp-table-heading">
              <div>
                <h3>Ürün Listesi</h3>
                <p>
                  Detayları görmek için ürün adına veya detay butonuna
                  tıklayabilirsin.
                </p>
              </div>

              <div className="vp-row-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => exportProducts("csv")}
                >
                  <Download size={16} /> CSV
                </button>
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => exportProducts("xlsx")}
                >
                  <FileSpreadsheet size={16} /> Excel
                </button>
                <span className="vp-table-count">
                  {filteredProducts.length} kayıt
                </span>
              </div>
            </div>

            <div className="vp-inv-filters-bar">
              <label className="vp-customer-search">
                <Search size={16} />
                <input
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Ürün adı, SKU, barkod veya tedarikçi ara..."
                />
                {localSearch && (
                  <button
                    type="button"
                    onClick={() => setLocalSearch("")}
                    aria-label="Aramayı temizle"
                  >
                    <X size={14} />
                  </button>
                )}
              </label>

              <label className="vp-customer-filter">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">Tüm kategoriler</option>
                  {categoryNames.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="vp-customer-filter">
                <select
                  value={warehouseFilter}
                  onChange={(e) => setWarehouseFilter(e.target.value)}
                >
                  <option value="all">Tüm depolar</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="vp-customer-filter">
                <select
                  value={supplierFilter}
                  onChange={(e) => setSupplierFilter(e.target.value)}
                >
                  <option value="all">Tüm tedarikçiler</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="vp-customer-filter">
                <select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                >
                  <option value="all">Tüm stok durumları</option>
                  <option value="normal">Normal stok</option>
                  <option value="low">Kritik & Biten</option>
                  <option value="below_min">Minimumun altında</option>
                  <option value="empty">Stok tükendi (0)</option>
                </select>
              </label>

              {(localSearch ||
                categoryFilter !== "all" ||
                warehouseFilter !== "all" ||
                supplierFilter !== "all" ||
                stockFilter !== "all") && (
                  <button
                    type="button"
                    className="vp-inv-filter-clear"
                    onClick={() => {
                      setLocalSearch("");
                      setCategoryFilter("all");
                      setWarehouseFilter("all");
                      setSupplierFilter("all");
                      setStockFilter("all");
                    }}
                  >
                    <X size={14} /> Temizle
                  </button>
                )}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="vp-empty-state">
                <div className="vp-empty-icon">
                  <Package size={23} />
                </div>
                <strong>
                  {combinedSearch ||
                    categoryFilter !== "all" ||
                    stockFilter !== "all" ||
                    warehouseFilter !== "all" ||
                    supplierFilter !== "all"
                    ? "Filtrelere uygun ürün bulunamadı"
                    : "Henüz ürün eklenmemiş"}
                </strong>
                <span>
                  Filtreleri değiştirebilir veya yeni ürün ekleyebilirsin.
                </span>
              </div>
            ) : (
              <div className="vp-table-scroll">
                <table className="vp-data-table">
                  <thead>
                    <tr>
                      <th>Ürün</th>
                      <th>SKU / Barkod</th>
                      <th>Stok</th>
                      <th>Alış / Satış</th>
                      <th>Kâr Potansiyeli</th>
                      <th>Durum</th>
                      <th>Stok İşlemleri</th>
                      <th>İşlemler</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredProducts.map((product) => {
                      const health = getStockHealthStatus(product);
                      const sup = product.supplierId
                        ? supplierMap.get(product.supplierId)
                        : undefined;
                      const profitPotential =
                        product.stock *
                        (product.salePrice - product.purchasePrice);

                      return (
                        <tr key={product.id}>
                          <td>
                            <button
                              type="button"
                              className="vp-customer-name-button"
                              onClick={() => setDetailProductId(product.id)}
                            >
                              <strong>{product.name}</strong>
                            </button>
                            <small className="vp-table-subtext">
                              {product.category || "Kategorisiz"}
                              {sup ? ` · ${sup.name}` : ""}
                            </small>
                          </td>

                          <td>
                            {product.sku || "—"}
                            {product.barcode && (
                              <small className="vp-table-subtext">
                                Barkod: {product.barcode}
                              </small>
                            )}
                          </td>

                          <td>
                            <strong>
                              {product.stock} {product.unit || "Adet"}
                            </strong>
                            <small className="vp-table-subtext">
                              Min: {product.minimumStock}
                            </small>
                          </td>

                          <td>
                            {fmtMoney(product.purchasePrice)} /{" "}
                            <strong>{fmtMoney(product.salePrice)}</strong>
                          </td>

                          <td>
                            <strong
                              className={
                                profitPotential >= 0
                                  ? "vp-finance-positive"
                                  : "vp-finance-negative"
                              }
                            >
                              {fmtMoney(profitPotential)}
                            </strong>
                          </td>

                          <td>
                            <span
                              className={`vp-stock-badge ${health === "normal"
                                  ? "ok"
                                  : health === "empty"
                                    ? "cancelled"
                                    : "low"
                                }`}
                            >
                              {stockHealthLabel[health]}
                            </span>
                          </td>

                          <td>
                            <div className="vp-row-actions">
                              <button
                                type="button"
                                className="vp-table-action-btn in"
                                onClick={() => openMovementForm(product, "in")}
                                title="Stok girişi"
                              >
                                <Plus size={14} /> Giriş
                              </button>
                              <button
                                type="button"
                                className="vp-table-action-btn out"
                                onClick={() => openMovementForm(product, "out")}
                                title="Stok çıkışı"
                              >
                                <Minus size={14} /> Çıkış
                              </button>
                            </div>
                          </td>

                          <td>
                            <div className="vp-row-actions">
                              <button
                                type="button"
                                className="vp-row-action"
                                onClick={() => setDetailProductId(product.id)}
                                title="Ürün Detayı"
                                aria-label="Ürün detayı"
                              >
                                <Eye size={16} />
                              </button>
                              {warehouses.length > 1 && (
                                <button
                                  type="button"
                                  className="vp-row-action"
                                  onClick={() => {
                                    setTransferPresetProductId(product.id);
                                    setOpsInitialSection("warehouses");
                                    setActiveTab("operations");
                                  }}
                                  title="Depo Transferi"
                                  aria-label="Depo transferi"
                                >
                                  <ArrowLeftRight size={15} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="vp-row-action"
                                onClick={() => openEditForm(product)}
                                title="Düzenle"
                                aria-label="Ürünü düzenle"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                className="vp-row-action danger"
                                onClick={() => handleDelete(product)}
                                title="Sil"
                                aria-label="Ürünü sil"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "movements" && (
        <>
          <div className="vp-report-stats vp-report-stats-3">
            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Toplam Aktif Giriş</span>
                <div className="vp-report-stat-icon income">
                  <ArrowDownLeft size={19} />
                </div>
              </div>
              <strong className="vp-finance-positive">+{totalIncoming}</strong>
              <small>İptal edilenler hariç toplam giriş</small>
            </article>

            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Toplam Aktif Çıkış</span>
                <div className="vp-report-stat-icon expense">
                  <ArrowUpRight size={19} />
                </div>
              </div>
              <strong className="vp-finance-negative">−{totalOutgoing}</strong>
              <small>İptal edilenler hariç toplam çıkış</small>
            </article>

            <article className="vp-report-stat">
              <div className="vp-report-stat-top">
                <span>Toplam Hareket Kaydı</span>
                <div className="vp-report-stat-icon result">
                  <History size={19} />
                </div>
              </div>
              <strong>{stockMovements.length}</strong>
              <small>{filteredMovements.length} filtrelenmiş kayıt</small>
            </article>
          </div>

          {editingMovement && (
            <form className="vp-form-panel" onSubmit={handleEditMovementSubmit}>
              <div className="vp-form-heading">
                <div>
                  <h3>Hareket Düzeltme: {editingMovement.productName}</h3>
                  <p>
                    Miktar veya depo değiştiğinde ürün stoğu aradaki fark kadar
                    otomatik güncellenir ve düzeltme kaydı tutulur.
                  </p>
                </div>
                <button
                  type="button"
                  className="vp-icon-button"
                  onClick={() => setEditingMovement(null)}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="vp-form-grid">
                <label className="vp-field">
                  <span>Miktar *</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={editMoveQty}
                    disabled={editingMovement.type === "transfer"}
                    onChange={(e) => setEditMoveQty(e.target.value)}
                  />
                </label>
                {editingMovement.type !== "transfer" && (
                  <label className="vp-field">
                    <span>Depo</span>
                    <select
                      value={editMoveWarehouseId}
                      onChange={(e) => setEditMoveWarehouseId(e.target.value)}
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="vp-field">
                  <span>Düzenleyen Kullanıcı</span>
                  <input
                    value={editMoveOperator}
                    onChange={(e) => setEditMoveOperator(e.target.value)}
                  />
                </label>
                <label className="vp-field">
                  <span>Açıklama</span>
                  <input
                    value={editMoveNote}
                    onChange={(e) => setEditMoveNote(e.target.value)}
                  />
                </label>
              </div>
              {editMoveError && (
                <p className="vp-form-error">{editMoveError}</p>
              )}
              <div className="vp-form-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => setEditingMovement(null)}
                >
                  Vazgeç
                </button>
                <button type="submit" className="vp-primary-button">
                  <Save size={16} /> Düzeltmeyi Kaydet
                </button>
              </div>
            </form>
          )}

          <div className="vp-table-panel">
            <div className="vp-table-heading">
              <div>
                <h3>Stok hareket geçmişi</h3>
                <p>
                  Tarih/saat, kullanıcı, depo, lot ve düzeltme/iptal denetim
                  izleriyle tüm hareketler
                </p>
              </div>

              <div className="vp-row-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => exportMovements("csv")}
                >
                  <Download size={15} /> CSV
                </button>
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => exportMovements("xlsx")}
                >
                  <FileSpreadsheet size={15} /> Excel
                </button>
                <span className="vp-table-count">
                  {filteredMovements.length} hareket
                </span>
              </div>
            </div>

            {movementActionError && (
              <p className="vp-form-error" style={{ marginBottom: 14 }}>
                {movementActionError}
              </p>
            )}

            <div className="vp-inv-filters-bar">
              <label className="vp-customer-filter">
                <select
                  value={historyProductId}
                  onChange={(e) => setHistoryProductId(e.target.value)}
                >
                  <option value="all">Tüm ürünler</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="vp-customer-filter">
                <select
                  value={historyType}
                  onChange={(e) => setHistoryType(e.target.value)}
                >
                  <option value="all">Tüm işlem türleri</option>
                  <option value="in">Stok girişi</option>
                  <option value="out">Stok çıkışı</option>
                  <option value="transfer">Depo transferi</option>
                </select>
              </label>

              <label className="vp-customer-filter">
                <select
                  value={historyWarehouseId}
                  onChange={(e) => setHistoryWarehouseId(e.target.value)}
                >
                  <option value="all">Tüm depolar</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="vp-customer-filter">
                <select
                  value={historyStatus}
                  onChange={(e) => setHistoryStatus(e.target.value)}
                >
                  <option value="all">Tüm durumlar</option>
                  <option value="active">Aktif</option>
                  <option value="cancelled">İptal edilmiş</option>
                </select>
              </label>

              <div className="vp-inv-date-inputs">
                <input
                  type="date"
                  value={historyStartDate}
                  onChange={(e) => setHistoryStartDate(e.target.value)}
                  title="Başlangıç tarihi"
                />
                <span>—</span>
                <input
                  type="date"
                  value={historyEndDate}
                  onChange={(e) => setHistoryEndDate(e.target.value)}
                  title="Bitiş tarihi"
                />
              </div>

              {(historyProductId !== "all" ||
                historyType !== "all" ||
                historyWarehouseId !== "all" ||
                historyStatus !== "all" ||
                historyStartDate ||
                historyEndDate) && (
                  <button
                    type="button"
                    className="vp-inv-filter-clear"
                    onClick={() => {
                      setHistoryProductId("all");
                      setHistoryType("all");
                      setHistoryWarehouseId("all");
                      setHistoryStatus("all");
                      setHistoryStartDate("");
                      setHistoryEndDate("");
                    }}
                  >
                    <X size={14} /> Temizle
                  </button>
                )}
            </div>

            {filteredMovements.length === 0 ? (
              <div className="vp-empty-state">
                <div className="vp-empty-icon">
                  <Package size={23} />
                </div>
                <strong>Stok hareketi bulunamadı</strong>
                <span>
                  Filtreleri temizleyebilir veya ürün listesinden yeni stok
                  giriş/çıkışı yapabilirsin.
                </span>
              </div>
            ) : (
              <div className="vp-table-scroll">
                <table className="vp-data-table">
                  <thead>
                    <tr>
                      <th>Tarih & Saat</th>
                      <th>Ürün</th>
                      <th>Tür & Kaynak</th>
                      <th>Miktar</th>
                      <th>Depo</th>
                      <th>Lot / Seri</th>
                      <th>İşlem Yapan</th>
                      <th>Açıklama</th>
                      <th>Durum</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMovements.map((movement) => {
                      const wh = movement.warehouseId
                        ? warehouseMap.get(movement.warehouseId)
                        : undefined;
                      const toWh = movement.toWarehouseId
                        ? warehouseMap.get(movement.toWarehouseId)
                        : undefined;
                      const isCancelled = movement.status === "cancelled";

                      return (
                        <tr
                          key={movement.id}
                          className={
                            isCancelled ? "vp-inv-row-cancelled" : ""
                          }
                        >
                          <td>
                            {formatDateTime(movement.createdAt)}
                            {movement.editedAt && (
                              <small className="vp-table-subtext">
                                Düzeltildi: {formatDateTime(movement.editedAt)}
                              </small>
                            )}
                          </td>
                          <td>
                            <strong>{movement.productName}</strong>
                          </td>
                          <td>
                            <span
                              className={`vp-stock-badge ${movement.type === "in"
                                  ? "ok"
                                  : movement.type === "out"
                                    ? "low"
                                    : "info"
                                }`}
                            >
                              {movementTypeLabel[movement.type]}
                            </span>
                            <small className="vp-table-subtext">
                              {movementSourceLabel[movement.source || "manual"]}
                            </small>
                          </td>
                          <td>
                            <strong>
                              {movement.type === "in"
                                ? "+"
                                : movement.type === "out"
                                  ? "−"
                                  : "⇄"}
                              {movement.quantity}
                            </strong>
                            {movement.originalQuantity !== undefined &&
                              movement.originalQuantity !== movement.quantity && (
                                <small className="vp-table-subtext">
                                  İlk: {movement.originalQuantity}
                                </small>
                              )}
                          </td>
                          <td>
                            {movement.type === "transfer"
                              ? `${wh?.name || "?"} → ${toWh?.name || "?"}`
                              : wh?.name || "—"}
                          </td>
                          <td>
                            {[movement.lotNumber, movement.serialNumber]
                              .filter(Boolean)
                              .join(" / ") || "—"}
                          </td>
                          <td>{movement.performedBy || "Hesap sahibi"}</td>
                          <td>
                            {movement.note || "—"}
                            {isCancelled && movement.cancelReason && (
                              <small className="vp-table-subtext">
                                İptal: {movement.cancelReason}
                              </small>
                            )}
                          </td>
                          <td>
                            <span
                              className={`vp-stock-badge ${isCancelled ? "cancelled" : "ok"
                                }`}
                            >
                              {isCancelled ? "İptal" : "Aktif"}
                            </span>
                          </td>
                          <td>
                            {!isCancelled && (
                              <div className="vp-row-actions">
                                <button
                                  type="button"
                                  className="vp-row-action"
                                  onClick={() => openEditMovement(movement)}
                                  title="Hareketi düzelt"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="vp-row-action danger"
                                  onClick={() => handleCancelMovement(movement)}
                                  title="Hareketi iptal et ve stoğu geri al"
                                >
                                  <RotateCcw size={15} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "alerts" && <InventoryAlertsTab />}
      {activeTab === "analytics" && <InventoryAnalyticsTab />}
      {activeTab === "operations" && (
        <InventoryOperationsTab
          key={`${opsInitialSection}-${transferPresetProductId}`}
          initialSection={opsInitialSection}
          preselectedTransferProductId={transferPresetProductId}
        />
      )}
      {activeTab === "counts" && <InventoryCountsTab />}
      {activeTab === "automation" && <InventoryAutomationTab />}

      {detailProduct && (
        <ProductDetailModal
          product={detailProduct}
          currency={currency}
          warehouses={warehouses}
          suppliers={suppliers}
          movements={stockMovements}
          lots={stockLots}
          expiryWarningDays={activeStockSettings.expiryWarningDays}
          reorderMultiplier={activeStockSettings.defaultReorderMultiplier}
          onClose={() => setDetailProductId(null)}
          onEdit={(prod) => openEditForm(prod)}
          onMovement={(prod, type) => openMovementForm(prod, type)}
          onTransfer={(prod) => {
            setTransferPresetProductId(prod.id);
            setOpsInitialSection("warehouses");
            setActiveTab("operations");
          }}
        />
      )}
    </section>
  );
}