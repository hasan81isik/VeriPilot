import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  Building2,
  CalendarClock,
  Copy,
  Layers,
  Minus,
  Package,
  Pencil,
  Plus,
  TrendingUp,
  Warehouse as WarehouseIcon,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  Product,
  StockLot,
  StockMovement,
  Supplier,
  Warehouse,
} from "../context/AppDataContext";
import {
  formatDateOnly,
  formatDateTime,
  formatMoney,
  getExpiryStatus,
  getReorderSuggestion,
  getStockHealthStatus,
  movementSourceLabel,
  movementTypeLabel,
  stockHealthLabel,
} from "./inventoryUtils";

type ProductDetailModalProps = {
  product: Product;
  currency: string;
  warehouses: Warehouse[];
  suppliers: Supplier[];
  movements: StockMovement[];
  lots: StockLot[];
  expiryWarningDays: number;
  reorderMultiplier: number;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onMovement: (product: Product, type: "in" | "out") => void;
  onTransfer: (product: Product) => void;
};

export default function ProductDetailModal({
  product,
  currency,
  warehouses,
  suppliers,
  movements,
  lots,
  expiryWarningDays,
  reorderMultiplier,
  onClose,
  onEdit,
  onMovement,
  onTransfer,
}: ProductDetailModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [onClose]);

  const warehouseMap = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses],
  );

  const supplier = useMemo(
    () =>
      product.supplierId
        ? suppliers.find((s) => s.id === product.supplierId)
        : undefined,
    [suppliers, product.supplierId],
  );

  const { productMovements, totalIn, totalOut } = useMemo(() => {
    const filtered: StockMovement[] = [];
    let inSum = 0;
    let outSum = 0;

    for (const m of movements) {
      if (m.productId !== product.id) continue;
      filtered.push(m);
      if (m.status === "active") {
        if (m.type === "in") inSum += m.quantity;
        else if (m.type === "out") outSum += m.quantity;
      }
    }

    return {
      productMovements: filtered,
      totalIn: inSum,
      totalOut: outSum,
    };
  }, [movements, product.id]);

  const productLots = useMemo(
    () => lots.filter((l) => l.productId === product.id && l.quantity > 0),
    [lots, product.id],
  );

  const reorder = useMemo(
    () => getReorderSuggestion(product, movements, reorderMultiplier),
    [product, movements, reorderMultiplier],
  );

  const health = getStockHealthStatus(product);
  const unitLabel = product.unit || "Adet";
  const unitProfit = product.salePrice - product.purchasePrice;
  const marginPercent =
    product.salePrice > 0 ? (unitProfit / product.salePrice) * 100 : 0;
  const totalCost = product.stock * product.purchasePrice;
  const totalSaleValue = product.stock * product.salePrice;
  const totalProfitPotential = product.stock * unitProfit;

  const copyBarcodeOrSku = () => {
    const val = product.barcode || product.sku;
    if (!val || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(val);
    setCopiedCode(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      className="vp-customer-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} ürün detayları`}
      onClick={onClose}
    >
      <div
        className="vp-inv-detail-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="vp-customer-detail-header">
          <div className="vp-customer-detail-avatar">
            <Package size={22} />
          </div>
          <div className="vp-customer-detail-title">
            <span>ÜRÜN DETAY EKRANI</span>
            <h3>{product.name}</h3>
            <p>
              {product.category || "Kategorisiz"} · SKU: {product.sku || "—"}
              {product.barcode ? ` · Barkod: ${product.barcode}` : ""}
            </p>
          </div>
          <div className="vp-inv-detail-header-right">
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
            <button
              type="button"
              className="vp-crm-modal-close"
              onClick={onClose}
              aria-label="Detay ekranını kapat"
              title="Kapat"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="vp-inv-detail-scroll">
          <div className="vp-inv-detail-kpis">
            <div className="vp-inv-detail-kpi">
              <span>Mevcut Stok</span>
              <strong>
                {product.stock} {unitLabel}
              </strong>
              <small>Min: {product.minimumStock}</small>
            </div>
            <div className="vp-inv-detail-kpi">
              <span>Alış / Satış</span>
              <strong>
                {formatMoney(product.purchasePrice, currency)} /{" "}
                {formatMoney(product.salePrice, currency)}
              </strong>
              <small>
                Birim kâr: {formatMoney(unitProfit, currency)} (%
                {marginPercent.toFixed(1)})
              </small>
            </div>
            <div className="vp-inv-detail-kpi">
              <span>Toplam Maliyet</span>
              <strong>{formatMoney(totalCost, currency)}</strong>
              <small>Satış değeri: {formatMoney(totalSaleValue, currency)}</small>
            </div>
            <div className="vp-inv-detail-kpi">
              <span>Kâr Potansiyeli</span>
              <strong
                className={
                  totalProfitPotential >= 0
                    ? "vp-finance-positive"
                    : "vp-finance-negative"
                }
              >
                {formatMoney(totalProfitPotential, currency)}
              </strong>
              <small>
                Giriş: +{totalIn} · Çıkış: −{totalOut}
              </small>
            </div>
          </div>

          <div className="vp-inv-detail-meta-grid">
            <div className="vp-customer-detail-item">
              <div className="vp-customer-detail-icon">
                <Barcode size={16} />
              </div>
              <div>
                <small>Barkod & SKU</small>
                <div className="vp-inv-inline-copy">
                  <strong>
                    {product.barcode || "Barkod yok"} / {product.sku || "SKU yok"}
                  </strong>
                  {(product.barcode || product.sku) && (
                    <button
                      type="button"
                      className="vp-inv-mini-btn"
                      onClick={copyBarcodeOrSku}
                      title="Kodu kopyala"
                    >
                      <Copy size={12} />
                      {copiedCode ? "Kopyalandı" : "Kopyala"}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="vp-customer-detail-item">
              <div className="vp-customer-detail-icon">
                <Building2 size={16} />
              </div>
              <div>
                <small>Tedarikçi</small>
                <strong>
                  {supplier
                    ? `${supplier.name}${supplier.phone ? ` (${supplier.phone})` : ""}`
                    : "Tedarikçi atanmadı"}
                </strong>
              </div>
            </div>

            <div className="vp-customer-detail-item">
              <div className="vp-customer-detail-icon">
                <TrendingUp size={16} />
              </div>
              <div>
                <small>Yeniden Sipariş Önerisi</small>
                <strong>
                  {reorder.suggestedQty > 0
                    ? `${reorder.suggestedQty} ${unitLabel} öneriliyor (Hedef: ${reorder.targetStock})`
                    : `Stok yeterli (Hedef: ${reorder.targetStock})`}
                </strong>
              </div>
            </div>

            <div className="vp-customer-detail-item">
              <div className="vp-customer-detail-icon">
                <CalendarClock size={16} />
              </div>
              <div>
                <small>Oluşturulma & Son 30 Gün Çıkış</small>
                <strong>
                  {formatDateOnly(product.createdAt)} · Son 30 gün:{" "}
                  {reorder.recentOut30Days} {unitLabel}
                </strong>
              </div>
            </div>

            {product.description && (
              <div className="vp-customer-notes">
                <strong>Ürün Açıklaması</strong>
                <p>{product.description}</p>
              </div>
            )}
          </div>

          <div className="vp-inv-detail-section">
            <h4>
              <WarehouseIcon size={15} /> Depo Bazlı Stok Dağılımı
            </h4>
            <div className="vp-inv-warehouse-chips">
              {warehouses.map((wh) => {
                const qty = product.warehouseStocks?.[wh.id] || 0;
                return (
                  <div key={wh.id} className="vp-inv-warehouse-chip">
                    <span>
                      {wh.name} ({wh.code})
                    </span>
                    <strong>
                      {qty} {unitLabel}
                    </strong>
                  </div>
                );
              })}
            </div>
          </div>

          {productLots.length > 0 && (
            <div className="vp-inv-detail-section">
              <h4>
                <Layers size={15} /> Parti / Lot, Seri No ve SKT Kayıtları
              </h4>
              <div className="vp-table-scroll">
                <table className="vp-data-table">
                  <thead>
                    <tr>
                      <th>Lot / Parti</th>
                      <th>Seri No</th>
                      <th>Depo</th>
                      <th>Miktar</th>
                      <th>SKT</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productLots.map((lot) => {
                      const wh = warehouseMap.get(lot.warehouseId);
                      const exp = getExpiryStatus(
                        lot.expiryDate,
                        expiryWarningDays,
                      );
                      return (
                        <tr key={lot.id}>
                          <td>
                            <strong>{lot.lotNumber || "—"}</strong>
                          </td>
                          <td>{lot.serialNumber || "—"}</td>
                          <td>{wh?.name || "—"}</td>
                          <td>{lot.quantity}</td>
                          <td>
                            {lot.expiryDate
                              ? formatDateOnly(lot.expiryDate)
                              : "—"}
                          </td>
                          <td>
                            <span
                              className={`vp-stock-badge ${exp.status === "expired"
                                  ? "cancelled"
                                  : exp.status === "expiring"
                                    ? "low"
                                    : "ok"
                                }`}
                            >
                              {exp.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="vp-inv-detail-section">
            <h4>
              <AlertTriangle size={15} /> Ürün Hareket Geçmişi (
              {productMovements.length})
            </h4>
            {productMovements.length === 0 ? (
              <p className="vp-settings-note">
                Bu ürün için henüz stok hareketi kaydedilmemiş.
              </p>
            ) : (
              <div className="vp-table-scroll">
                <table className="vp-data-table">
                  <thead>
                    <tr>
                      <th>Tarih & Saat</th>
                      <th>Tür</th>
                      <th>Kaynak</th>
                      <th>Miktar</th>
                      <th>Depo</th>
                      <th>İşlem Yapan</th>
                      <th>Açıklama</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productMovements.slice(0, 25).map((m) => {
                      const wh = m.warehouseId
                        ? warehouseMap.get(m.warehouseId)
                        : undefined;
                      const toWh = m.toWarehouseId
                        ? warehouseMap.get(m.toWarehouseId)
                        : undefined;
                      return (
                        <tr
                          key={m.id}
                          className={
                            m.status === "cancelled"
                              ? "vp-inv-row-cancelled"
                              : ""
                          }
                        >
                          <td>{formatDateTime(m.createdAt)}</td>
                          <td>
                            <span
                              className={`vp-stock-badge ${m.type === "in"
                                  ? "ok"
                                  : m.type === "out"
                                    ? "low"
                                    : "info"
                                }`}
                            >
                              {movementTypeLabel[m.type]}
                            </span>
                          </td>
                          <td>{movementSourceLabel[m.source || "manual"]}</td>
                          <td>
                            <strong>
                              {m.type === "in"
                                ? "+"
                                : m.type === "out"
                                  ? "−"
                                  : "⇄"}
                              {m.quantity}
                            </strong>
                          </td>
                          <td>
                            {m.type === "transfer"
                              ? `${wh?.name || "?"} → ${toWh?.name || "?"}`
                              : wh?.name || "—"}
                          </td>
                          <td>{m.performedBy || "Hesap sahibi"}</td>
                          <td>{m.note || "—"}</td>
                          <td>
                            <span
                              className={`vp-stock-badge ${m.status === "cancelled" ? "cancelled" : "ok"
                                }`}
                            >
                              {m.status === "cancelled" ? "İptal" : "Aktif"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="vp-customer-detail-actions">
          <button
            type="button"
            className="vp-secondary-button"
            onClick={() => {
              onClose();
              onMovement(product, "in");
            }}
          >
            <Plus size={16} /> Stok Girişi
          </button>
          <button
            type="button"
            className="vp-secondary-button"
            onClick={() => {
              onClose();
              onMovement(product, "out");
            }}
          >
            <Minus size={16} /> Stok Çıkışı
          </button>
          {warehouses.length > 1 && (
            <button
              type="button"
              className="vp-secondary-button"
              onClick={() => {
                onClose();
                onTransfer(product);
              }}
            >
              <ArrowLeftRight size={16} /> Transfer
            </button>
          )}
          <button
            type="button"
            className="vp-primary-button"
            onClick={() => {
              onClose();
              onEdit(product);
            }}
          >
            <Pencil size={16} /> Düzenle
          </button>
        </div>
      </div>
    </div>
  );
}