import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  PackageCheck,
  PackageX,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAppData } from "../context/AppDataContext";
import {
  formatDateOnly,
  formatMoney,
  getExpiryStatus,
  getReorderSuggestion,
  getStockHealthStatus,
  stockHealthLabel,
} from "./inventoryUtils";

export default function InventoryAlertsTab() {
  const {
    activeBusiness,
    products,
    suppliers,
    warehouses,
    stockMovements,
    stockLots,
    activeStockSettings,
    addStockMovement,
  } = useAppData();

  const currency = activeBusiness?.currency || "TRY";
  const [replenishedMsg, setReplenishedMsg] = useState("");
  const [alertError, setAlertError] = useState("");

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers],
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );

  const {
    outOfStockCount,
    belowMinCount,
    atMinCount,
    criticalProducts,
    reorderRows,
    totalSuggestedCost,
  } = useMemo(() => {
    let outCount = 0;
    let belowCount = 0;
    let atCount = 0;
    const critical: typeof products = [];
    const rows: Array<{
      product: (typeof products)[number];
      suggestion: ReturnType<typeof getReorderSuggestion>;
    }> = [];
    let suggestedCost = 0;

    for (const product of products) {
      if (product.stock <= 0) {
        outCount += 1;
        critical.push(product);
      } else if (product.stock < product.minimumStock) {
        belowCount += 1;
        critical.push(product);
      } else if (product.stock === product.minimumStock) {
        atCount += 1;
        critical.push(product);
      }

      const suggestion = getReorderSuggestion(
        product,
        stockMovements,
        activeStockSettings.defaultReorderMultiplier,
      );

      if (product.stock <= product.minimumStock || suggestion.suggestedQty > 0) {
        rows.push({ product, suggestion });
        suggestedCost += suggestion.estimatedCost;
      }
    }

    critical.sort((a, b) => a.stock - b.stock);

    rows.sort((a, b) => {
      const aEmpty = a.product.stock <= 0;
      const bEmpty = b.product.stock <= 0;
      if (aEmpty !== bEmpty) return aEmpty ? -1 : 1;
      return b.suggestion.suggestedQty - a.suggestion.suggestedQty;
    });

    return {
      outOfStockCount: outCount,
      belowMinCount: belowCount,
      atMinCount: atCount,
      criticalProducts: critical,
      reorderRows: rows,
      totalSuggestedCost: suggestedCost,
    };
  }, [
    products,
    stockMovements,
    activeStockSettings.defaultReorderMultiplier,
  ]);

  const expiryAlerts = useMemo(
    () =>
      stockLots
        .filter((lot) => lot.quantity > 0 && Boolean(lot.expiryDate))
        .flatMap((lot) => {
          const expiry = getExpiryStatus(
            lot.expiryDate,
            activeStockSettings.expiryWarningDays,
          );
          if (expiry.status !== "expired" && expiry.status !== "expiring") {
            return [];
          }
          return [
            {
              lot,
              product: productMap.get(lot.productId),
              warehouse: warehouseMap.get(lot.warehouseId),
              expiry,
            },
          ];
        })
        .sort((a, b) => (a.expiry.daysLeft ?? 999) - (b.expiry.daysLeft ?? 999)),
    [
      stockLots,
      activeStockSettings.expiryWarningDays,
      productMap,
      warehouseMap,
    ],
  );

  const handleQuickReorder = (productId: string, qty: number, name: string) => {
    setAlertError("");
    setReplenishedMsg("");
    if (qty <= 0) return;
    try {
      addStockMovement(
        productId,
        "in",
        qty,
        "Otomatik yeniden sipariş önerisi ile stok girişi",
        { source: "manual" },
      );
      setReplenishedMsg(
        `${name} için +${qty} adet yeniden sipariş stok girişi kaydedildi.`,
      );
    } catch (err) {
      setAlertError(
        err instanceof Error ? err.message : "Stok girişi yapılamadı.",
      );
    }
  };

  return (
    <div className="vp-data-module">
      <div className="vp-report-stats">
        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Stok Tamamen Bitti</span>
            <div className="vp-report-stat-icon expense">
              <PackageX size={19} />
            </div>
          </div>
          <strong>{outOfStockCount}</strong>
          <small>Acil temin gereken ürün</small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Minimum Seviyenin Altı</span>
            <div className="vp-report-stat-icon pending">
              <AlertTriangle size={19} />
            </div>
          </div>
          <strong>{belowMinCount}</strong>
          <small>+{atMinCount} ürün tam minimum seviyede</small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>SKT Uyarısı (Lot)</span>
            <div className="vp-report-stat-icon result">
              <CalendarClock size={19} />
            </div>
          </div>
          <strong>{expiryAlerts.length}</strong>
          <small>Son {activeStockSettings.expiryWarningDays} gün / geçmiş</small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Tahmini Sipariş Bütçesi</span>
            <div className="vp-report-stat-icon income">
              <ShoppingBag size={19} />
            </div>
          </div>
          <strong>{formatMoney(totalSuggestedCost, currency)}</strong>
          <small>{reorderRows.length} ürün için öneri</small>
        </article>
      </div>

      {replenishedMsg && (
        <div className="vp-import-alert success">
          <CheckCircle2 size={18} />
          <span>{replenishedMsg}</span>
        </div>
      )}
      {alertError && (
        <div className="vp-import-alert error">
          <AlertTriangle size={18} />
          <span>{alertError}</span>
        </div>
      )}

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3>Kritik Stok Uyarıları & Yeniden Sipariş Önerileri</h3>
            <p>
              Minimum stok seviyesi ve son 30 günlük çıkış hızına göre otomatik
              hesaplanan sipariş miktarları.
            </p>
          </div>
          <span className="vp-table-count">{reorderRows.length} öneri</span>
        </div>

        {reorderRows.length === 0 ? (
          <div className="vp-empty-state">
            <div className="vp-empty-icon">
              <PackageCheck size={23} />
            </div>
            <strong>Tüm ürün stokları sağlıklı görünüyor</strong>
            <span>
              Minimum stok seviyesinin altına düşen veya stoğu tükenen ürün
              bulunmuyor.
            </span>
          </div>
        ) : (
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Durum</th>
                  <th>Mevcut / Min</th>
                  <th>Son 30g Çıkış</th>
                  <th>Hedef Stok</th>
                  <th>Önerilen Sipariş</th>
                  <th>Tahmini Maliyet</th>
                  <th>Tedarikçi</th>
                  <th>Hızlı İşlem</th>
                </tr>
              </thead>
              <tbody>
                {reorderRows.map(({ product, suggestion }) => {
                  const health = getStockHealthStatus(product);
                  const supplier = product.supplierId
                    ? supplierMap.get(product.supplierId)
                    : undefined;
                  return (
                    <tr key={product.id}>
                      <td>
                        <strong>{product.name}</strong>
                        <span className="vp-table-subtext">
                          {product.sku || "SKU yok"} ·{" "}
                          {product.category || "Kategorisiz"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`vp-stock-badge ${health === "empty"
                              ? "cancelled"
                              : health === "normal"
                                ? "ok"
                                : "low"
                            }`}
                        >
                          {stockHealthLabel[health]}
                        </span>
                      </td>
                      <td>
                        <strong>{product.stock}</strong> / {product.minimumStock}
                      </td>
                      <td>{suggestion.recentOut30Days}</td>
                      <td>{suggestion.targetStock}</td>
                      <td>
                        <strong className="vp-finance-positive">
                          +{suggestion.suggestedQty} {product.unit || "Adet"}
                        </strong>
                      </td>
                      <td>{formatMoney(suggestion.estimatedCost, currency)}</td>
                      <td>{supplier?.name || "Belirtilmedi"}</td>
                      <td>
                        {suggestion.suggestedQty > 0 ? (
                          <button
                            type="button"
                            className="vp-secondary-button"
                            onClick={() =>
                              handleQuickReorder(
                                product.id,
                                suggestion.suggestedQty,
                                product.name,
                              )
                            }
                          >
                            <RefreshCw size={14} /> +{suggestion.suggestedQty}{" "}
                            Giriş Yap
                          </button>
                        ) : (
                          <span className="vp-table-subtext">Yeterli</span>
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

      {criticalProducts.length > 0 && (
        <div className="vp-table-panel">
          <div className="vp-table-heading">
            <div>
              <h3>Aktif Kritik Stok Listesi</h3>
              <p>
                Stok sıfır olan veya minimum stok seviyesinde/altında kalan ürünler
              </p>
            </div>
            <span className="vp-table-count">{criticalProducts.length} ürün</span>
          </div>
          <div className="vp-inv-alert-cards">
            {criticalProducts.map((p) => {
              const isEmpty = p.stock <= 0;
              return (
                <div
                  key={p.id}
                  className={`vp-inv-alert-card ${isEmpty ? "danger" : "warning"}`}
                >
                  <div>
                    <strong>{p.name}</strong>
                    <span>
                      {isEmpty
                        ? "Stok tamamen tükendi!"
                        : `Mevcut: ${p.stock} · Minimum: ${p.minimumStock}`}
                    </span>
                  </div>
                  <span
                    className={`vp-stock-badge ${isEmpty ? "cancelled" : "low"}`}
                  >
                    {isEmpty ? "Tükendi" : "Kritik"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {expiryAlerts.length > 0 && (
        <div className="vp-table-panel">
          <div className="vp-table-heading">
            <div>
              <h3>Son Kullanma Tarihi (SKT) Yaklaşan / Geçen Partiler</h3>
              <p>Öncelikli tüketilmesi veya imha/iade edilmesi gereken lotlar</p>
            </div>
            <span className="vp-table-count">{expiryAlerts.length} parti</span>
          </div>
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Lot / Parti</th>
                  <th>Depo</th>
                  <th>Miktar</th>
                  <th>SKT</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {expiryAlerts.map(({ lot, product, warehouse, expiry }) => (
                  <tr key={lot.id}>
                    <td>
                      <strong>{product?.name || "Silinmiş ürün"}</strong>
                    </td>
                    <td>{lot.lotNumber || lot.serialNumber || "—"}</td>
                    <td>{warehouse?.name || "—"}</td>
                    <td>{lot.quantity}</td>
                    <td>{formatDateOnly(lot.expiryDate)}</td>
                    <td>
                      <span
                        className={`vp-stock-badge ${expiry.status === "expired" ? "cancelled" : "low"
                          }`}
                      >
                        {expiry.label}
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
  );
}