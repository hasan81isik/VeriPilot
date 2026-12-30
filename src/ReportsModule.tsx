import {
  BarChart3,
  CalendarDays,
  Download,
  Printer,
  Receipt,
  TrendingDown,
  TrendingUp,
  Users,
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
import { useAppData } from "./context/AppDataContext";
import "./VeriPilotHome.css";

type DateRange = "7days" | "30days" | "month" | "all";

type RegionalSettingsState = {
  dateFormat: "DD.MM.YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  numberFormat: "tr-TR" | "en-US";
};

const REGIONAL_STORAGE_KEY = "veripilot_settings_regional_v1";

const REPORT_COLORS = {
  income: "#278567",
  expense: "#C16A68",
  result: "#269FBA",
  pending: "#D99A32",
};

const RANGE_LABELS: Record<DateRange, string> = {
  "7days": "Son 7 gün",
  "30days": "Son 30 gün",
  month: "Bu ay",
  all: "Tüm zamanlar",
};

const DATE_RANGES: DateRange[] = ["7days", "30days", "month", "all"];

const localDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function readRegionalSettings(): RegionalSettingsState {
  try {
    const raw = localStorage.getItem(REGIONAL_STORAGE_KEY);
    if (!raw) return { dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR" };
    return JSON.parse(raw) as RegionalSettingsState;
  } catch {
    return { dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR" };
  }
}

const formatDateWithPref = (
  date: string,
  dateFormat: RegionalSettingsState["dateFormat"],
): string => {
  if (!date) return "-";
  const parts = date.slice(0, 10).split("-");
  if (parts.length !== 3) return date;
  const [year, month, day] = parts;
  if (dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day}`;
  if (dateFormat === "MM/DD/YYYY") return `${month}/${day}/${year}`;
  return `${day}.${month}.${year}`;
};

const escapeCsv = (value: string | number): string =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;

function calcPercentChange(current: number, previous: number): string | null {
  if (previous === 0) return current > 0 ? "+%100" : null;
  const diff = ((current - previous) / Math.abs(previous)) * 100;
  const rounded = Math.round(diff);
  if (rounded === 0) return "%0";
  return rounded > 0 ? `+%${rounded}` : `-%${Math.abs(rounded)}`;
}

export default function ReportsModule() {
  const { sales, expenses, customers, activeBusiness } = useAppData();

  const [dateRange, setDateRange] = useState<DateRange>("30days");
  const regional = readRegionalSettings();

  const currency = activeBusiness?.currency || "TRY";

  const compactFormatter = useMemo(
    () =>
      new Intl.NumberFormat(regional.numberFormat, {
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    [regional.numberFormat],
  );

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

  const rangeEnd = localDateString(new Date());

  const { rangeStart, prevRangeStart, prevRangeEnd } = useMemo(() => {
    const now = new Date();

    if (dateRange === "all") {
      let earliest = "";
      for (const item of sales) {
        if (item.date && (!earliest || item.date < earliest)) {
          earliest = item.date;
        }
      }
      for (const item of expenses) {
        if (item.date && (!earliest || item.date < earliest)) {
          earliest = item.date;
        }
      }

      return {
        rangeStart:
          earliest ||
          localDateString(new Date(now.getFullYear(), now.getMonth(), 1)),
        prevRangeStart: null,
        prevRangeEnd: null,
      };
    }

    if (dateRange === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      return {
        rangeStart: localDateString(start),
        prevRangeStart: localDateString(prevStart),
        prevRangeEnd: localDateString(prevEnd),
      };
    }

    const days = dateRange === "7days" ? 6 : 29;
    const start = new Date(now);
    start.setDate(start.getDate() - days);

    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1);
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - days);

    return {
      rangeStart: localDateString(start),
      prevRangeStart: localDateString(prevStart),
      prevRangeEnd: localDateString(prevEnd),
    };
  }, [dateRange, sales, expenses]);

  const periodSales = useMemo(
    () =>
      sales.filter((sale) => sale.date >= rangeStart && sale.date <= rangeEnd),
    [sales, rangeStart, rangeEnd],
  );

  const periodExpenses = useMemo(
    () =>
      expenses.filter(
        (expense) => expense.date >= rangeStart && expense.date <= rangeEnd,
      ),
    [expenses, rangeStart, rangeEnd],
  );

  const {
    completedSales,
    completedCount,
    totalIncome,
    pendingCount,
    pendingTotal,
    totalExpenses,
    netResult,
    profitMargin,
    incomeChange,
    expenseChange,
  } = useMemo(() => {
    const completed: typeof periodSales = [];
    let incomeSum = 0;
    let pendingCnt = 0;
    let pendingSum = 0;

    for (const sale of periodSales) {
      if (sale.status === "completed") {
        completed.push(sale);
        incomeSum += sale.amount;
      } else if (sale.status === "pending") {
        pendingCnt += 1;
        pendingSum += sale.amount;
      }
    }

    let expenseSum = 0;
    for (const expense of periodExpenses) {
      expenseSum += expense.amount;
    }

    let prevIncome = 0;
    let prevExpense = 0;

    if (prevRangeStart && prevRangeEnd) {
      for (const sale of sales) {
        if (
          sale.status === "completed" &&
          sale.date >= prevRangeStart &&
          sale.date <= prevRangeEnd
        ) {
          prevIncome += sale.amount;
        }
      }
      for (const expense of expenses) {
        if (expense.date >= prevRangeStart && expense.date <= prevRangeEnd) {
          prevExpense += expense.amount;
        }
      }
    }

    const margin =
      incomeSum > 0
        ? Math.round(((incomeSum - expenseSum) / incomeSum) * 100)
        : 0;

    return {
      completedSales: completed,
      completedCount: completed.length,
      totalIncome: incomeSum,
      pendingCount: pendingCnt,
      pendingTotal: pendingSum,
      totalExpenses: expenseSum,
      netResult: incomeSum - expenseSum,
      profitMargin: margin,
      incomeChange: prevRangeStart
        ? calcPercentChange(incomeSum, prevIncome)
        : null,
      expenseChange: prevRangeStart
        ? calcPercentChange(expenseSum, prevExpense)
        : null,
    };
  }, [periodSales, periodExpenses, sales, expenses, prevRangeStart, prevRangeEnd]);

  const chartData = useMemo(() => {
    const grouped = new Map<
      string,
      { label: string; income: number; expenses: number; sortKey: string }
    >();

    const useMonthlyGrouping = dateRange === "all";

    const getKey = (date: string) =>
      useMonthlyGrouping ? date.slice(0, 7) : date.slice(0, 10);

    const getLabel = (key: string) => {
      if (useMonthlyGrouping) {
        const [year, month] = key.split("-");
        return `${month}/${year}`;
      }

      const [, month, day] = key.split("-");
      return `${day}.${month}`;
    };

    if (!useMonthlyGrouping && rangeStart && rangeEnd) {
      const startParts = rangeStart.split("-").map(Number);
      const endParts = rangeEnd.split("-").map(Number);
      if (
        startParts.length === 3 &&
        endParts.length === 3 &&
        startParts.every(Number.isFinite) &&
        endParts.every(Number.isFinite)
      ) {
        const cursor = new Date(
          startParts[0],
          startParts[1] - 1,
          startParts[2],
        );
        const endDate = new Date(endParts[0], endParts[1] - 1, endParts[2]);
        let safety = 0;

        while (cursor <= endDate && safety < 366) {
          const key = localDateString(cursor);
          grouped.set(key, {
            label: getLabel(key),
            income: 0,
            expenses: 0,
            sortKey: key,
          });
          cursor.setDate(cursor.getDate() + 1);
          safety += 1;
        }
      }
    }

    for (const sale of completedSales) {
      const key = getKey(sale.date);
      if (!key) continue;
      const current = grouped.get(key) || {
        label: getLabel(key),
        income: 0,
        expenses: 0,
        sortKey: key,
      };
      current.income += sale.amount;
      grouped.set(key, current);
    }

    for (const expense of periodExpenses) {
      const key = getKey(expense.date);
      if (!key) continue;
      const current = grouped.get(key) || {
        label: getLabel(key),
        income: 0,
        expenses: 0,
        sortKey: key,
      };
      current.expenses += expense.amount;
      grouped.set(key, current);
    }

    return Array.from(grouped.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ label, income, expenses: expenseAmount }) => ({
        label,
        income,
        expenses: expenseAmount,
      }));
  }, [completedSales, periodExpenses, dateRange, rangeStart, rangeEnd]);

  const expenseCategoryData = useMemo(() => {
    const grouped = new Map<string, number>();

    for (const expense of periodExpenses) {
      const category = expense.category || "Genel";
      grouped.set(category, (grouped.get(category) || 0) + expense.amount);
    }

    return Array.from(grouped.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [periodExpenses]);

  const customerSalesData = useMemo(() => {
    const grouped = new Map<
      string,
      { id: string; name: string; total: number; count: number }
    >();

    for (const sale of completedSales) {
      if (!sale.customerId) continue;

      const customer = customerMap.get(sale.customerId);
      const name = customer?.name || "Silinmiş müşteri";
      const current = grouped.get(sale.customerId) || {
        id: sale.customerId,
        name,
        total: 0,
        count: 0,
      };

      current.total += sale.amount;
      current.count += 1;
      grouped.set(sale.customerId, current);
    }

    return Array.from(grouped.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [completedSales, customerMap]);

  const recentSales = useMemo(
    () =>
      [...periodSales]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5),
    [periodSales],
  );

  const exportCsv = () => {
    const rows: string[][] = [
      [
        "İşlem türü",
        "Açıklama",
        "Müşteri / Kategori",
        "Tarih",
        "Tutar",
        "Durum",
      ],
    ];

    for (const sale of periodSales) {
      const customer = sale.customerId
        ? customerMap.get(sale.customerId)
        : undefined;

      rows.push([
        "Satış",
        sale.description,
        customer?.name || "Belirtilmedi",
        formatDate(sale.date),
        String(sale.amount),
        sale.status === "completed"
          ? "Tamamlandı"
          : sale.status === "pending"
            ? "Bekliyor"
            : "İptal edildi",
      ]);
    }

    for (const expense of periodExpenses) {
      rows.push([
        "Gider",
        expense.description,
        expense.category,
        formatDate(expense.date),
        String(expense.amount),
        "Kaydedildi",
      ]);
    }

    rows.push([]);
    rows.push(["ÖZET", "Gerçekleşen Gelir", "", "", String(totalIncome), ""]);
    rows.push(["ÖZET", "Toplam Gider", "", "", String(totalExpenses), ""]);
    rows.push(["ÖZET", "Net Sonuç", "", "", String(netResult), ""]);

    const csv =
      "\uFEFF" + rows.map((row) => row.map(escapeCsv).join(";")).join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `veripilot-rapor-${rangeStart}-${rangeEnd}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const dateRangeLabel = `${formatDate(rangeStart)} – ${formatDate(rangeEnd)}`;

  const hasFinancialData =
    periodSales.length > 0 || periodExpenses.length > 0;

  return (
    <section className="vp-data-module vp-reports">
      <div className="vp-module-header vp-report-header">
        <div>
          <div className="vp-eyebrow">İŞLETME PERFORMANSI</div>
          <h2>Raporlar ve Analizler</h2>
          <p>Satışlarını, giderlerini ve işletme performansını incele.</p>
        </div>

        <div className="vp-report-actions">
          <button
            type="button"
            className="vp-secondary-button"
            onClick={exportCsv}
            disabled={!hasFinancialData}
          >
            <Download size={17} />
            CSV indir
          </button>

          <button
            type="button"
            className="vp-primary-button"
            onClick={() => window.print()}
          >
            <Printer size={17} />
            PDF / Yazdır
          </button>
        </div>
      </div>

      <div className="vp-report-filter">
        <div className="vp-report-filter-label">
          <CalendarDays size={17} />
          <span>Rapor dönemi</span>
        </div>

        <div className="vp-report-range-options">
          {DATE_RANGES.map((range) => (
            <button
              key={range}
              type="button"
              className={
                dateRange === range
                  ? "vp-report-range active"
                  : "vp-report-range"
              }
              aria-pressed={dateRange === range}
              onClick={() => setDateRange(range)}
            >
              {RANGE_LABELS[range]}
            </button>
          ))}
        </div>

        <span className="vp-report-date-label">{dateRangeLabel}</span>
      </div>

      <div className="vp-report-stats">
        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Gerçekleşen gelir</span>
            <div
              className="vp-report-stat-icon income"
              style={{ color: REPORT_COLORS.income }}
            >
              <TrendingUp size={19} />
            </div>
          </div>
          <strong>{formatMoney(totalIncome)}</strong>
          <small>
            {completedCount} tamamlanan satış
            {incomeChange ? ` · Önceki döneme göre ${incomeChange}` : ""}
          </small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Toplam gider</span>
            <div
              className="vp-report-stat-icon expense"
              style={{ color: REPORT_COLORS.expense }}
            >
              <TrendingDown size={19} />
            </div>
          </div>
          <strong>{formatMoney(totalExpenses)}</strong>
          <small>
            {periodExpenses.length} gider kaydı
            {expenseChange ? ` · Önceki döneme göre ${expenseChange}` : ""}
          </small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Net sonuç</span>
            <div
              className="vp-report-stat-icon result"
              style={{
                color:
                  netResult < 0 ? REPORT_COLORS.expense : REPORT_COLORS.result,
              }}
            >
              <Wallet size={19} />
            </div>
          </div>
          <strong
            style={{
              color:
                netResult < 0 ? REPORT_COLORS.expense : REPORT_COLORS.result,
            }}
          >
            {formatMoney(netResult)}
          </strong>
          <small>
            {totalIncome > 0
              ? `Kâr marjı: %${profitMargin}`
              : "Gelir eksi gider"}
          </small>
        </article>

        <article className="vp-report-stat">
          <div className="vp-report-stat-top">
            <span>Bekleyen satış</span>
            <div
              className="vp-report-stat-icon pending"
              style={{ color: REPORT_COLORS.pending }}
            >
              <Receipt size={19} />
            </div>
          </div>
          <strong>{formatMoney(pendingTotal)}</strong>
          <small>{pendingCount} bekleyen kayıt</small>
        </article>
      </div>

      <div className="vp-report-grid">
        <article className="vp-report-panel vp-report-chart-panel">
          <div className="vp-report-panel-heading">
            <div>
              <h3>Gelir ve gider karşılaştırması</h3>
              <p>
                {dateRange === "all"
                  ? "Aylık gerçekleşen gelir ve gider"
                  : "Günlük gerçekleşen gelir ve gider"}
              </p>
            </div>
            <BarChart3 size={20} />
          </div>

          {chartData.length === 0 ? (
            <div className="vp-report-empty">
              <BarChart3 size={27} />
              <strong>Grafik için henüz veri yok</strong>
              <span>Seçilen dönemde satış veya gider kaydı bulunmuyor.</span>
            </div>
          ) : (
            <div className="vp-report-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 12, right: 8, left: 4, bottom: 4 }}
                  barGap={4}
                >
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
                    tickFormatter={(value: number) =>
                      compactFormatter.format(value)
                    }
                  />

                  <Tooltip
                    formatter={(value) => formatMoney(Number(value))}
                    contentStyle={{
                      borderRadius: 10,
                      border: "1px solid var(--vp-border, #e5e7eb)",
                      background: "var(--vp-card, #ffffff)",
                    }}
                  />

                  <Bar
                    dataKey="income"
                    name="Gelir"
                    fill={REPORT_COLORS.income}
                    radius={[4, 4, 0, 0]}
                  />

                  <Bar
                    dataKey="expenses"
                    name="Gider"
                    fill={REPORT_COLORS.expense}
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
              <h3>Gider dağılımı</h3>
              <p>Kategorilere göre gider tutarları</p>
            </div>
            <Receipt size={20} />
          </div>

          {expenseCategoryData.length === 0 ? (
            <div className="vp-report-empty compact">
              <Receipt size={25} />
              <strong>Gider kaydı bulunmuyor</strong>
              <span>Gider eklediğinde dağılım burada görünecek.</span>
            </div>
          ) : (
            <>
              <div className="vp-report-pie">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseCategoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {expenseCategoryData.map((item, index) => (
                        <Cell
                          key={item.name}
                          fill={REPORT_COLORS.expense}
                          fillOpacity={Math.max(1 - index * 0.12, 0.4)}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      formatter={(value) => formatMoney(Number(value))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="vp-report-category-list">
                {expenseCategoryData.slice(0, 6).map((item) => (
                  <div className="vp-report-category-row" key={item.name}>
                    <span>{item.name}</span>
                    <strong>{formatMoney(item.value)}</strong>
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
              <h3>En yüksek satış yapılan müşteriler</h3>
              <p>Tamamlanan satışlara göre ilk 5 müşteri</p>
            </div>
            <Users size={20} />
          </div>

          {customerSalesData.length === 0 ? (
            <div className="vp-report-empty compact">
              <Users size={25} />
              <strong>Müşteri bazlı satış verisi yok</strong>
              <span>
                Müşteriyle ilişkilendirilmiş tamamlanan satışlar burada
                listelenir.
              </span>
            </div>
          ) : (
            <div className="vp-report-customer-list">
              {customerSalesData.map((customer, index) => (
                <div className="vp-report-customer-row" key={customer.id}>
                  <div className="vp-report-customer-rank">{index + 1}</div>

                  <div className="vp-report-customer-info">
                    <strong>{customer.name}</strong>
                    <span>{customer.count} tamamlanan satış</span>
                  </div>

                  <strong className="vp-report-customer-total">
                    {formatMoney(customer.total)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="vp-report-panel">
          <div className="vp-report-panel-heading">
            <div>
              <h3>Son satış kayıtları</h3>
              <p>Seçilen dönemdeki son 5 satış</p>
            </div>
            <Receipt size={20} />
          </div>

          {recentSales.length === 0 ? (
            <div className="vp-report-empty compact">
              <Receipt size={25} />
              <strong>Satış kaydı bulunmuyor</strong>
              <span>Seçilen dönemde satış kaydı yok.</span>
            </div>
          ) : (
            <div className="vp-report-recent-list">
              {recentSales.map((sale) => {
                const customer = sale.customerId
                  ? customerMap.get(sale.customerId)
                  : undefined;

                return (
                  <div className="vp-report-recent-row" key={sale.id}>
                    <div>
                      <strong>{sale.description}</strong>
                      <span>
                        {customer?.name || "Müşteri belirtilmedi"} ·{" "}
                        {formatDate(sale.date)}
                      </span>
                    </div>

                    <div className="vp-report-recent-amount">
                      <strong>{formatMoney(sale.amount)}</strong>
                      <span className={`vp-report-status ${sale.status}`}>
                        {sale.status === "completed"
                          ? "Tamamlandı"
                          : sale.status === "pending"
                            ? "Bekliyor"
                            : "İptal"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </div>

      {!hasFinancialData && (
        <div className="vp-report-notice">
          <BarChart3 size={18} />
          <span>
            Bu dönemde henüz finansal kayıt bulunmuyor. Satış veya gider
            eklediğinde raporlar burada otomatik olarak güncellenecek.
          </span>
        </div>
      )}

      <div className="vp-report-footnote">
        <span>
          Raporlar, seçilen dönemdeki kayıtlı verilere göre hesaplanır. Gelir
          hesabına yalnızca tamamlanan satışlar dahil edilir.
        </span>
      </div>
    </section>
  );
}