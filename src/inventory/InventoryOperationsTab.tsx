import {
  ArrowLeftRight,
  Building2,
  CalendarClock,
  FolderKanban,
  Layers,
  Pencil,
  Plus,
  Save,
  Trash2,
  Warehouse as WarehouseIcon,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { useAppData } from "../context/AppDataContext";
import {
  formatDateOnly,
  formatMoney,
  getExpiryStatus,
} from "./inventoryUtils";

type SubSection = "warehouses" | "suppliers" | "categories" | "lots";
type LotFilter = "all" | "expired" | "expiring" | "ok";

const LOT_FILTERS: ReadonlyArray<{ key: LotFilter; label: string }> = [
  { key: "all", label: "Tümü" },
  { key: "expired", label: "Tarihi Geçenler" },
  { key: "expiring", label: "Yaklaşanlar" },
  { key: "ok", label: "SKT Sağlıklı" },
];

const INITIAL_SUPPLIER_FORM = {
  name: "",
  contactName: "",
  phone: "",
  email: "",
  address: "",
  taxNumber: "",
  notes: "",
};

const INITIAL_WAREHOUSE_FORM = {
  name: "",
  code: "",
  location: "",
  manager: "",
  notes: "",
  isDefault: false,
};

export default function InventoryOperationsTab({
  initialSection = "warehouses",
  preselectedTransferProductId = "",
}: {
  initialSection?: SubSection;
  preselectedTransferProductId?: string;
}) {
  const {
    activeBusiness,
    products,
    categories,
    suppliers,
    warehouses,
    stockLots,
    activeStockSettings,
    addCategory,
    updateCategory,
    deleteCategory,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    addWarehouse,
    updateWarehouse,
    deleteWarehouse,
    transferStock,
    addStockLot,
    deleteStockLot,
  } = useAppData();

  const currency = activeBusiness?.currency || "TRY";
  const [section, setSection] = useState<SubSection>(initialSection);

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );

  // Category state
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catError, setCatError] = useState("");

  // Supplier state
  const [supFormOpen, setSupFormOpen] = useState(false);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [supForm, setSupForm] = useState(INITIAL_SUPPLIER_FORM);
  const [supError, setSupError] = useState("");

  // Warehouse state
  const [whFormOpen, setWhFormOpen] = useState(false);
  const [editingWhId, setEditingWhId] = useState<string | null>(null);
  const [whForm, setWhForm] = useState(INITIAL_WAREHOUSE_FORM);
  const [whError, setWhError] = useState("");

  // Transfer state
  const [transferForm, setTransferForm] = useState({
    productId: preselectedTransferProductId || products[0]?.id || "",
    fromWarehouseId: warehouses[0]?.id || "",
    toWarehouseId: warehouses[1]?.id || "",
    quantity: "1",
    lotId: "",
    note: "",
  });
  const [transferError, setTransferError] = useState("");
  const [transferSuccess, setTransferSuccess] = useState("");

  // Lot state
  const [lotFormOpen, setLotFormOpen] = useState(false);
  const [lotFilter, setLotFilter] = useState<LotFilter>("all");
  const [lotForm, setLotForm] = useState({
    productId: products[0]?.id || "",
    warehouseId: warehouses[0]?.id || "",
    lotNumber: "",
    serialNumber: "",
    quantity: "1",
    expiryDate: "",
    supplierId: "",
    notes: "",
  });
  const [lotError, setLotError] = useState("");

  // Precomputed summaries
  const warehouseStats = useMemo(() => {
    const stats = new Map<string, { qty: number; cost: number }>();
    for (const wh of warehouses) {
      stats.set(wh.id, { qty: 0, cost: 0 });
    }
    for (const p of products) {
      if (!p.warehouseStocks) continue;
      for (const [whId, qty] of Object.entries(p.warehouseStocks)) {
        const entry = stats.get(whId);
        if (entry && qty > 0) {
          entry.qty += qty;
          entry.cost += qty * p.purchasePrice;
        }
      }
    }
    return stats;
  }, [warehouses, products]);

  const supplierProductCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      if (p.supplierId) {
        counts.set(p.supplierId, (counts.get(p.supplierId) || 0) + 1);
      }
    }
    return counts;
  }, [products]);

  const categoryStats = useMemo(() => {
    const stats = new Map<
      string,
      { productCount: number; totalUnits: number; totalCost: number }
    >();
    for (const p of products) {
      const key = p.category.trim().toLocaleLowerCase("tr-TR");
      if (!key) continue;
      const entry = stats.get(key) || {
        productCount: 0,
        totalUnits: 0,
        totalCost: 0,
      };
      entry.productCount += 1;
      entry.totalUnits += p.stock;
      entry.totalCost += p.stock * p.purchasePrice;
      stats.set(key, entry);
    }
    return stats;
  }, [products]);

  const transferProduct = transferForm.productId
    ? productMap.get(transferForm.productId)
    : undefined;

  const transferLots = useMemo(
    () =>
      stockLots.filter(
        (l) =>
          l.productId === transferForm.productId &&
          l.warehouseId === transferForm.fromWarehouseId &&
          l.quantity > 0,
      ),
    [stockLots, transferForm.productId, transferForm.fromWarehouseId],
  );

  const enrichedLots = useMemo(() => {
    const list = stockLots.map((lot) => ({
      lot,
      product: productMap.get(lot.productId),
      warehouse: warehouseMap.get(lot.warehouseId),
      expiry: getExpiryStatus(
        lot.expiryDate,
        activeStockSettings.expiryWarningDays,
      ),
    }));

    if (lotFilter === "all") return list;
    return list.filter((item) => item.expiry.status === lotFilter);
  }, [
    stockLots,
    productMap,
    warehouseMap,
    activeStockSettings.expiryWarningDays,
    lotFilter,
  ]);

  // Category handlers
  const handleCategorySubmit = (e: FormEvent) => {
    e.preventDefault();
    setCatError("");
    try {
      if (editingCatId) {
        updateCategory(editingCatId, { name: catName, description: catDesc });
        setEditingCatId(null);
      } else {
        addCategory(catName, catDesc);
      }
      setCatName("");
      setCatDesc("");
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : "Kategori kaydedilemedi.",
      );
    }
  };

  // Supplier handlers
  const handleSupplierSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSupError("");
    if (!supForm.name.trim()) {
      setSupError("Tedarikçi adı zorunludur.");
      return;
    }
    if (editingSupId) {
      updateSupplier(editingSupId, supForm);
    } else {
      addSupplier(supForm);
    }
    setSupFormOpen(false);
    setEditingSupId(null);
    setSupForm(INITIAL_SUPPLIER_FORM);
  };

  // Warehouse handlers
  const handleWarehouseSubmit = (e: FormEvent) => {
    e.preventDefault();
    setWhError("");
    try {
      if (editingWhId) {
        updateWarehouse(editingWhId, whForm);
      } else {
        addWarehouse(whForm);
      }
      setWhFormOpen(false);
      setEditingWhId(null);
      setWhForm(INITIAL_WAREHOUSE_FORM);
    } catch (err) {
      setWhError(err instanceof Error ? err.message : "Depo kaydedilemedi.");
    }
  };

  // Transfer handler
  const handleTransferSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTransferError("");
    setTransferSuccess("");
    const qty = Number(transferForm.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      setTransferError("Transfer miktarı pozitif bir tam sayı olmalıdır.");
      return;
    }
    try {
      transferStock({
        productId: transferForm.productId,
        fromWarehouseId: transferForm.fromWarehouseId,
        toWarehouseId: transferForm.toWarehouseId,
        quantity: qty,
        lotId: transferForm.lotId || undefined,
        note: transferForm.note,
      });
      setTransferSuccess("Depolar arası stok transferi başarıyla tamamlandı.");
      setTransferForm((prev) => ({
        ...prev,
        quantity: "1",
        lotId: "",
        note: "",
      }));
    } catch (err) {
      setTransferError(
        err instanceof Error ? err.message : "Transfer tamamlanamadı.",
      );
    }
  };

  // Lot handler
  const handleLotSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLotError("");
    const qty = Number(lotForm.quantity);
    if (!lotForm.productId || !lotForm.warehouseId) {
      setLotError("Ürün ve depo seçilmelidir.");
      return;
    }
    if (!lotForm.lotNumber.trim() && !lotForm.serialNumber.trim()) {
      setLotError("Parti/Lot numarası veya Seri numarası girmelisiniz.");
      return;
    }
    if (!Number.isFinite(qty) || qty < 0) {
      setLotError("Miktar sıfır veya daha büyük olmalıdır.");
      return;
    }
    addStockLot({
      productId: lotForm.productId,
      warehouseId: lotForm.warehouseId,
      lotNumber: lotForm.lotNumber.trim(),
      serialNumber: lotForm.serialNumber.trim(),
      quantity: qty,
      expiryDate: lotForm.expiryDate,
      supplierId: lotForm.supplierId || null,
      notes: lotForm.notes.trim(),
    });
    setLotFormOpen(false);
    setLotForm((prev) => ({
      ...prev,
      lotNumber: "",
      serialNumber: "",
      quantity: "1",
      expiryDate: "",
      notes: "",
    }));
  };

  return (
    <div className="vp-data-module">
      <div className="vp-inv-subtabs">
        <button
          type="button"
          className={`vp-inv-subtab ${section === "warehouses" ? "active" : ""}`}
          onClick={() => setSection("warehouses")}
        >
          <WarehouseIcon size={16} /> Depolar & Transfer ({warehouses.length})
        </button>
        <button
          type="button"
          className={`vp-inv-subtab ${section === "suppliers" ? "active" : ""}`}
          onClick={() => setSection("suppliers")}
        >
          <Building2 size={16} /> Tedarikçiler ({suppliers.length})
        </button>
        <button
          type="button"
          className={`vp-inv-subtab ${section === "lots" ? "active" : ""}`}
          onClick={() => setSection("lots")}
        >
          <Layers size={16} /> Parti / Lot, Seri & SKT ({stockLots.length})
        </button>
        <button
          type="button"
          className={`vp-inv-subtab ${section === "categories" ? "active" : ""}`}
          onClick={() => setSection("categories")}
        >
          <FolderKanban size={16} /> Kategori Yönetimi ({categories.length})
        </button>
      </div>

      {section === "warehouses" && (
        <>
          <div className="vp-form-panel">
            <div className="vp-form-heading">
              <div>
                <h3 className="vp-heading-with-icon">
                  <ArrowLeftRight size={18} /> Depolar Arası Stok Transferi
                </h3>
                <p>
                  Ürünleri depolar arasında güvenli ve izlenebilir şekilde taşı.
                </p>
              </div>
            </div>

            {warehouses.length < 2 ? (
              <div className="vp-finance-explanation">
                <WarehouseIcon size={17} />
                <span>
                  Depolar arası transfer yapabilmek için en az 2 depo tanımlı
                  olmalıdır. Aşağıdan yeni bir depo ekleyebilirsiniz.
                </span>
              </div>
            ) : (
              <form onSubmit={handleTransferSubmit}>
                <div className="vp-form-grid">
                  <label className="vp-field">
                    <span>Ürün *</span>
                    <select
                      value={transferForm.productId}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          productId: e.target.value,
                          lotId: "",
                        })
                      }
                    >
                      <option value="">Ürün seçin</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (Toplam: {p.stock})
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
                      value={transferForm.quantity}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          quantity: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label className="vp-field">
                    <span>Kaynak Depo *</span>
                    <select
                      value={transferForm.fromWarehouseId}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          fromWarehouseId: e.target.value,
                          lotId: "",
                        })
                      }
                    >
                      <option value="">Kaynak depo seçin</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                          {transferProduct
                            ? ` (Stok: ${transferProduct.warehouseStocks?.[w.id] || 0})`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="vp-field">
                    <span>Hedef Depo *</span>
                    <select
                      value={transferForm.toWarehouseId}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          toWarehouseId: e.target.value,
                        })
                      }
                    >
                      <option value="">Hedef depo seçin</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                          {transferProduct
                            ? ` (Stok: ${transferProduct.warehouseStocks?.[w.id] || 0})`
                            : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  {transferLots.length > 0 && (
                    <label className="vp-field">
                      <span>Parti / Lot (Opsiyonel)</span>
                      <select
                        value={transferForm.lotId}
                        onChange={(e) =>
                          setTransferForm({
                            ...transferForm,
                            lotId: e.target.value,
                          })
                        }
                      >
                        <option value="">Lot seçilmedi</option>
                        {transferLots.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.lotNumber} (Miktar: {l.quantity})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="vp-field">
                    <span>Transfer Açıklaması</span>
                    <input
                      value={transferForm.note}
                      onChange={(e) =>
                        setTransferForm({
                          ...transferForm,
                          note: e.target.value,
                        })
                      }
                      placeholder="Örn. Şube stok takviyesi"
                    />
                  </label>
                </div>

                {transferError && (
                  <p className="vp-form-error">{transferError}</p>
                )}
                {transferSuccess && (
                  <p className="vp-settings-message">{transferSuccess}</p>
                )}

                <div className="vp-form-actions">
                  <button type="submit" className="vp-primary-button">
                    <ArrowLeftRight size={16} /> Transferi Gerçekleştir
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="vp-table-panel">
            <div className="vp-table-heading">
              <div>
                <h3 className="vp-heading-with-icon">
                  <WarehouseIcon size={18} /> Depolar
                </h3>
                <p>İşletmeye kayıtlı stok depoları ve anlık envanter dağılımı.</p>
              </div>
              <button
                type="button"
                className="vp-primary-button"
                onClick={() => {
                  setEditingWhId(null);
                  setWhForm({
                    ...INITIAL_WAREHOUSE_FORM,
                    manager: activeStockSettings.operatorName,
                  });
                  setWhError("");
                  setWhFormOpen(true);
                }}
              >
                <Plus size={16} /> Depo ekle
              </button>
            </div>

            {whFormOpen && (
              <form
                className="vp-inv-inline-form"
                onSubmit={handleWarehouseSubmit}
              >
                <div className="vp-form-heading">
                  <div>
                    <h3>{editingWhId ? "Depoyu düzenle" : "Yeni depo"}</h3>
                  </div>
                  <button
                    type="button"
                    className="vp-icon-button"
                    onClick={() => setWhFormOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="vp-form-grid">
                  <label className="vp-field">
                    <span>Depo Adı *</span>
                    <input
                      value={whForm.name}
                      onChange={(e) =>
                        setWhForm({ ...whForm, name: e.target.value })
                      }
                      placeholder="Örn. Kadıköy Şube Deposu"
                    />
                  </label>
                  <label className="vp-field">
                    <span>Depo Kodu</span>
                    <input
                      value={whForm.code}
                      onChange={(e) =>
                        setWhForm({ ...whForm, code: e.target.value })
                      }
                      placeholder="Örn. DEPO-02"
                    />
                  </label>
                  <label className="vp-field">
                    <span>Konum / Adres</span>
                    <input
                      value={whForm.location}
                      onChange={(e) =>
                        setWhForm({ ...whForm, location: e.target.value })
                      }
                      placeholder="İlçe / Adres"
                    />
                  </label>
                  <label className="vp-field">
                    <span>Depo Sorumlusu</span>
                    <input
                      value={whForm.manager}
                      onChange={(e) =>
                        setWhForm({ ...whForm, manager: e.target.value })
                      }
                      placeholder="Sorumlu kişi"
                    />
                  </label>
                  <label className="vp-field vp-field-full">
                    <span>Notlar</span>
                    <input
                      value={whForm.notes}
                      onChange={(e) =>
                        setWhForm({ ...whForm, notes: e.target.value })
                      }
                      placeholder="Ek depo bilgileri"
                    />
                  </label>
                  <label className="vp-inv-checkbox">
                    <input
                      type="checkbox"
                      checked={whForm.isDefault}
                      onChange={(e) =>
                        setWhForm({ ...whForm, isDefault: e.target.checked })
                      }
                    />
                    <span>Varsayılan ana depo olarak ayarla</span>
                  </label>
                </div>
                {whError && <p className="vp-form-error">{whError}</p>}
                <div className="vp-form-actions">
                  <button
                    type="button"
                    className="vp-secondary-button"
                    onClick={() => setWhFormOpen(false)}
                  >
                    Vazgeç
                  </button>
                  <button type="submit" className="vp-primary-button">
                    <Save size={16} /> Kaydet
                  </button>
                </div>
              </form>
            )}

            <div className="vp-table-scroll">
              <table className="vp-data-table">
                <thead>
                  <tr>
                    <th>Depo</th>
                    <th>Kod</th>
                    <th>Konum</th>
                    <th>Sorumlu</th>
                    <th>Toplam Ürün Adedi</th>
                    <th>Stok Maliyeti</th>
                    <th>İşlemler</th>
                  </tr>
                </thead>
                <tbody>
                  {warehouses.map((wh) => {
                    const stats = warehouseStats.get(wh.id) || {
                      qty: 0,
                      cost: 0,
                    };
                    return (
                      <tr key={wh.id}>
                        <td>
                          <strong>{wh.name}</strong>
                          {wh.isDefault && (
                            <span className="vp-table-subtext">
                              Varsayılan depo
                            </span>
                          )}
                        </td>
                        <td>{wh.code}</td>
                        <td>{wh.location || "—"}</td>
                        <td>{wh.manager || "—"}</td>
                        <td>
                          <strong>{stats.qty}</strong>
                        </td>
                        <td>{formatMoney(stats.cost, currency)}</td>
                        <td>
                          <div className="vp-row-actions">
                            <button
                              type="button"
                              className="vp-row-action"
                              onClick={() => {
                                setEditingWhId(wh.id);
                                setWhForm({
                                  name: wh.name,
                                  code: wh.code,
                                  location: wh.location,
                                  manager: wh.manager,
                                  notes: wh.notes,
                                  isDefault: wh.isDefault,
                                });
                                setWhError("");
                                setWhFormOpen(true);
                              }}
                              title="Düzenle"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="vp-row-action danger"
                              onClick={() => {
                                setWhError("");
                                try {
                                  if (
                                    window.confirm(
                                      `${wh.name} deposunu silmek istiyor musun?`,
                                    )
                                  ) {
                                    deleteWarehouse(wh.id);
                                  }
                                } catch (err) {
                                  setWhError(
                                    err instanceof Error
                                      ? err.message
                                      : "Depo silinemedi.",
                                  );
                                }
                              }}
                              title="Sil"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {whError && !whFormOpen && (
              <p className="vp-form-error">{whError}</p>
            )}
          </div>
        </>
      )}

      {section === "suppliers" && (
        <div className="vp-table-panel">
          <div className="vp-table-heading">
            <div>
              <h3 className="vp-heading-with-icon">
                <Building2 size={18} /> Tedarikçi Yönetimi
              </h3>
              <p>Ürün tedarikçilerini ve iletişim bilgilerini yönet.</p>
            </div>
            <button
              type="button"
              className="vp-primary-button"
              onClick={() => {
                setEditingSupId(null);
                setSupForm(INITIAL_SUPPLIER_FORM);
                setSupError("");
                setSupFormOpen(true);
              }}
            >
              <Plus size={16} /> Tedarikçi ekle
            </button>
          </div>

          {supFormOpen && (
            <form
              className="vp-inv-inline-form"
              onSubmit={handleSupplierSubmit}
            >
              <div className="vp-form-heading">
                <h3>
                  {editingSupId ? "Tedarikçiyi düzenle" : "Yeni tedarikçi"}
                </h3>
                <button
                  type="button"
                  className="vp-icon-button"
                  onClick={() => setSupFormOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="vp-form-grid">
                <label className="vp-field">
                  <span>Tedarikçi Firma Adı *</span>
                  <input
                    value={supForm.name}
                    onChange={(e) =>
                      setSupForm({ ...supForm, name: e.target.value })
                    }
                    placeholder="Örn. Anadolu Tedarik A.Ş."
                  />
                </label>
                <label className="vp-field">
                  <span>Yetkili Kişi</span>
                  <input
                    value={supForm.contactName}
                    onChange={(e) =>
                      setSupForm({ ...supForm, contactName: e.target.value })
                    }
                    placeholder="Ad Soyad"
                  />
                </label>
                <label className="vp-field">
                  <span>Telefon</span>
                  <input
                    value={supForm.phone}
                    onChange={(e) =>
                      setSupForm({ ...supForm, phone: e.target.value })
                    }
                    placeholder="05xx xxx xx xx"
                  />
                </label>
                <label className="vp-field">
                  <span>E-posta</span>
                  <input
                    type="email"
                    value={supForm.email}
                    onChange={(e) =>
                      setSupForm({ ...supForm, email: e.target.value })
                    }
                    placeholder="tedarik@firma.com"
                  />
                </label>
                <label className="vp-field">
                  <span>Vergi No / VKN</span>
                  <input
                    value={supForm.taxNumber}
                    onChange={(e) =>
                      setSupForm({ ...supForm, taxNumber: e.target.value })
                    }
                    placeholder="Opsiyonel"
                  />
                </label>
                <label className="vp-field">
                  <span>Adres</span>
                  <input
                    value={supForm.address}
                    onChange={(e) =>
                      setSupForm({ ...supForm, address: e.target.value })
                    }
                    placeholder="Şehir / Adres"
                  />
                </label>
                <label className="vp-field vp-field-full">
                  <span>Notlar</span>
                  <input
                    value={supForm.notes}
                    onChange={(e) =>
                      setSupForm({ ...supForm, notes: e.target.value })
                    }
                    placeholder="Teslim süresi, ödeme vadesi vb."
                  />
                </label>
              </div>
              {supError && <p className="vp-form-error">{supError}</p>}
              <div className="vp-form-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => setSupFormOpen(false)}
                >
                  Vazgeç
                </button>
                <button type="submit" className="vp-primary-button">
                  <Save size={16} /> Kaydet
                </button>
              </div>
            </form>
          )}

          {suppliers.length === 0 ? (
            <div className="vp-empty-state">
              <div className="vp-empty-icon">
                <Building2 size={22} />
              </div>
              <strong>Henüz tedarikçi eklenmemiş</strong>
              <span>
                Tedarikçilerini ekleyip ürünlerle ilişkilendirerek yeniden
                sipariş sürecini hızlandırabilirsin.
              </span>
            </div>
          ) : (
            <div className="vp-table-scroll">
              <table className="vp-data-table">
                <thead>
                  <tr>
                    <th>Tedarikçi</th>
                    <th>Yetkili</th>
                    <th>İletişim</th>
                    <th>Vergi No</th>
                    <th>Bağlı Ürün</th>
                    <th>İşlemler</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((sup) => {
                    const linkedCount = supplierProductCounts.get(sup.id) || 0;
                    return (
                      <tr key={sup.id}>
                        <td>
                          <strong>{sup.name}</strong>
                          {sup.address && (
                            <span className="vp-table-subtext">
                              {sup.address}
                            </span>
                          )}
                        </td>
                        <td>{sup.contactName || "—"}</td>
                        <td>
                          {sup.phone || "—"}
                          {sup.email && (
                            <span className="vp-table-subtext">
                              {sup.email}
                            </span>
                          )}
                        </td>
                        <td>{sup.taxNumber || "—"}</td>
                        <td>{linkedCount} ürün</td>
                        <td>
                          <div className="vp-row-actions">
                            <button
                              type="button"
                              className="vp-row-action"
                              onClick={() => {
                                setEditingSupId(sup.id);
                                setSupForm({
                                  name: sup.name,
                                  contactName: sup.contactName,
                                  phone: sup.phone,
                                  email: sup.email,
                                  address: sup.address,
                                  taxNumber: sup.taxNumber,
                                  notes: sup.notes,
                                });
                                setSupError("");
                                setSupFormOpen(true);
                              }}
                              title="Düzenle"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="vp-row-action danger"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `${sup.name} tedarikçisini silmek istiyor musun?`,
                                  )
                                ) {
                                  deleteSupplier(sup.id);
                                }
                              }}
                              title="Sil"
                            >
                              <Trash2 size={15} />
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
      )}

      {section === "lots" && (
        <div className="vp-table-panel">
          <div className="vp-table-heading">
            <div>
              <h3 className="vp-heading-with-icon">
                <CalendarClock size={18} /> Parti / Lot, Seri No ve Son Kullanma
                Tarihi Takibi
              </h3>
              <p>
                Parti/lot numaralarını, seri numaralarını ve SKT durumlarını
                takip et.
              </p>
            </div>
            <button
              type="button"
              className="vp-primary-button"
              onClick={() => {
                setLotForm({
                  productId: products[0]?.id || "",
                  warehouseId: warehouses[0]?.id || "",
                  lotNumber: "",
                  serialNumber: "",
                  quantity: "1",
                  expiryDate: "",
                  supplierId: "",
                  notes: "",
                });
                setLotError("");
                setLotFormOpen(true);
              }}
            >
              <Plus size={16} /> Parti / Seri Ekle
            </button>
          </div>

          {lotFormOpen && (
            <form className="vp-inv-inline-form" onSubmit={handleLotSubmit}>
              <div className="vp-form-heading">
                <h3>Yeni Parti / Lot veya Seri Kaydı</h3>
                <button
                  type="button"
                  className="vp-icon-button"
                  onClick={() => setLotFormOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="vp-form-grid">
                <label className="vp-field">
                  <span>Ürün *</span>
                  <select
                    value={lotForm.productId}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, productId: e.target.value })
                    }
                  >
                    <option value="">Ürün seçin</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="vp-field">
                  <span>Depo *</span>
                  <select
                    value={lotForm.warehouseId}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, warehouseId: e.target.value })
                    }
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="vp-field">
                  <span>Parti / Lot Numarası</span>
                  <input
                    value={lotForm.lotNumber}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, lotNumber: e.target.value })
                    }
                    placeholder="Örn. LOT-2026-01"
                  />
                </label>
                <label className="vp-field">
                  <span>Seri Numarası</span>
                  <input
                    value={lotForm.serialNumber}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, serialNumber: e.target.value })
                    }
                    placeholder="Örn. SN-994821"
                  />
                </label>
                <label className="vp-field">
                  <span>Miktar</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={lotForm.quantity}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, quantity: e.target.value })
                    }
                  />
                </label>
                <label className="vp-field">
                  <span>Son Kullanma Tarihi (SKT)</span>
                  <input
                    type="date"
                    value={lotForm.expiryDate}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, expiryDate: e.target.value })
                    }
                  />
                </label>
                <label className="vp-field">
                  <span>Tedarikçi</span>
                  <select
                    value={lotForm.supplierId}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, supplierId: e.target.value })
                    }
                  >
                    <option value="">Seçilmedi</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="vp-field">
                  <span>Not</span>
                  <input
                    value={lotForm.notes}
                    onChange={(e) =>
                      setLotForm({ ...lotForm, notes: e.target.value })
                    }
                    placeholder="Opsiyonel açıklama"
                  />
                </label>
              </div>
              {lotError && <p className="vp-form-error">{lotError}</p>}
              <div className="vp-form-actions">
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => setLotFormOpen(false)}
                >
                  Vazgeç
                </button>
                <button type="submit" className="vp-primary-button">
                  <Save size={16} /> Kaydet
                </button>
              </div>
            </form>
          )}

          <div className="vp-inv-filter-pills">
            {LOT_FILTERS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                className={`vp-report-range ${lotFilter === key ? "active" : ""}`}
                onClick={() => setLotFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {enrichedLots.length === 0 ? (
            <div className="vp-empty-state">
              <div className="vp-empty-icon">
                <Layers size={22} />
              </div>
              <strong>Kayıtlı parti/lot veya seri bulunamadı</strong>
              <span>
                Stok girişi yaparken veya yukarıdaki butondan parti/lot, seri no
                ve SKT kaydı ekleyebilirsin.
              </span>
            </div>
          ) : (
            <div className="vp-table-scroll">
              <table className="vp-data-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>Lot / Parti</th>
                    <th>Seri No</th>
                    <th>Depo</th>
                    <th>Miktar</th>
                    <th>SKT</th>
                    <th>SKT Durumu</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {enrichedLots.map(({ lot, product, warehouse, expiry }) => (
                    <tr key={lot.id}>
                      <td>
                        <strong>{product?.name || "Silinmiş ürün"}</strong>
                      </td>
                      <td>{lot.lotNumber || "—"}</td>
                      <td>{lot.serialNumber || "—"}</td>
                      <td>{warehouse?.name || "—"}</td>
                      <td>
                        <strong>{lot.quantity}</strong>
                      </td>
                      <td>
                        {lot.expiryDate ? formatDateOnly(lot.expiryDate) : "—"}
                      </td>
                      <td>
                        <span
                          className={`vp-stock-badge ${expiry.status === "expired"
                              ? "cancelled"
                              : expiry.status === "expiring"
                                ? "low"
                                : "ok"
                            }`}
                        >
                          {expiry.label}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="vp-row-action danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Bu lot/seri kaydını silmek istiyor musun?",
                              )
                            ) {
                              deleteStockLot(lot.id);
                            }
                          }}
                          title="Sil"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {section === "categories" && (
        <div className="vp-table-panel">
          <div className="vp-table-heading">
            <div>
              <h3 className="vp-heading-with-icon">
                <FolderKanban size={18} /> Kategori Yönetimi
              </h3>
              <p>
                Ürün kategorilerini oluştur, yeniden adlandır veya temizle.
                Yeniden adlandırılan kategoriler bağlı ürünlerde otomatik
                güncellenir.
              </p>
            </div>
          </div>

          <form
            className="vp-inv-inline-form"
            onSubmit={handleCategorySubmit}
          >
            <div className="vp-form-grid">
              <label className="vp-field">
                <span>Kategori Adı *</span>
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Örn. Elektronik, Aksesuar, Gıda..."
                />
              </label>
              <label className="vp-field">
                <span>Açıklama (Opsiyonel)</span>
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Kategori açıklaması"
                />
              </label>
            </div>
            {catError && <p className="vp-form-error">{catError}</p>}
            <div className="vp-form-actions">
              {editingCatId && (
                <button
                  type="button"
                  className="vp-secondary-button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName("");
                    setCatDesc("");
                    setCatError("");
                  }}
                >
                  İptal
                </button>
              )}
              <button type="submit" className="vp-primary-button">
                <Save size={16} />{" "}
                {editingCatId ? "Kategoriyi Güncelle" : "Kategori Ekle"}
              </button>
            </div>
          </form>

          {categories.length === 0 ? (
            <div className="vp-empty-state">
              <div className="vp-empty-icon">
                <FolderKanban size={22} />
              </div>
              <strong>Henüz kategori oluşturulmamış</strong>
              <span>Yukarıdaki formdan ilk ürün kategorini ekleyebilirsin.</span>
            </div>
          ) : (
            <div className="vp-table-scroll">
              <table className="vp-data-table">
                <thead>
                  <tr>
                    <th>Kategori Adı</th>
                    <th>Açıklama</th>
                    <th>Ürün Sayısı</th>
                    <th>Toplam Stok Adedi</th>
                    <th>Stok Maliyeti</th>
                    <th>İşlemler</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => {
                    const stats = categoryStats.get(
                      cat.name.toLocaleLowerCase("tr-TR"),
                    ) || {
                      productCount: 0,
                      totalUnits: 0,
                      totalCost: 0,
                    };
                    return (
                      <tr key={cat.id}>
                        <td>
                          <strong>{cat.name}</strong>
                        </td>
                        <td>{cat.description || "—"}</td>
                        <td>{stats.productCount}</td>
                        <td>{stats.totalUnits}</td>
                        <td>{formatMoney(stats.totalCost, currency)}</td>
                        <td>
                          <div className="vp-row-actions">
                            <button
                              type="button"
                              className="vp-row-action"
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setCatName(cat.name);
                                setCatDesc(cat.description || "");
                                setCatError("");
                              }}
                              title="Düzenle"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="vp-row-action danger"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `${cat.name} kategorisini silmek istiyor musun? Bağlı ürünler kategorisiz kalacaktır.`,
                                  )
                                ) {
                                  deleteCategory(cat.id);
                                }
                              }}
                              title="Sil"
                            >
                              <Trash2 size={15} />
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
      )}
    </div>
  );
}