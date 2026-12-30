import {
  Activity,
  Bot,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Save,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAppData } from "../context/AppDataContext";
import {
  downloadCSV,
  downloadExcel,
  formatDateTime,
  formatMoney,
  getReorderSuggestion,
  movementSourceLabel,
  movementTypeLabel,
} from "./inventoryUtils";

const AUTOMATION_SOURCES = new Set(["sale", "sale_cancel", "stock_count"]);
const DAY_MS = 24 * 60 * 60 * 1000;

export default function InventoryAutomationTab() {
  const {
    activeBusiness,
    products,
    stockMovements,
    activeStockSettings,
    updateStockSettings,
  } = useAppData();

  const currency = activeBusiness?.currency || "TRY";
  const [operatorDraft, setOperatorDraft] = useState(
    activeStockSettings.operatorName,
  );
  const [savedNotice, setSavedNotice] = useState("");
  const [mountNow] = useState(() => Date.now());

  const automatedMovements = useMemo(
    () => stockMovements.filter((m) => AUTOMATION_SOURCES.has(m.source)),
    [stockMovements],
  );

  const autoReport = useMemo(() => {
    const today = new Date(mountNow).toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(mountNow - 7 * DAY_MS)
      .toISOString()
      .slice(0, 10);

    let todayCount = 0;
    let weekIn = 0;
    let weekOut = 0;
    let saleDeductedUnits = 0;
    let saleRestoredUnits = 0;

    for (const m of stockMovements) {
      if (m.status !== "active") continue;

      const dateStr = m.createdAt.slice(0, 10);
      if (dateStr === today) todayCount += 1;

      if (dateStr >= sevenDaysAgo) {
        if (m.type === "in") weekIn += m.quantity;
        else if (m.type === "out") weekOut += m.quantity;
      }

      if (m.source === "sale") saleDeductedUnits += m.quantity;
      else if (m.source === "sale_cancel") saleRestoredUnits += m.quantity;
    }

    let criticalCount = 0;
    let reorderNeededCount = 0;
    let reorderTotalCost = 0;

    for (const product of products) {
      if (product.stock <= product.minimumStock) {
        criticalCount += 1;
      }

      const suggestion = getReorderSuggestion(
        product,
        stockMovements,
        activeStockSettings.defaultReorderMultiplier,
      );

      if (suggestion.suggestedQty > 0) {
        reorderNeededCount += 1;
        reorderTotalCost += suggestion.estimatedCost;
      }
    }

    return {
      todayCount,
      weekIn,
      weekOut,
      saleDeductedUnits,
      saleRestoredUnits,
      criticalCount,
      reorderNeededCount,
      reorderTotalCost,
    };
  }, [
    mountNow,
    products,
    stockMovements,
    activeStockSettings.defaultReorderMultiplier,
  ]);

  const handleOperatorSave = () => {
    const name = operatorDraft.trim() || "Hesap sahibi";
    updateStockSettings({ operatorName: name });
    setOperatorDraft(name);
    setSavedNotice(`Aktif işlem kullanıcısı "${name}" olarak güncellendi.`);
  };

  const exportAutoSummary = (format: "csv" | "xlsx") => {
    const headers = ["Metrik", "Değer"];
    const rows: (string | number)[][] = [
      ["Bugünkü Hareket Sayısı", autoReport.todayCount],
      ["Son 7 Gün Toplam Giriş", autoReport.weekIn],
      ["Son 7 Gün Toplam Çıkış", autoReport.weekOut],
      ["Satıştan Otomatik Düşülen Adet", autoReport.saleDeductedUnits],
      ["İptal Satıştan Geri Eklenen Adet", autoReport.saleRestoredUnits],
      ["Kritik Stoktaki Ürün Sayısı", autoReport.criticalCount],
      ["Yeniden Sipariş Önerilen Ürün", autoReport.reorderNeededCount],
      [
        "Tahmini Yeniden Sipariş Maliyeti",
        formatMoney(autoReport.reorderTotalCost, currency),
      ],
    ];

    if (format === "csv") {
      downloadCSV("veripilot-otomatik-stok-raporu.csv", headers, rows);
    } else {
      downloadExcel("veripilot-otomatik-stok-raporu.xlsx", [
        { name: "Otomatik Özet Rapor", headers, rows },
      ]);
    }
  };

  return (
    <div className="vp-data-module">
      <div className="vp-settings-content-grid">
        <article className="vp-settings-card">
          <div className="vp-settings-card-heading">
            <div className="vp-settings-icon">
              <UserCheck size={20} />
            </div>
            <div>
              <h3>Kullanıcı / İşlem Kaydı Altyapısı</h3>
              <p>
                Tüm stok giriş, çıkış, transfer, düzeltme, iptal ve sayım
                işlemleri bu kullanıcı adıyla denetim kaydına yazılır.
              </p>
            </div>
          </div>

          <label className="vp-field">
            <span>Aktif İşlem Yapan Kullanıcı</span>
            <input
              value={operatorDraft}
              onChange={(e) => setOperatorDraft(e.target.value)}
              placeholder="Örn. Ahmet Yılmaz (Depo Sorumlusu)"
            />
          </label>

          <div className="vp-form-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="vp-primary-button"
              onClick={handleOperatorSave}
            >
              <Save size={16} /> Kullanıcıyı Güncelle
            </button>
          </div>

          {savedNotice && <p className="vp-settings-message">{savedNotice}</p>}
        </article>

        <article className="vp-settings-card">
          <div className="vp-settings-card-heading">
            <div className="vp-settings-icon">
              <Bot size={20} />
            </div>
            <div>
              <h3>Stok Otomasyon Kuralları</h3>
              <p>
                Satış, iptal ve kritik stok olaylarında otomatik çalışacak
                kuralları yönet.
              </p>
            </div>
          </div>

          <div className="vp-inv-toggle-list">
            <label className="vp-inv-toggle-row">
              <div>
                <strong>Satış gerçekleştiğinde stoktan otomatik düşme</strong>
                <small>
                  Tamamlanan ürünlü satışlarda stok miktarı otomatik azaltılır.
                </small>
              </div>
              <input
                type="checkbox"
                checked={activeStockSettings.autoDeductOnSale}
                onChange={(e) =>
                  updateStockSettings({ autoDeductOnSale: e.target.checked })
                }
              />
            </label>

            <label className="vp-inv-toggle-row">
              <div>
                <strong>İptal edilen satışta stoğun geri eklenmesi</strong>
                <small>
                  Satış iptal edildiğinde veya silindiğinde düşülen stok
                  otomatik iade edilir.
                </small>
              </div>
              <input
                type="checkbox"
                checked={activeStockSettings.autoRestoreOnSaleCancel}
                onChange={(e) =>
                  updateStockSettings({
                    autoRestoreOnSaleCancel: e.target.checked,
                  })
                }
              />
            </label>

            <label className="vp-inv-toggle-row">
              <div>
                <strong>Minimum stokta otomatik uyarı ve bildirim</strong>
                <small>
                  Stok minimum seviyeye düştüğünde veya tükendiğinde bildirim
                  üretir.
                </small>
              </div>
              <input
                type="checkbox"
                checked={activeStockSettings.autoAlertOnLowStock}
                onChange={(e) =>
                  updateStockSettings({
                    autoAlertOnLowStock: e.target.checked,
                  })
                }
              />
            </label>
          </div>

          <div className="vp-form-grid">
            <label className="vp-field">
              <span>SKT Uyarı Eşiği (Gün)</span>
              <input
                type="number"
                min="1"
                max="365"
                value={activeStockSettings.expiryWarningDays}
                onChange={(e) =>
                  updateStockSettings({
                    expiryWarningDays: Math.max(
                      1,
                      Number(e.target.value) || 30,
                    ),
                  })
                }
              />
            </label>
            <label className="vp-field">
              <span>Yeniden Sipariş Hedef Katsayısı</span>
              <input
                type="number"
                min="1"
                max="10"
                step="0.5"
                value={activeStockSettings.defaultReorderMultiplier}
                onChange={(e) =>
                  updateStockSettings({
                    defaultReorderMultiplier: Math.max(
                      1,
                      Number(e.target.value) || 2,
                    ),
                  })
                }
              />
            </label>
          </div>
        </article>
      </div>

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3 className="vp-heading-with-icon">
              <Sparkles size={18} /> Stok Hareketlerinden Otomatik Rapor
            </h3>
            <p>
              Stok hareketleri ve ürün seviyelerinden anlık olarak derlenen
              yönetici özeti.
            </p>
          </div>
          <div className="vp-row-actions">
            <button
              type="button"
              className="vp-secondary-button"
              onClick={() => exportAutoSummary("csv")}
            >
              <FileText size={16} /> CSV Özeti
            </button>
            <button
              type="button"
              className="vp-primary-button"
              onClick={() => exportAutoSummary("xlsx")}
            >
              <FileSpreadsheet size={16} /> Excel Özeti
            </button>
          </div>
        </div>

        <div className="vp-report-stats">
          <div className="vp-report-stat">
            <div className="vp-report-stat-top">
              <span>Bugünkü Hareketler</span>
              <div className="vp-report-stat-icon result">
                <CalendarClock size={18} />
              </div>
            </div>
            <strong>{autoReport.todayCount}</strong>
            <small>Bugün kaydedilen işlem</small>
          </div>
          <div className="vp-report-stat">
            <div className="vp-report-stat-top">
              <span>Son 7 Gün Giriş / Çıkış</span>
              <div className="vp-report-stat-icon income">
                <TrendingUp size={18} />
              </div>
            </div>
            <strong>
              +{autoReport.weekIn} / −{autoReport.weekOut}
            </strong>
            <small>Haftalık net: {autoReport.weekIn - autoReport.weekOut}</small>
          </div>
          <div className="vp-report-stat">
            <div className="vp-report-stat-top">
              <span>Satış Otomasyon Hacmi</span>
              <div className="vp-report-stat-icon expense">
                <Activity size={18} />
              </div>
            </div>
            <strong>
              −{autoReport.saleDeductedUnits} / +{autoReport.saleRestoredUnits}
            </strong>
            <small>Düşülen / İptalden iade edilen</small>
          </div>
          <div className="vp-report-stat">
            <div className="vp-report-stat-top">
              <span>Otomatik Sipariş İhtiyacı</span>
              <div className="vp-report-stat-icon pending">
                <ShoppingBag size={18} />
              </div>
            </div>
            <strong>{autoReport.reorderNeededCount} ürün</strong>
            <small>
              Tahmini maliyet:{" "}
              {formatMoney(autoReport.reorderTotalCost, currency)}
            </small>
          </div>
        </div>
      </div>

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3 className="vp-heading-with-icon">
              <CheckCircle2 size={18} /> Son Otomatik Stok İşlemleri
            </h3>
            <p>
              Satış düşümleri, iptal iadeleri ve sayım düzeltmesi hareketleri
            </p>
          </div>
          <span className="vp-table-count">
            {automatedMovements.length} kayıt
          </span>
        </div>

        {automatedMovements.length === 0 ? (
          <div className="vp-empty-state">
            <strong>Henüz otomatik stok hareketi oluşmadı</strong>
            <span>
              Satış Yönetimi&apos;nden bir ürün seçip satış tamamladığınızda
              veya iptal ettiğinizde kayıtlar burada otomatik listelenir.
            </span>
          </div>
        ) : (
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Tarih & Saat</th>
                  <th>Ürün</th>
                  <th>Tetikleyici</th>
                  <th>İşlem</th>
                  <th>Miktar</th>
                  <th>Stok Değişimi</th>
                  <th>Kullanıcı</th>
                  <th>Açıklama</th>
                </tr>
              </thead>
              <tbody>
                {automatedMovements.slice(0, 30).map((m) => (
                  <tr key={m.id}>
                    <td>{formatDateTime(m.createdAt)}</td>
                    <td>
                      <strong>{m.productName}</strong>
                    </td>
                    <td>
                      <span className="vp-stock-badge info">
                        {movementSourceLabel[m.source]}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`vp-stock-badge ${m.type === "in" ? "ok" : "low"
                          }`}
                      >
                        {movementTypeLabel[m.type]}
                      </span>
                    </td>
                    <td>
                      <strong>
                        {m.type === "in" ? "+" : "−"}
                        {m.quantity}
                      </strong>
                    </td>
                    <td>
                      {m.previousStock !== undefined &&
                        m.newStock !== undefined
                        ? `${m.previousStock} → ${m.newStock}`
                        : "—"}
                    </td>
                    <td>{m.performedBy}</td>
                    <td>{m.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}