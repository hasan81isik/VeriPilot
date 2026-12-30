import {
  AlertTriangle,
  Download,
  Pencil,
  Plus,
  Receipt,
  Save,
  ShoppingCart,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  useAppData,
  type Expense,
  type Sale,
} from "./context/AppDataContext";
import { downloadCSV } from "./inventory/inventoryUtils";
import "./VeriPilotHome.css";

type RegionalSettingsState = {
  dateFormat: "DD.MM.YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  numberFormat: "tr-TR" | "en-US";
};

type SaleStatusFilter = "all" | Sale["status"];

const REGIONAL_STORAGE_KEY = "veripilot_settings_regional_v1";

function readRegionalSettings(): RegionalSettingsState {
  try {
    const raw = localStorage.getItem(REGIONAL_STORAGE_KEY);
    if (!raw) return { dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR" };
    return JSON.parse(raw) as RegionalSettingsState;
  } catch {
    return { dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR" };
  }
}

const today = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatDateWithPref = (
  date: string,
  dateFormat: RegionalSettingsState["dateFormat"],
) => {
  if (!date) return "-";
  const parts = date.slice(0, 10).split("-");
  if (parts.length !== 3) return date;
  const [year, month, day] = parts;
  if (dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day}`;
  if (dateFormat === "MM/DD/YYYY") return `${month}/${day}/${year}`;
  return `${day}.${month}.${year}`;
};

const SALE_STATUS_LABELS: Record<Sale["status"], string> = {
  completed: "Tamamlandı",
  pending: "Bekliyor",
  cancelled: "İptal edildi",
};

const SALE_FILTER_OPTIONS: ReadonlyArray<{
  id: SaleStatusFilter;
  label: string;
}> = [
    { id: "all", label: "Tümü" },
    { id: "completed", label: "Tamamlandı" },
    { id: "pending", label: "Bekliyor" },
    { id: "cancelled", label: "İptal edildi" },
  ];

const EXPENSE_CATEGORIES = [
  "Genel",
  "Kira",
  "Personel",
  "Ulaşım",
  "Pazarlama",
  "Fatura",
  "Malzeme",
  "Vergi",
  "Diğer",
] as const;

const EMPTY_SALE_FORM = {
  customerId: "",
  productId: "",
  warehouseId: "",
  quantity: "1",
  unitPrice: "",
  description: "",
  amount: "",
  date: today(),
  status: "completed" as Sale["status"],
};

export function SalesModule({ searchTerm }: { searchTerm: string }) {
  const {
    sales,
    customers,
    products,
    warehouses,
    defaultWarehouse,
    activeStockSettings,
    addSale,
    updateSale,
    deleteSale,
    activeBusiness,
  } = useAppData();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_SALE_FORM);
  const [statusFilter, setStatusFilter] = useState<SaleStatusFilter>("all");
  const [error, setError] = useState("");
  const [regional, setRegional] = useState<RegionalSettingsState>(
    readRegionalSettings,
  );

  useEffect(() => {
    const syncRegional = () => setRegional(readRegionalSettings());
    window.addEventListener("veripilot:settings-updated", syncRegional);
    window.addEventListener("storage", syncRegional);
    return () => {
      window.removeEventListener("veripilot:settings-updated", syncRegional);
      window.removeEventListener("storage", syncRegional);
    };
  }, []);

  const currency = activeBusiness?.currency || "TRY";

  const moneyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(regional.numberFormat, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }),
    [currency, regional.numberFormat],
  );

  const formatMoney = (amount: number) => moneyFormatter.format(amount);
  const formatDate = (date: string) =>
    formatDateWithPref(date, regional.dateFormat);

  const customerMap = useMemo(
    () => new Map(customers.map((customer) => [customer.id, customer])),
    [customers],
  );

  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase("tr-TR");

  const filteredSales = useMemo(
    () =>
      sales
        .filter((sale) => {
          if (statusFilter !== "all" && sale.status !== statusFilter) {
            return false;
          }
          if (!normalizedSearch) return true;
          const customer = sale.customerId
            ? customerMap.get(sale.customerId)
            : undefined;
          const product = sale.productId
            ? productMap.get(sale.productId)
            : undefined;
          return [
            sale.description,
            customer?.name || "",
            product?.name || "",
            sale.date,
            SALE_STATUS_LABELS[sale.status],
          ]
            .join(" ")
            .toLocaleLowerCase("tr-TR")
            .includes(normalizedSearch);
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [sales, statusFilter, normalizedSearch, customerMap, productMap],
  );

  const { completedTotal, pendingTotal } = useMemo(() => {
    let completed = 0;
    let pending = 0;

    for (const sale of sales) {
      if (sale.status === "completed") completed += sale.amount;
      else if (sale.status === "pending") pending += sale.amount;
    }

    return { completedTotal: completed, pendingTotal: pending };
  }, [sales]);

  const openNewForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_SALE_FORM,
      warehouseId: defaultWarehouse?.id || warehouses[0]?.id || "",
      date: today(),
    });
    setError("");
    setFormOpen(true);
  };

  const openEditForm = (sale: Sale) => {
    setEditingId(sale.id);
    setForm({
      customerId: sale.customerId || "",
      productId: sale.productId || "",
      warehouseId:
        sale.warehouseId || defaultWarehouse?.id || warehouses[0]?.id || "",
      quantity: String(sale.quantity ?? 1),
      unitPrice: sale.unitPrice !== undefined ? String(sale.unitPrice) : "",
      description: sale.description,
      amount: String(sale.amount),
      date: sale.date,
      status: sale.status,
    });
    setError("");
    setFormOpen(true);
  };

  const handleProductChange = (productId: string) => {
    const prod = productMap.get(productId);
    if (!prod) {
      setForm((prev) => ({
        ...prev,
        productId: "",
        unitPrice: "",
      }));
      return;
    }

    const qty = Math.max(1, Number(form.quantity) || 1);
    setForm((prev) => ({
      ...prev,
      productId,
      unitPrice: String(prod.salePrice),
      amount: String(Number((prod.salePrice * qty).toFixed(2))),
      description:
        !prev.description.trim() ||
          products.some((p) => p.name === prev.description.trim())
          ? prod.name
          : prev.description,
    }));
  };

  const handleQuantityChange = (rawQty: string) => {
    const qtyNum = Number(rawQty);
    const unitNum = Number(form.unitPrice);
    setForm((prev) => ({
      ...prev,
      quantity: rawQty,
      ...(prev.productId &&
        Number.isFinite(qtyNum) &&
        qtyNum > 0 &&
        Number.isFinite(unitNum) &&
        unitNum >= 0
        ? { amount: String(Number((qtyNum * unitNum).toFixed(2))) }
        : {}),
    }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const amount = Number(form.amount);
    const quantity = form.productId ? Number(form.quantity) : undefined;

    if (!form.description.trim()) {
      setError("Satış açıklaması zorunludur.");
      return;
    }

    if (
      form.productId &&
      (quantity === undefined || !Number.isInteger(quantity) || quantity <= 0)
    ) {
      setError(
        "Ürün seçildiğinde satış adedi sıfırdan büyük bir tam sayı olmalıdır.",
      );
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Satış tutarı sıfırdan büyük geçerli bir sayı olmalıdır.");
      return;
    }

    if (!form.date) {
      setError("Satış tarihi zorunludur.");
      return;
    }

    const record = {
      customerId: form.customerId || null,
      productId: form.productId || null,
      warehouseId: form.productId ? form.warehouseId || null : null,
      quantity,
      unitPrice:
        form.productId && form.unitPrice ? Number(form.unitPrice) : undefined,
      description: form.description.trim(),
      amount,
      date: form.date,
      status: form.status,
    };

    try {
      if (editingId) {
        updateSale(editingId, record);
      } else {
        addSale(record);
      }

      setForm(EMPTY_SALE_FORM);
      setEditingId(null);
      setFormOpen(false);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Satış kaydedilemedi.");
    }
  };

  const handleDelete = (sale: Sale) => {
    const extra = sale.stockDeducted
      ? " Bu satıştan düşülen stok otomatik olarak geri eklenecektir."
      : "";
    if (
      window.confirm(`Bu satış kaydını silmek istediğine emin misin?${extra}`)
    ) {
      deleteSale(sale.id);
    }
  };

  const selectedProduct = form.productId
    ? productMap.get(form.productId)
    : undefined;

  const selectedWarehouseStock =
    selectedProduct && form.warehouseId
      ? selectedProduct.warehouseStocks?.[form.warehouseId] || 0
      : selectedProduct?.stock || 0;

  const requestedQty = Number(form.quantity) || 0;
  const insufficientStockWarning =
    Boolean(selectedProduct) &&
    activeStockSettings.autoDeductOnSale &&
    form.status === "completed" &&
    requestedQty > selectedWarehouseStock;

  const exportSalesCsv = () => {
    downloadCSV(
      `veripilot-satislar-${today()}.csv`,
      ["Açıklama", "Ürün", "Adet", "Müşteri", "Tarih", "Tutar", "Durum"],
      filteredSales.map((sale) => {
        const customer = sale.customerId
          ? customerMap.get(sale.customerId)
          : undefined;
        const product = sale.productId
          ? productMap.get(sale.productId)
          : undefined;
        return [
          sale.description,
          product?.name || "—",
          sale.quantity ?? 1,
          customer?.name || "Belirtilmedi",
          formatDate(sale.date),
          sale.amount,
          SALE_STATUS_LABELS[sale.status],
        ];
      }),
    );
  };

  return (
    <section className="vp-data-module">
      <div className="vp-module-header">
        <div>
          <div className="vp-eyebrow">SATIŞ VE SİPARİŞ TAKİBİ</div>
          <h2>Satış Yönetimi</h2>
          <p>Satışlarını, müşterilerini ve sipariş durumlarını yönet.</p>
        </div>
        <button
          type="button"
          className="vp-primary-button"
          onClick={openNewForm}
        >
          <Plus size={18} /> Satış ekle
        </button>
      </div>

      <div className="vp-data-stats">
        <div className="vp-data-stat">
          <span>Toplam satış kaydı</span>
          <strong>{sales.length}</strong>
        </div>
        <div className="vp-data-stat">
          <span>Tamamlanan satış</span>
          <strong>{formatMoney(completedTotal)}</strong>
        </div>
        <div className="vp-data-stat">
          <span>Bekleyen satış</span>
          <strong>{formatMoney(pendingTotal)}</strong>
        </div>
      </div>

      {formOpen && (
        <form className="vp-form-panel" onSubmit={handleSubmit}>
          <div className="vp-form-heading">
            <div>
              <h3>{editingId ? "Satışı düzenle" : "Yeni satış kaydı"}</h3>
              <p>Satış bilgilerini gir.</p>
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
              <span>Stoktan Ürün Seç (Opsiyonel)</span>
              <select
                value={form.productId}
                onChange={(event) => handleProductChange(event.target.value)}
              >
                <option value="">Serbest satış (ürün bağlantısı yok)</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} (Stok: {product.stock} ·{" "}
                    {formatMoney(product.salePrice)})
                  </option>
                ))}
              </select>
            </label>

            {form.productId && (
              <>
                <label className="vp-field">
                  <span>Çıkış Yapılacak Depo</span>
                  <select
                    value={form.warehouseId}
                    onChange={(event) =>
                      setForm({ ...form, warehouseId: event.target.value })
                    }
                  >
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name} (Stok:{" "}
                        {selectedProduct?.warehouseStocks?.[wh.id] || 0})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="vp-field">
                  <span>Satış Adedi * (Depoda: {selectedWarehouseStock})</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={(event) =>
                      handleQuantityChange(event.target.value)
                    }
                  />
                </label>
              </>
            )}

            <label className="vp-field">
              <span>Satış açıklaması *</span>
              <input
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Örn. Ürün satışı"
              />
            </label>

            <label className="vp-field">
              <span>Müşteri</span>
              <select
                value={form.customerId}
                onChange={(event) =>
                  setForm({ ...form, customerId: event.target.value })
                }
              >
                <option value="">Müşteri seçilmedi</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="vp-field">
              <span>Satış tutarı *</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
                placeholder="0,00"
              />
            </label>

            <label className="vp-field">
              <span>Satış tarihi *</span>
              <input
                type="date"
                value={form.date}
                onChange={(event) =>
                  setForm({ ...form, date: event.target.value })
                }
              />
            </label>

            <label className="vp-field">
              <span>Satış durumu</span>
              <select
                value={form.status}
                onChange={(event) =>
                  setForm({
                    ...form,
                    status: event.target.value as Sale["status"],
                  })
                }
              >
                <option value="completed">Tamamlandı</option>
                <option value="pending">Bekliyor</option>
                <option value="cancelled">İptal edildi</option>
              </select>
            </label>
          </div>

          {insufficientStockWarning && (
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
                Seçilen depoda yeterli stok bulunmuyor (İstenen: {requestedQty},{" "}
                Mevcut: {selectedWarehouseStock}). Satışı &ldquo;Bekliyor&rdquo;
                olarak kaydedebilir veya önce stok girişi yapabilirsin.
              </span>
            </div>
          )}

          {form.productId && (
            <div className="vp-finance-explanation" style={{ marginTop: 14 }}>
              <ShoppingCart size={16} />
              <span>
                {activeStockSettings.autoDeductOnSale
                  ? "Stok otomasyonu aktif: Satış 'Tamamlandı' olduğunda stoktan otomatik düşülür; 'İptal edildi' durumuna alındığında stok otomatik geri eklenir."
                  : "Not: Otomatik stok düşme kuralı Stok Yönetimi > Otomasyon sekmesinden kapatılmış."}
              </span>
            </div>
          )}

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
              {editingId ? "Değişiklikleri kaydet" : "Satışı kaydet"}
            </button>
          </div>
        </form>
      )}

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3>Satış kayıtları</h3>
            <p>İşletmene ait satış işlemleri</p>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.45rem",
            }}
          >
            {SALE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={
                  statusFilter === opt.id
                    ? "vp-primary-button"
                    : "vp-secondary-button"
                }
                onClick={() => setStatusFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className="vp-secondary-button"
              onClick={exportSalesCsv}
              disabled={filteredSales.length === 0}
            >
              <Download size={15} /> CSV
            </button>
            <span className="vp-table-count">{filteredSales.length} kayıt</span>
          </div>
        </div>

        {filteredSales.length === 0 ? (
          <div className="vp-empty-state">
            <div className="vp-empty-icon">
              <ShoppingCart size={23} />
            </div>
            <strong>
              {searchTerm || statusFilter !== "all"
                ? "Filtrene uygun satış bulunamadı"
                : "Henüz satış kaydı yok"}
            </strong>
            <span>
              {searchTerm || statusFilter !== "all"
                ? "Farklı bir arama veya durum filtresi deneyebilirsin."
                : "İlk satışını ekleyerek satış takibine başlayabilirsin."}
            </span>
          </div>
        ) : (
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Açıklama</th>
                  <th>Müşteri</th>
                  <th>Tarih</th>
                  <th>Tutar</th>
                  <th>Durum</th>
                  <th>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.map((sale) => {
                  const customer = sale.customerId
                    ? customerMap.get(sale.customerId)
                    : undefined;
                  const linkedProduct = sale.productId
                    ? productMap.get(sale.productId)
                    : undefined;

                  return (
                    <tr key={sale.id}>
                      <td>
                        <strong>{sale.description}</strong>
                        {linkedProduct && (
                          <span className="vp-table-subtext">
                            Ürün: {linkedProduct.name} × {sale.quantity || 1}
                            {sale.stockDeducted ? " (Stoktan düşüldü)" : ""}
                          </span>
                        )}
                      </td>
                      <td>{customer?.name || "Belirtilmedi"}</td>
                      <td>{formatDate(sale.date)}</td>
                      <td>
                        <strong>{formatMoney(sale.amount)}</strong>
                      </td>
                      <td>
                        <span
                          className={`vp-stock-badge ${sale.status === "completed"
                              ? "ok"
                              : sale.status === "pending"
                                ? "low"
                                : "cancelled"
                            }`}
                        >
                          {SALE_STATUS_LABELS[sale.status]}
                        </span>
                      </td>
                      <td>
                        <div className="vp-row-actions">
                          <button
                            type="button"
                            className="vp-row-action"
                            onClick={() => openEditForm(sale)}
                            title="Düzenle"
                            aria-label="Satışı düzenle"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="vp-row-action danger"
                            onClick={() => handleDelete(sale)}
                            title="Sil"
                            aria-label="Satışı sil"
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
    </section>
  );
}

const EMPTY_EXPENSE_FORM = {
  description: "",
  category: "Genel",
  amount: "",
  date: today(),
};

export function FinanceModule({ searchTerm }: { searchTerm: string }) {
  const {
    sales,
    expenses,
    addExpense,
    updateExpense,
    deleteExpense,
    activeBusiness,
  } = useAppData();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_EXPENSE_FORM);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [error, setError] = useState("");
  const [regional, setRegional] = useState<RegionalSettingsState>(
    readRegionalSettings,
  );

  useEffect(() => {
    const syncRegional = () => setRegional(readRegionalSettings());
    window.addEventListener("veripilot:settings-updated", syncRegional);
    window.addEventListener("storage", syncRegional);
    return () => {
      window.removeEventListener("veripilot:settings-updated", syncRegional);
      window.removeEventListener("storage", syncRegional);
    };
  }, []);

  const currency = activeBusiness?.currency || "TRY";

  const moneyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(regional.numberFormat, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }),
    [currency, regional.numberFormat],
  );

  const formatMoney = (amount: number) => moneyFormatter.format(amount);
  const formatDate = (date: string) =>
    formatDateWithPref(date, regional.dateFormat);

  const { completedCount, totalIncome, totalExpenses, netResult } =
    useMemo(() => {
      let completedCnt = 0;
      let incomeSum = 0;

      for (const sale of sales) {
        if (sale.status === "completed") {
          completedCnt += 1;
          incomeSum += sale.amount;
        }
      }

      let expenseSum = 0;
      for (const expense of expenses) {
        expenseSum += expense.amount;
      }

      return {
        completedCount: completedCnt,
        totalIncome: incomeSum,
        totalExpenses: expenseSum,
        netResult: incomeSum - expenseSum,
      };
    }, [sales, expenses]);

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase("tr-TR");

  const filteredExpenses = useMemo(
    () =>
      expenses
        .filter((expense) => {
          if (categoryFilter !== "all" && expense.category !== categoryFilter) {
            return false;
          }
          if (!normalizedSearch) return true;
          return [expense.description, expense.category, expense.date]
            .join(" ")
            .toLocaleLowerCase("tr-TR")
            .includes(normalizedSearch);
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, categoryFilter, normalizedSearch],
  );

  const openNewForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_EXPENSE_FORM, date: today() });
    setError("");
    setFormOpen(true);
  };

  const openEditForm = (expense: Expense) => {
    setEditingId(expense.id);
    setForm({
      description: expense.description,
      category: expense.category,
      amount: String(expense.amount),
      date: expense.date,
    });
    setError("");
    setFormOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const amount = Number(form.amount);

    if (!form.description.trim()) {
      setError("Gider açıklaması zorunludur.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Gider tutarı sıfırdan büyük geçerli bir sayı olmalıdır.");
      return;
    }

    if (!form.date) {
      setError("Gider tarihi zorunludur.");
      return;
    }

    const record = {
      description: form.description.trim(),
      category: form.category.trim() || "Genel",
      amount,
      date: form.date,
    };

    try {
      if (editingId) {
        updateExpense(editingId, record);
      } else {
        addExpense(record);
      }

      setForm(EMPTY_EXPENSE_FORM);
      setEditingId(null);
      setFormOpen(false);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gider kaydedilemedi.");
    }
  };

  const handleDelete = (expense: Expense) => {
    if (window.confirm("Bu gider kaydını silmek istediğine emin misin?")) {
      deleteExpense(expense.id);
    }
  };

  const exportExpensesCsv = () => {
    downloadCSV(
      `veripilot-giderler-${today()}.csv`,
      ["Açıklama", "Kategori", "Tarih", "Tutar"],
      filteredExpenses.map((expense) => [
        expense.description,
        expense.category,
        formatDate(expense.date),
        expense.amount,
      ]),
    );
  };

  return (
    <section className="vp-data-module">
      <div className="vp-module-header">
        <div>
          <div className="vp-eyebrow">GELİR, GİDER VE KÂRLILIK</div>
          <h2>Finans Yönetimi</h2>
          <p>İşletmenin gelir ve giderlerini takip et.</p>
        </div>
        <button
          type="button"
          className="vp-primary-button"
          onClick={openNewForm}
        >
          <Plus size={18} /> Gider ekle
        </button>
      </div>

      <div className="vp-data-stats">
        <div className="vp-data-stat">
          <span>Tamamlanan satışlardan gelir</span>
          <strong>{formatMoney(totalIncome)}</strong>
        </div>
        <div className="vp-data-stat">
          <span>Toplam gider</span>
          <strong>{formatMoney(totalExpenses)}</strong>
        </div>
        <div className="vp-data-stat">
          <span>Gelir - gider</span>
          <strong
            className={
              netResult >= 0 ? "vp-finance-positive" : "vp-finance-negative"
            }
          >
            {formatMoney(netResult)}
          </strong>
        </div>
      </div>

      <div className="vp-finance-explanation">
        <Receipt size={18} />
        <span>
          Gelir hesabına yalnızca tamamlandı durumundaki satışlar dahil edilir.
          Bekleyen ve iptal edilen satışlar gelir hesabına katılmaz.
        </span>
      </div>

      <div className="vp-finance-overview">
        <article className="vp-finance-card income">
          <div className="vp-finance-card-icon">
            <TrendingUp size={20} />
          </div>
          <span>Gerçekleşen gelir</span>
          <strong>{formatMoney(totalIncome)}</strong>
          <small>{completedCount} tamamlanmış satış</small>
        </article>
        <article className="vp-finance-card expense">
          <div className="vp-finance-card-icon">
            <TrendingDown size={20} />
          </div>
          <span>Kaydedilen gider</span>
          <strong>{formatMoney(totalExpenses)}</strong>
          <small>{expenses.length} gider kaydı</small>
        </article>
        <article className="vp-finance-card result">
          <div className="vp-finance-card-icon">
            <Wallet size={20} />
          </div>
          <span>Gelir - gider farkı</span>
          <strong>{formatMoney(netResult)}</strong>
          <small>Basit dönem sonucu</small>
        </article>
      </div>

      {formOpen && (
        <form className="vp-form-panel" onSubmit={handleSubmit}>
          <div className="vp-form-heading">
            <div>
              <h3>{editingId ? "Gideri düzenle" : "Yeni gider kaydı"}</h3>
              <p>İşletme gideri bilgilerini gir.</p>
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
              <span>Gider açıklaması *</span>
              <input
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Örn. Ofis kirası"
              />
            </label>

            <label className="vp-field">
              <span>Gider kategorisi</span>
              <select
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
              >
                {EXPENSE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label className="vp-field">
              <span>Gider tutarı *</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
                placeholder="0,00"
              />
            </label>

            <label className="vp-field">
              <span>Gider tarihi *</span>
              <input
                type="date"
                value={form.date}
                onChange={(event) =>
                  setForm({ ...form, date: event.target.value })
                }
              />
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
              {editingId ? "Değişiklikleri kaydet" : "Gideri kaydet"}
            </button>
          </div>
        </form>
      )}

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3>Gider kayıtları</h3>
            <p>İşletmenin kaydedilmiş giderleri</p>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "0.55rem",
            }}
          >
            <select
              aria-label="Kategoriye göre filtrele"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              style={{
                padding: "0.42rem 0.7rem",
                borderRadius: "10px",
                border: "1px solid var(--vp-border, #cbd5e1)",
                background: "var(--vp-surface, #ffffff)",
                color: "inherit",
                fontSize: "0.85rem",
              }}
            >
              <option value="all">Tüm kategoriler</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="vp-secondary-button"
              onClick={exportExpensesCsv}
              disabled={filteredExpenses.length === 0}
            >
              <Download size={15} /> CSV
            </button>
            <span className="vp-table-count">{filteredExpenses.length} kayıt</span>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="vp-empty-state">
            <div className="vp-empty-icon">
              <Wallet size={23} />
            </div>
            <strong>
              {searchTerm || categoryFilter !== "all"
                ? "Filtrene uygun gider bulunamadı"
                : "Henüz gider kaydı yok"}
            </strong>
            <span>
              {searchTerm || categoryFilter !== "all"
                ? "Farklı bir arama veya kategori deneyebilirsin."
                : "İlk giderini ekleyerek finans takibine başlayabilirsin."}
            </span>
          </div>
        ) : (
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Açıklama</th>
                  <th>Kategori</th>
                  <th>Tarih</th>
                  <th>Tutar</th>
                  <th>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>
                      <strong>{expense.description}</strong>
                    </td>
                    <td>{expense.category}</td>
                    <td>{formatDate(expense.date)}</td>
                    <td>
                      <strong>{formatMoney(expense.amount)}</strong>
                    </td>
                    <td>
                      <div className="vp-row-actions">
                        <button
                          type="button"
                          className="vp-row-action"
                          onClick={() => openEditForm(expense)}
                          title="Düzenle"
                          aria-label="Gideri düzenle"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="vp-row-action danger"
                          onClick={() => handleDelete(expense)}
                          title="Sil"
                          aria-label="Gideri sil"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}