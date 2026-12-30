import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Download,
  FileSpreadsheet,
  PieChart as PieChartIcon,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppData } from "../context/AppDataContext";
import { downloadCSV, downloadExcel, formatMoney } from "./inventoryUtils";

type ReportPreset = "today" | "7days" | "30days" | "month" | "all" | "custom";
type Granularity = "daily" | "weekly" | "monthly";

const CHART_PALETTE = [
  "#269fba",
  "#278567",
  "#d99a32",
  "#6e66d6",
  "#c16a68",
  "#2f85d1",
  "#18a879",
];

const REPORT_PRESETS: ReadonlyArray<{ key: ReportPreset; label: string }> = [
  { key: "today", label: "Bugün" },
  { key: "7days", label: "Son 7 gün" },
  { key: "30days", label: "Son 30 gün" },
  { key: "month", label: "Bu ay" },
  { key: "all", label: "Tüm zamanlar" },
  { key: "custom", label: "Özel" },
];

const GRANULARITY_OPTIONS: ReadonlyArray<{ key: Granularity; label: string }> = [
  { key: "daily", label: "Günlük" },
  { key: "weekly", label: "Haftalık" },
  { key: "monthly", label: "Aylık" },
];

const TOOLTIP_STYLE = {
  borderRadius: 10,
  border: "1px solid var(--vp-border, #e5e7eb)",
  background: "var(--vp-card, #ffffff)",
  color: "var(--vp-text, #202236)",
} as const;

const toLocalDateStr = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const getDaysAgoStr = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toLocalDateStr(d);
};

const getWeekKey = (dateStr: string): string => {
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return toLocalDateStr(date);
};

export default function InventoryAnalyticsTab() {
  const { activeBusiness, products, stockMovements } = useAppData();
  const currency = activeBusiness?.currency || "TRY";

  const [preset, setPreset] = useState<ReportPreset>("30days");
  const [granularity, setGranularity] = useState<Granularity>("daily");
  const [customStart, setCustomStart] = useState(() => getDaysAgoStr(29));
  const [customEnd, setCustomEnd] = useState(() => toLocalDateStr(new Date()));

  const { startDate, endDate } = useMemo(() => {
    const now = new Date();
    const end = toLocalDateStr(now);

    switch (preset) {
      case "custom":
        return { startDate: customStart || end, endDate: customEnd || end };
      case "today":
        return { startDate: end, endDate: end };
      case "7days":
        return { startDate: getDaysAgoStr(6), endDate: end };
      case "month":
        return {
          startDate: toLocalDateStr(
            new Date(now.getFullYear(), now.getMonth(), 1),
          ),
          endDate: end,
        };
      case "all": {
        let earliest = "";
        for (const m of stockMovements) {
          const d = m.createdAt.slice(0, 10);
          if (d && (!earliest || d < earliest)) earliest = d;
        }
        return { startDate: earliest || end, endDate: end };
      }
      case "30days":
      default:
        return { startDate: getDaysAgoStr(29), endDate: end };
    }
  }, [preset, customStart, customEnd, stockMovements]);

  const activeMovements = useMemo(
    () =>
      stockMovements.filter((m) => {
        if (m.status === "cancelled") return false;
        const d = m.createdAt.slice(0, 10);
        return d >= startDate && d <= endDate;
      }),
    [stockMovements, startDate, endDate],
  );

  const { portfolioStats, categoryBreakdown, productProfitRows } = useMemo(() => {
    let totalCost = 0;
    let totalSaleValue = 0;

    const categoryMap = new Map<
      string,
      {
        name: string;
        productCount: number;
        totalUnits: number;
        totalCost: number;
        totalSale: number;
        profitPotential: number;
      }
    >();

    const profitRows: {
      product: (typeof products)[number];
      unitProfit: number;
      margin: number;
      totalCost: number;
      totalSale: number;
      totalProfit: number;
    }[] = [];

    for (const p of products) {
      const unitProfit = p.salePrice - p.purchasePrice;
      const margin = p.salePrice > 0 ? (unitProfit / p.salePrice) * 100 : 0;
      const rowCost = p.stock * p.purchasePrice;
      const rowSale = p.stock * p.salePrice;
      const rowProfit = p.stock * unitProfit;

      totalCost += rowCost;
      totalSaleValue += rowSale;

      const catName = p.category.trim() || "Kategorisiz";
      const catEntry = categoryMap.get(catName) || {
        name: catName,
        productCount: 0,
        totalUnits: 0,
        totalCost: 0,
        totalSale: 0,
        profitPotential: 0,
      };
      catEntry.productCount += 1;
      catEntry.totalUnits += p.stock;
      catEntry.totalCost += rowCost;
      catEntry.totalSale += rowSale;
      catEntry.profitPotential += rowProfit;
      categoryMap.set(catName, catEntry);

      profitRows.push({
        product: p,
        unitProfit,
        margin,
        totalCost: rowCost,
        totalSale: rowSale,
        totalProfit: rowProfit,
      });
    }

    profitRows.sort((a, b) => b.totalProfit - a.totalProfit);

    const totalProfitPotential = totalSaleValue - totalCost;
    const marginPercent =
      totalSaleValue > 0 ? (totalProfitPotential / totalSaleValue) * 100 : 0;

    return {
      portfolioStats: {
        totalCost,
        totalSaleValue,
        totalProfitPotential,
        marginPercent,
      },
      categoryBreakdown: Array.from(categoryMap.values()).sort(
        (a, b) => b.totalCost - a.totalCost,
      ),
      productProfitRows: profitRows,
    };
  }, [products]);

  const {
    movementChartData,
    topIncoming,
    topOutgoing,
    periodInTotal,
    periodOutTotal,
  } = useMemo(() => {
    const grouped = new Map<
      string,
      { label: string; incoming: number; outgoing: number; sortKey: string }
    >();
    const incomingMap = new Map<
      string,
      { name: string; qty: number; count: number }
    >();
    const outgoingMap = new Map<
      string,
      { name: string; qty: number; count: number }
    >();

    let inTotal = 0;
    let outTotal = 0;

    for (const m of activeMovements) {
      if (m.type === "transfer") continue;

      const rawDate = m.createdAt.slice(0, 10);
      let key = rawDate;
      let label: string;

      if (granularity === "monthly") {
        key = rawDate.slice(0, 7);
        const [y, mo] = key.split("-");
        label = `${mo}/${y}`;
      } else if (granularity === "weekly") {
        key = getWeekKey(rawDate);
        const [, mo, d] = key.split("-");
        label = `${d}.${mo} hf`;
      } else {
        const [, mo, d] = rawDate.split("-");
        label = `${d}.${mo}`;
      }

      const chartEntry = grouped.get(key) || {
        label,
        incoming: 0,
        outgoing: 0,
        sortKey: key,
      };

      if (m.type === "in") {
        chartEntry.incoming += m.quantity;
        inTotal += m.quantity;

        const topEntry = incomingMap.get(m.productId) || {
          name: m.productName,
          qty: 0,
          count: 0,
        };
        topEntry.qty += m.quantity;
        topEntry.count += 1;
        incomingMap.set(m.productId, topEntry);
      } else if (m.type === "out") {
        chartEntry.outgoing += m.quantity;
        outTotal += m.quantity;

        const topEntry = outgoingMap.get(m.productId) || {
          name: m.productName,
          qty: 0,
          count: 0,
        };
        topEntry.qty += m.quantity;
        topEntry.count += 1;
        outgoingMap.set(m.productId, topEntry);
      }

      grouped.set(key, chartEntry);
    }

    return {
      movementChartData: Array.from(grouped.values()).sort((a, b) =>
        a.sortKey.localeCompare(b.sortKey),
      ),
      topIncoming: Array.from(incomingMap.values())
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5),
      topOutgoing: Array.from(outgoingMap.values())
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5),
      periodInTotal: inTotal,
      periodOutTotal: outTotal,
    };
  }, [activeMovements, granularity]);

  const profitExportRows = useMemo(
    () =>
      productProfitRows.map((r) => [
        r.product.name,
        r.product.sku,
        r.product.barcode || "",
        r.product.category || "Kategorisiz",
        r.product.stock,
        r.product.purchasePrice,
        r.product.salePrice,
        r.unitProfit,
        Number(r.margin.toFixed(1)),
        r.totalCost,
        r.totalSale,
        r.totalProfit,
      ]),
    [productProfitRows],
  );

  const handleExportCsv = () => {
    downloadCSV(
      `veripilot-stok-analiz-${startDate}-${endDate}.csv`,
      [
        "Ürün Adı",
        "SKU",
        "Barkod",
        "Kategori",
        "Mevcut Stok",
        "Alış Fiyatı",
        "Satış Fiyatı",
        "Birim Kâr",
        "Kâr Marjı (%)",
        "Toplam Stok Maliyeti",
        "Potansiyel Satış Değeri",
        "Toplam Kâr Potansiyeli",
      ],
      profitExportRows,
    );
  };

  const handleExportExcel = () => {
    downloadExcel(`veripilot-stok-raporu-${startDate}-${endDate}.xlsx`, [
      {
        name: "Kâr & Değer Analizi",
        headers: [
          "Ürün Adı",
          "SKU",
          "Barkod",
          "Kategori",
          "Stok",
          "Alış Fiyatı",
          "Satış Fiyatı",
          "Birim Kâr",
          "Kâr Marjı (%)",
          "Stok Maliyeti",
          "Satış Değeri",
          "Kâr Potansiyeli",
        ],
        rows: profitExportRows,
      },
      {
        name: "Kategori Dağılımı",
        headers: [
          "Kategori",
          "Ürün Çeşidi",
          "Toplam Adet",
          "Stok Maliyeti",
          "Satış Değeri",
          "Kâr Potansiyeli",
        ],
        rows: categoryBreakdown.map((c) => [
          c.name,
          c.productCount,
          c.totalUnits,
          c.totalCost,
          c.totalSale,
          c.profitPotential,
        ]),
      },
      {
        name: "Dönem Hareket Özeti",
        headers: ["Dönem", "Toplam Giriş", "Toplam Çıkış", "Net Değişim"],
        rows: movementChartData.map((d) => [
          d.label,
          d.incoming,
          d.outgoing,
          d.incoming - d.outgoing,
        ]),
      },
      {
        name: "En Çok Giriş-Çıkış",
        headers: ["Tür", "Ürün", "Miktar", "İşlem Sayısı"],
        rows: [
          ...topIncoming.map((item) => [
            "En Çok Giriş",
            item.name,
            item.qty,
            item.count,
          ]),
          ...topOutgoing.map((item) => [
            "En Çok Çıkış",
            item.name,
            item.qty,
            item.count,
          ]),
        ],
      },
    ]);
  };

  return (
    <div className="vp-data-module">
      <div className="vp-report-filter">
        <div className="vp-report-filter-label">
          <CalendarDays size={17} />
          <span>Tarih Aralığı & Rapor Periyodu</span>
        </div>

        <div className="vp-report-range-options">
          {REPORT_PRESETS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`vp-report-range ${preset === key ? "active" : ""}`}
              onClick={() => setPreset(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {preset === "custom" && (
          <div className="vp-inv-date-inputs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
            <span>—</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        )}

        <div className="vp-report-actions" style={{ marginLeft: "auto" }}>
          <button
            type="button"
            className="vp-secondary-button"
            onClick={handleExportCsv}
          >
            <Download size={15} /> CSV İndir
          </button>
          <button
            type="button"
            className="vp-primary-button"
            onClick={handleExportExcel}
          >
            <FileSpreadsheet size={15} /> Excel (.xlsx) İndir
          </button>
        </div>
      </div>

      <div className="vp-report-stats">
        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Toplam Stok Maliyeti</span>
            <div className="vp-report-stat-icon expense">
              <Wallet size={19} />
            </div>
          </div>
          <strong>{formatMoney(portfolioStats.totalCost, currency)}</strong>
          <small>{products.length} ürün çeşidi</small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Potansiyel Satış Değeri</span>
            <div className="vp-report-stat-icon result">
              <TrendingUp size={19} />
            </div>
          </div>
          <strong>{formatMoney(portfolioStats.totalSaleValue, currency)}</strong>
          <small>Mevcut tüm stokların satış toplamı</small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Toplam Kâr Potansiyeli</span>
            <div className="vp-report-stat-icon income">
              <TrendingUp size={19} />
            </div>
          </div>
          <strong className="vp-finance-positive">
            {formatMoney(portfolioStats.totalProfitPotential, currency)}
          </strong>
          <small>
            Ortalama brüt marj: %{portfolioStats.marginPercent.toFixed(1)}
          </small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Dönem Stok Hareketi</span>
            <div className="vp-report-stat-icon pending">
              <BarChart3 size={19} />
            </div>
          </div>
          <strong>
            +{periodInTotal} / −{periodOutTotal}
          </strong>
          <small>{activeMovements.length} aktif hareket</small>
        </article>
      </div>

      <div className="vp-report-grid">
        <article className="vp-report-panel">
          <div className="vp-report-panel-heading">
            <div>
              <h3>Günlük / Haftalık / Aylık Stok Hareket Raporu</h3>
              <p>Seçili dönemdeki stok giriş ve çıkış trendi</p>
            </div>
            <div className="vp-report-range-options">
              {GRANULARITY_OPTIONS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  className={`vp-report-range ${granularity === key ? "active" : ""
                    }`}
                  onClick={() => setGranularity(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {movementChartData.length === 0 ? (
            <div className="vp-report-empty">
              <BarChart3 size={26} />
              <strong>Seçilen dönemde stok hareketi yok</strong>
              <span>
                Stok giriş veya çıkışı yaptıkça dönem grafiği otomatik oluşur.
              </span>
            </div>
          ) : (
            <div className="vp-report-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={movementChartData} barGap={4}>
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="incoming"
                    name="Stok Girişi"
                    fill="#278567"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="outgoing"
                    name="Stok Çıkışı"
                    fill="#c16a68"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="vp-report-panel">
          <div className="vp-report-panel-heading">
            <div>
              <h3>Kategori Bazında Stok Dağılımı</h3>
              <p>Kategorilere göre stok maliyeti ve adet payı</p>
            </div>
            <PieChartIcon size={19} />
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="vp-report-empty compact">
              <PieChartIcon size={24} />
              <strong>Kategori verisi bulunmuyor</strong>
              <span>Ürün eklediğinde kategori dağılımı burada gösterilir.</span>
            </div>
          ) : (
            <>
              <div className="vp-report-pie">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="totalCost"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={74}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatMoney(Number(value), currency)}
                      contentStyle={TOOLTIP_STYLE}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="vp-report-category-list">
                {categoryBreakdown.map((cat, idx) => (
                  <div key={cat.name} className="vp-report-category-row">
                    <span className="vp-inv-cat-legend">
                      <i
                        style={{
                          background: CHART_PALETTE[idx % CHART_PALETTE.length],
                        }}
                      />
                      {cat.name} ({cat.totalUnits} adet)
                    </span>
                    <strong>{formatMoney(cat.totalCost, currency)}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </article>
      </div>

      <div className="vp-report-grid">
        <article className="vp-report-panel">
          <div className="vp-report-panel-heading">
            <div>
              <h3>En Çok Stok Girişi Yapılan Ürünler</h3>
              <p>Seçilen dönemde en yüksek giriş adedine sahip ilk 5 ürün</p>
            </div>
            <ArrowDownLeft size={19} color="#278567" />
          </div>
          {topIncoming.length === 0 ? (
            <div className="vp-report-empty compact">
              <strong>Bu dönemde giriş hareketi yok</strong>
            </div>
          ) : (
            <div className="vp-report-customer-list">
              {topIncoming.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="vp-report-customer-row"
                >
                  <div className="vp-report-customer-rank">{idx + 1}</div>
                  <div className="vp-report-customer-info">
                    <strong>{item.name}</strong>
                    <span>{item.count} giriş işlemi</span>
                  </div>
                  <strong className="vp-finance-positive">+{item.qty}</strong>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="vp-report-panel">
          <div className="vp-report-panel-heading">
            <div>
              <h3>En Çok Stok Çıkışı Yapılan Ürünler</h3>
              <p>Seçilen dönemde en yüksek çıkış adedine sahip ilk 5 ürün</p>
            </div>
            <ArrowUpRight size={19} color="#c16a68" />
          </div>
          {topOutgoing.length === 0 ? (
            <div className="vp-report-empty compact">
              <strong>Bu dönemde çıkış hareketi yok</strong>
            </div>
          ) : (
            <div className="vp-report-customer-list">
              {topOutgoing.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="vp-report-customer-row"
                >
                  <div className="vp-report-customer-rank">{idx + 1}</div>
                  <div className="vp-report-customer-info">
                    <strong>{item.name}</strong>
                    <span>{item.count} çıkış işlemi</span>
                  </div>
                  <strong className="vp-finance-negative">−{item.qty}</strong>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3>Ürün Bazında Kâr Potansiyeli Analizi</h3>
            <p>
              Her ürün için birim kâr, marj oranı, toplam maliyet ve satıştan
              beklenen kâr potansiyeli
            </p>
          </div>
          <span className="vp-table-count">{productProfitRows.length} ürün</span>
        </div>

        {productProfitRows.length === 0 ? (
          <div className="vp-empty-state">
            <strong>Henüz ürün eklenmemiş</strong>
          </div>
        ) : (
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Kategori</th>
                  <th>Stok</th>
                  <th>Alış</th>
                  <th>Satış</th>
                  <th>Birim Kâr</th>
                  <th>Kâr Marjı</th>
                  <th>Toplam Maliyet</th>
                  <th>Satış Değeri</th>
                  <th>Kâr Potansiyeli</th>
                </tr>
              </thead>
              <tbody>
                {productProfitRows.map((row) => (
                  <tr key={row.product.id}>
                    <td>
                      <strong>{row.product.name}</strong>
                    </td>
                    <td>{row.product.category || "Kategorisiz"}</td>
                    <td>{row.product.stock}</td>
                    <td>{formatMoney(row.product.purchasePrice, currency)}</td>
                    <td>{formatMoney(row.product.salePrice, currency)}</td>
                    <td>{formatMoney(row.unitProfit, currency)}</td>
                    <td>%{row.margin.toFixed(1)}</td>
                    <td>{formatMoney(row.totalCost, currency)}</td>
                    <td>{formatMoney(row.totalSale, currency)}</td>
                    <td>
                      <strong
                        className={
                          row.totalProfit >= 0
                            ? "vp-finance-positive"
                            : "vp-finance-negative"
                        }
                      >
                        {formatMoney(row.totalProfit, currency)}
                      </strong>
                    </td>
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