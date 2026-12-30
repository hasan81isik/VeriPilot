import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  useAppData,
  type StockCountItem,
  type StockCountSession,
} from "../context/AppDataContext";
import {
  downloadCSV,
  downloadExcel,
  formatDateOnly,
  formatDateTime,
  formatMoney,
} from "./inventoryUtils";

const getDifferenceStatusLabel = (difference: number): string => {
  if (difference === 0) return "Eşit";
  return difference > 0 ? "Fazla" : "Eksik";
};

export default function InventoryCountsTab() {
  const {
    activeBusiness,
    products,
    warehouses,
    stockCounts,
    activeStockSettings,
    createStockCount,
    updateStockCount,
    completeStockCount,
    deleteStockCount,
  } = useAppData();

  const currency = activeBusiness?.currency || "TRY";

  const [newOpen, setNewOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [warehouseId, setWarehouseId] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [notes, setNotes] = useState("");
  const [createError, setCreateError] = useState("");

  const [selectedId, setSelectedId] = useState<string>(
    stockCounts[0]?.id || "",
  );
  const [itemSearch, setItemSearch] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  const categories = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.category.trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b, "tr-TR")),
    [products],
  );

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );

  const activeSession: StockCountSession | undefined = useMemo(
    () => stockCounts.find((s) => s.id === selectedId) || stockCounts[0],
    [stockCounts, selectedId],
  );

  const handleCreateSession = (e: FormEvent) => {
    e.preventDefault();
    setCreateError("");
    const targetProducts = products.filter(
      (p) => categoryFilter === "all" || p.category.trim() === categoryFilter,
    );
    if (targetProducts.length === 0) {
      setCreateError("Sayım başlatılacak ürün bulunamadı.");
      return;
    }

    const items: StockCountItem[] = targetProducts.map((p) => {
      const sysQty =
        warehouseId === "all"
          ? p.stock
          : p.warehouseStocks?.[warehouseId] || 0;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku || "",
        barcode: p.barcode || "",
        systemStock: sysQty,
        countedStock: sysQty,
        difference: 0,
        unitCost: p.purchasePrice,
        unitSalePrice: p.salePrice,
      };
    });

    const created = createStockCount({
      title:
        title.trim() ||
        `Sayım - ${warehouseId === "all"
          ? "Tüm Depolar"
          : warehouseMap.get(warehouseId)?.name || "Depo"
        }`,
      warehouseId,
      performedBy: activeStockSettings.operatorName,
      notes,
      items,
    });

    setSelectedId(created.id);
    setItemSearch("");
    setNewOpen(false);
    setTitle("");
    setNotes("");
    setActionMsg(
      "Yeni sayım oturumu oluşturuldu. Sayılan adetleri girebilirsiniz.",
    );
  };

  const handleCountedChange = (productId: string, rawValue: string) => {
    if (!activeSession || activeSession.status === "completed") return;
    const parsed = rawValue === "" ? 0 : Math.max(0, Math.round(Number(rawValue)));
    if (!Number.isFinite(parsed)) return;

    const updatedItems = activeSession.items.map((item) =>
      item.productId === productId
        ? {
          ...item,
          countedStock: parsed,
          difference: parsed - item.systemStock,
        }
        : item,
    );

    updateStockCount(activeSession.id, { items: updatedItems });
  };

  const reportStats = useMemo(() => {
    if (!activeSession) {
      return {
        totalItems: 0,
        matched: 0,
        surplus: 0,
        shortage: 0,
        netCostImpact: 0,
        netSaleImpact: 0,
      };
    }

    let matched = 0;
    let surplus = 0;
    let shortage = 0;
    let netCostImpact = 0;
    let netSaleImpact = 0;

    for (const item of activeSession.items) {
      if (item.difference === 0) matched += 1;
      else if (item.difference > 0) surplus += 1;
      else shortage += 1;

      netCostImpact += item.difference * item.unitCost;
      netSaleImpact += item.difference * item.unitSalePrice;
    }

    return {
      totalItems: activeSession.items.length,
      matched,
      surplus,
      shortage,
      netCostImpact,
      netSaleImpact,
    };
  }, [activeSession]);

  const handleComplete = () => {
    if (!activeSession || activeSession.status === "completed") return;
    const diffCount = reportStats.surplus + reportStats.shortage;

    const msg =
      diffCount > 0
        ? `${diffCount} üründe sayım farkı tespit edildi. Onayladığınızda stoklar güncellenecek ve düzeltme hareketleri kaydedilecek. Devam edilsin mi?`
        : "Sayımı onaylayıp tamamlamak istiyor musunuz?";

    if (!window.confirm(msg)) return;
    completeStockCount(activeSession.id);
    setActionMsg(
      "Sayım onaylandı! Sayım farklarına göre stoklar ve hareket geçmişi otomatik güncellendi.",
    );
  };

  const filteredItems = useMemo(() => {
    if (!activeSession) return [];
    const q = itemSearch.trim().toLocaleLowerCase("tr-TR");
    if (!q) return activeSession.items;
    return activeSession.items.filter((item) =>
      [item.productName, item.sku, item.barcode]
        .join(" ")
        .toLocaleLowerCase("tr-TR")
        .includes(q),
    );
  }, [activeSession, itemSearch]);

  const exportDiscrepancyCsv = () => {
    if (!activeSession) return;
    downloadCSV(
      `veripilot-sayim-farki-${activeSession.countedAt}.csv`,
      [
        "Sayım Adı",
        "Ürün",
        "SKU",
        "Barkod",
        "Sistem Stoğu",
        "Sayılan Stok",
        "Fark",
        "Birim Maliyet",
        "Maliyet Etkisi",
        "Durum",
      ],
      activeSession.items.map((item) => [
        activeSession.title,
        item.productName,
        item.sku,
        item.barcode,
        item.systemStock,
        item.countedStock,
        item.difference,
        item.unitCost,
        item.difference * item.unitCost,
        getDifferenceStatusLabel(item.difference),
      ]),
    );
  };

  const exportDiscrepancyExcel = () => {
    if (!activeSession) return;
    downloadExcel(`veripilot-sayim-farki-${activeSession.countedAt}.xlsx`, [
      {
        name: "Sayım Farkı Raporu",
        headers: [
          "Ürün",
          "SKU",
          "Barkod",
          "Sistem Stoğu",
          "Sayılan Stok",
          "Fark",
          "Birim Alış",
          "Maliyet Etkisi",
          "Satış Değeri Etkisi",
          "Durum",
        ],
        rows: activeSession.items.map((item) => [
          item.productName,
          item.sku,
          item.barcode,
          item.systemStock,
          item.countedStock,
          item.difference,
          item.unitCost,
          item.difference * item.unitCost,
          item.difference * item.unitSalePrice,
          getDifferenceStatusLabel(item.difference),
        ]),
      },
    ]);
  };

  return (
    <div className="vp-data-module">
      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3>Stok Sayım İşlemleri & Sayım Farkı Raporu</h3>
            <p>
              Depo veya kategori bazlı fiziki sayım başlat, farkları incele ve
              tek tıkla stokları eşitle.
            </p>
          </div>
          <button
            type="button"
            className="vp-primary-button"
            onClick={() => {
              setCreateError("");
              setNewOpen((prev) => !prev);
            }}
          >
            <Plus size={16} /> Yeni Sayım Başlat
          </button>
        </div>

        {newOpen && (
          <form className="vp-inv-inline-form" onSubmit={handleCreateSession}>
            <div className="vp-form-grid">
              <label className="vp-field">
                <span>Sayım Başlığı</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn. Aralık Ayı Genel Sayımı"
                />
              </label>
              <label className="vp-field">
                <span>Depo</span>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                >
                  <option value="all">Tüm Depolar (Toplam Stok)</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="vp-field">
                <span>Kategori Filtresi</span>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">Tüm Kategoriler</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
              <label className="vp-field">
                <span>Not</span>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Sayım açıklaması"
                />
              </label>
            </div>
            {createError && <p className="vp-form-error">{createError}</p>}
            <div className="vp-form-actions">
              <button
                type="button"
                className="vp-secondary-button"
                onClick={() => setNewOpen(false)}
              >
                Vazgeç
              </button>
              <button type="submit" className="vp-primary-button">
                <ClipboardCheck size={16} /> Sayım Listesini Oluştur
              </button>
            </div>
          </form>
        )}

        {actionMsg && (
          <div className="vp-import-alert success">
            <CheckCircle2 size={18} />
            <span>{actionMsg}</span>
          </div>
        )}

        {stockCounts.length === 0 ? (
          <div className="vp-empty-state">
            <div className="vp-empty-icon">
              <ClipboardCheck size={23} />
            </div>
            <strong>Henüz stok sayımı yapılmamış</strong>
            <span>
              &quot;Yeni Sayım Başlat&quot; butonunu kullanarak sayım oturumu
              oluşturabilir ve sayım farkı raporu alabilirsin.
            </span>
          </div>
        ) : (
          <div className="vp-inv-counts-layout">
            <div className="vp-inv-counts-sidebar">
              <h4>Sayım Oturumları ({stockCounts.length})</h4>
              <div className="vp-inv-count-list">
                {stockCounts.map((s) => {
                  const diffItems = s.items.filter(
                    (i) => i.difference !== 0,
                  ).length;
                  const whName =
                    s.warehouseId === "all"
                      ? "Tüm Depolar"
                      : warehouseMap.get(s.warehouseId)?.name || "Depo";
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`vp-inv-count-item ${activeSession?.id === s.id ? "active" : ""
                        }`}
                      onClick={() => {
                        setSelectedId(s.id);
                        setItemSearch("");
                        setActionMsg("");
                      }}
                    >
                      <div className="vp-inv-count-item-top">
                        <strong>{s.title}</strong>
                        <span
                          className={`vp-stock-badge ${s.status === "completed" ? "ok" : "low"
                            }`}
                        >
                          {s.status === "completed" ? "Onaylandı" : "Taslak"}
                        </span>
                      </div>
                      <small>
                        {whName} · {formatDateOnly(s.countedAt)} · {diffItems}{" "}
                        farklı kalem
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeSession && (
              <div className="vp-inv-counts-main">
                <div className="vp-table-heading">
                  <div>
                    <h3>{activeSession.title}</h3>
                    <p>
                      Sayım tarihi: {formatDateOnly(activeSession.countedAt)} ·
                      Sayan: {activeSession.performedBy}
                      {activeSession.completedAt
                        ? ` · Onay: ${formatDateTime(activeSession.completedAt)}`
                        : ""}
                    </p>
                  </div>
                  <div className="vp-row-actions">
                    <button
                      type="button"
                      className="vp-secondary-button"
                      onClick={exportDiscrepancyCsv}
                    >
                      <Download size={16} /> CSV
                    </button>
                    <button
                      type="button"
                      className="vp-secondary-button"
                      onClick={exportDiscrepancyExcel}
                    >
                      <FileSpreadsheet size={16} /> Excel
                    </button>
                    {activeSession.status === "draft" && (
                      <button
                        type="button"
                        className="vp-primary-button"
                        onClick={handleComplete}
                      >
                        <CheckCircle2 size={16} /> Onayla & Stokları Güncelle
                      </button>
                    )}
                    <button
                      type="button"
                      className="vp-row-action danger"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Bu sayım kaydını silmek istiyor musun?",
                          )
                        ) {
                          deleteStockCount(activeSession.id);
                          setActionMsg("");
                        }
                      }}
                      title="Sayımı sil"
                      aria-label="Sayımı sil"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="vp-report-stats">
                  <div className="vp-report-stat">
                    <div className="vp-report-stat-top">
                      <span>Sayılan Kalem</span>
                      <div className="vp-report-stat-icon result">
                        <ClipboardCheck size={18} />
                      </div>
                    </div>
                    <strong>{reportStats.totalItems}</strong>
                    <small>{reportStats.matched} kalem birebir eşit</small>
                  </div>
                  <div className="vp-report-stat">
                    <div className="vp-report-stat-top">
                      <span>Sayım Fazlası</span>
                      <div className="vp-report-stat-icon income">
                        <ArrowUpRight size={18} />
                      </div>
                    </div>
                    <strong className="vp-finance-positive">
                      {reportStats.surplus}
                    </strong>
                    <small>Sistemden fazla çıkan</small>
                  </div>
                  <div className="vp-report-stat">
                    <div className="vp-report-stat-top">
                      <span>Sayım Eksiği</span>
                      <div className="vp-report-stat-icon expense">
                        <ArrowDownRight size={18} />
                      </div>
                    </div>
                    <strong className="vp-finance-negative">
                      {reportStats.shortage}
                    </strong>
                    <small>Sistemden eksik çıkan</small>
                  </div>
                  <div className="vp-report-stat">
                    <div className="vp-report-stat-top">
                      <span>Net Fark Maliyeti</span>
                      <div className="vp-report-stat-icon pending">
                        <Wallet size={18} />
                      </div>
                    </div>
                    <strong
                      className={
                        reportStats.netCostImpact >= 0
                          ? "vp-finance-positive"
                          : "vp-finance-negative"
                      }
                    >
                      {formatMoney(reportStats.netCostImpact, currency)}
                    </strong>
                    <small>
                      Satış etkisi:{" "}
                      {formatMoney(reportStats.netSaleImpact, currency)}
                    </small>
                  </div>
                </div>

                <div className="vp-customer-toolbar">
                  <label className="vp-customer-search">
                    <Search size={16} />
                    <input
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="Sayım listesinde ürün, SKU veya barkod ara..."
                    />
                    {itemSearch && (
                      <button
                        type="button"
                        onClick={() => setItemSearch("")}
                        aria-label="Aramayı temizle"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </label>
                </div>

                <div className="vp-table-scroll">
                  <table className="vp-data-table">
                    <thead>
                      <tr>
                        <th>Ürün</th>
                        <th>SKU / Barkod</th>
                        <th>Sistem Stoğu</th>
                        <th>Sayılan Stok</th>
                        <th>Fark</th>
                        <th>Maliyet Etkisi</th>
                        <th>Durum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.map((item) => (
                        <tr key={item.productId}>
                          <td>
                            <strong>{item.productName}</strong>
                          </td>
                          <td>
                            {item.sku || "—"}
                            {item.barcode ? ` / ${item.barcode}` : ""}
                          </td>
                          <td>{item.systemStock}</td>
                          <td>
                            {activeSession.status === "draft" ? (
                              <input
                                type="number"
                                min="0"
                                step="1"
                                className="vp-inv-count-input"
                                value={item.countedStock}
                                onChange={(e) =>
                                  handleCountedChange(
                                    item.productId,
                                    e.target.value,
                                  )
                                }
                              />
                            ) : (
                              <strong>{item.countedStock}</strong>
                            )}
                          </td>
                          <td>
                            <strong
                              className={
                                item.difference > 0
                                  ? "vp-finance-positive"
                                  : item.difference < 0
                                    ? "vp-finance-negative"
                                    : ""
                              }
                            >
                              {item.difference > 0
                                ? `+${item.difference}`
                                : item.difference}
                            </strong>
                          </td>
                          <td>
                            {formatMoney(
                              item.difference * item.unitCost,
                              currency,
                            )}
                          </td>
                          <td>
                            <span
                              className={`vp-stock-badge ${item.difference === 0
                                  ? "ok"
                                  : item.difference > 0
                                    ? "info"
                                    : "cancelled"
                                }`}
                            >
                              {getDifferenceStatusLabel(item.difference)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}