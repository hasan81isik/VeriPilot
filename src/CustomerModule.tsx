import {
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  Eye,
  Filter,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAppData, type Customer } from "./context/AppDataContext";
import FeedbackBanner, { type FeedbackState } from "./FeedbackBanner";

type CustomerForm = {
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
};

type RegionalSettingsState = {
  dateFormat: "DD.MM.YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  numberFormat: "tr-TR" | "en-US";
};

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

const EMPTY_FORM: CustomerForm = {
  name: "",
  email: "",
  phone: "",
  company: "",
  notes: "",
};

type FilterType = "all" | "company" | "individual";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formatDateWithPref = (
  date: string,
  dateFormat: RegionalSettingsState["dateFormat"],
): string => {
  if (!date) return "—";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    const parts = date.slice(0, 10).split("-");
    if (parts.length !== 3) return "—";
    const [year, month, day] = parts;
    if (dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day}`;
    if (dateFormat === "MM/DD/YYYY") return `${month}/${day}/${year}`;
    return `${day}.${month}.${year}`;
  }

  const year = String(parsedDate.getFullYear());
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  if (dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day}`;
  if (dateFormat === "MM/DD/YYYY") return `${month}/${day}/${year}`;
  return `${day}.${month}.${year}`;
};

const getInitials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") || "")
    .join("");

export default function CustomerModule({
  searchTerm = "",
}: {
  searchTerm?: string;
}) {
  const {
    customers,
    sales,
    activeBusiness,
    addCustomer,
    updateCustomer,
    deleteCustomer,
  } = useAppData();

  const regional = useMemo(() => readRegionalSettings(), []);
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

  const [localSearch, setLocalSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [form, setForm] = useState<CustomerForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (!isFormOpen && !selectedCustomer) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isFormOpen) {
        setIsFormOpen(false);
        setEditingId(null);
        setForm(EMPTY_FORM);
        setFormError("");
      } else if (selectedCustomer) {
        setSelectedCustomer(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFormOpen, selectedCustomer]);

  const customerStatsMap = useMemo(() => {
    const map = new Map<
      string,
      { completedTotal: number; orderCount: number; recentSales: typeof sales }
    >();

    for (const sale of sales) {
      if (!sale.customerId) continue;
      const current = map.get(sale.customerId) || {
        completedTotal: 0,
        orderCount: 0,
        recentSales: [],
      };
      current.orderCount += 1;
      if (sale.status === "completed") {
        current.completedTotal += sale.amount;
      }
      current.recentSales.push(sale);
      map.set(sale.customerId, current);
    }

    for (const entry of map.values()) {
      entry.recentSales.sort((a, b) => b.date.localeCompare(a.date));
      entry.recentSales = entry.recentSales.slice(0, 4);
    }

    return map;
  }, [sales]);

  const combinedSearch = `${searchTerm} ${localSearch}`
    .trim()
    .toLocaleLowerCase("tr-TR");

  const { filteredCustomers, companyCount, individualCount } = useMemo(() => {
    let companies = 0;
    const filtered: Customer[] = [];

    for (const customer of customers) {
      const hasCompany = Boolean(customer.company.trim());
      if (hasCompany) companies += 1;

      const matchesFilter =
        filter === "all" ||
        (filter === "company" && hasCompany) ||
        (filter === "individual" && !hasCompany);

      if (!matchesFilter) continue;

      if (combinedSearch) {
        const searchableText = [
          customer.name,
          customer.email,
          customer.phone,
          customer.company,
          customer.notes,
        ]
          .join(" ")
          .toLocaleLowerCase("tr-TR");

        if (!searchableText.includes(combinedSearch)) continue;
      }

      filtered.push(customer);
    }

    return {
      filteredCustomers: filtered,
      companyCount: companies,
      individualCount: customers.length - companies,
    };
  }, [customers, combinedSearch, filter]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const openNewForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditForm = (customer: Customer) => {
    setForm({
      name: customer.name || "",
      email: customer.email || "",
      phone: customer.phone || "",
      company: customer.company || "",
      notes: customer.notes || "",
    });
    setEditingId(customer.id);
    setSelectedCustomer(null);
    setFormError("");
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    const customerData = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      company: form.company.trim(),
      notes: form.notes.trim(),
    };

    if (!customerData.name) {
      setFormError("Ad soyad alanı zorunludur.");
      return;
    }

    if (customerData.email && !EMAIL_PATTERN.test(customerData.email)) {
      setFormError("Geçerli bir e-posta adresi girin.");
      return;
    }

    try {
      if (editingId) {
        updateCustomer(editingId, customerData);
        setFeedback({
          type: "success",
          text: `"${customerData.name}" müşterisinin bilgileri güncellendi.`,
        });
      } else {
        addCustomer(customerData);
        setFeedback({
          type: "success",
          text: `"${customerData.name}" müşteri listesine eklendi.`,
        });
      }

      closeForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Müşteri kaydı kaydedilemedi.",
      );
    }
  };

  const handleDelete = (customer: Customer) => {
    const confirmed = window.confirm(
      `"${customer.name}" adlı müşteriyi silmek istediğine emin misin?`,
    );

    if (!confirmed) return;

    try {
      deleteCustomer(customer.id);
      setSelectedIds((current) =>
        current.filter((id) => id !== customer.id),
      );

      if (selectedCustomer?.id === customer.id) {
        setSelectedCustomer(null);
      }

      setFeedback({
        type: "success",
        text: `"${customer.name}" müşteri kaydı silindi.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Müşteri kaydı silinemedi.",
      });
    }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const allVisibleSelected =
    filteredCustomers.length > 0 &&
    filteredCustomers.every((customer) => selectedIdSet.has(customer.id));

  const toggleSelectAll = () => {
    const visibleIds = filteredCustomers.map((customer) => customer.id);

    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((current) =>
        current.filter((id) => !visibleSet.has(id)),
      );
    } else {
      setSelectedIds((current) =>
        Array.from(new Set([...current, ...visibleIds])),
      );
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;

    const confirmed = window.confirm(
      `${selectedIds.length} müşteriyi silmek istediğine emin misin? Bu işlem geri alınamaz.`,
    );

    if (!confirmed) return;

    try {
      const count = selectedIds.length;
      selectedIds.forEach((id) => deleteCustomer(id));
      setSelectedIds([]);
      setFeedback({
        type: "success",
        text: `${count} müşteri kaydı silindi.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Seçili müşteriler silinemedi.",
      });
    }
  };

  const selectedCustomerStats = selectedCustomer
    ? customerStatsMap.get(selectedCustomer.id)
    : undefined;

  return (
    <section className="vp-crm">
      <div className="vp-crm-heading">
        <div>
          <div className="vp-crm-eyebrow">CRM / MÜŞTERİLER</div>
          <h1>Müşteri Yönetimi</h1>
          <p>Müşteri ilişkilerini tek bir yerden yönet.</p>
        </div>

        <button
          type="button"
          className="vp-crm-primary"
          onClick={openNewForm}
        >
          <Plus size={18} />
          Yeni müşteri
        </button>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      <div className="vp-crm-stats">
        <div className="vp-crm-stat-card">
          <div className="vp-crm-stat-icon vp-crm-icon-blue">
            <Users size={20} />
          </div>
          <div>
            <span>Toplam müşteri</span>
            <strong>{customers.length}</strong>
            <small>Kayıtlı müşteri</small>
          </div>
        </div>

        <div className="vp-crm-stat-card">
          <div className="vp-crm-stat-icon vp-crm-icon-green">
            <Building2 size={20} />
          </div>
          <div>
            <span>Kurumsal</span>
            <strong>{companyCount}</strong>
            <small>Şirket müşterisi</small>
          </div>
        </div>

        <div className="vp-crm-stat-card">
          <div className="vp-crm-stat-icon vp-crm-icon-orange">
            <UserRound size={20} />
          </div>
          <div>
            <span>Bireysel</span>
            <strong>{individualCount}</strong>
            <small>Bireysel müşteri</small>
          </div>
        </div>
      </div>

      <div className="vp-crm-list-card">
        <div className="vp-crm-list-heading">
          <div>
            <h2>Müşteri listesi</h2>
            <p>{filteredCustomers.length} müşteri listeleniyor</p>
          </div>

          <div className="vp-crm-list-actions">
            <div className="vp-crm-search">
              <Search size={17} />
              <input
                value={localSearch}
                onChange={(event) => setLocalSearch(event.target.value)}
                placeholder="Müşteri ara..."
                aria-label="Müşteri ara"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch("")}
                  aria-label="Aramayı temizle"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <label className="vp-crm-filter">
              <Filter size={16} />
              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as FilterType)
                }
                aria-label="Müşteri türüne göre filtrele"
              >
                <option value="all">Tüm müşteriler</option>
                <option value="company">Kurumsal</option>
                <option value="individual">Bireysel</option>
              </select>
              <ChevronDown size={14} />
            </label>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="vp-crm-bulkbar">
            <span>
              <Check size={16} />
              {selectedIds.length} müşteri seçildi
            </span>
            <button
              type="button"
              className="vp-crm-bulk-delete"
              onClick={handleBulkDelete}
            >
              <Trash2 size={15} />
              Seçilenleri sil
            </button>
            <button
              type="button"
              className="vp-crm-clear-selection"
              onClick={() => setSelectedIds([])}
            >
              Seçimi temizle
            </button>
          </div>
        )}

        {filteredCustomers.length === 0 ? (
          <div className="vp-crm-empty">
            <div className="vp-crm-empty-icon">
              <UserPlus size={27} />
            </div>
            <h3>
              {customers.length === 0
                ? "Henüz müşteri eklenmemiş"
                : "Aramana uygun müşteri bulunamadı"}
            </h3>
            <p>
              {customers.length === 0
                ? "İlk müşterini ekleyerek müşteri kayıtlarını burada yönetebilirsin."
                : "Arama kelimesini veya filtreyi değiştirmeyi deneyebilirsin."}
            </p>
            {customers.length === 0 ? (
              <button
                type="button"
                className="vp-crm-primary"
                onClick={openNewForm}
              >
                <Plus size={17} />
                İlk müşterini ekle
              </button>
            ) : localSearch || filter !== "all" ? (
              <button
                type="button"
                className="vp-crm-secondary"
                onClick={() => {
                  setLocalSearch("");
                  setFilter("all");
                }}
              >
                <X size={15} />
                Filtreleri temizle
              </button>
            ) : null}
          </div>
        ) : (
          <div className="vp-crm-table-wrap">
            <table className="vp-crm-table">
              <thead>
                <tr>
                  <th className="vp-crm-check-column">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Görünen müşterilerin tümünü seç"
                    />
                  </th>
                  <th>Müşteri</th>
                  <th>İletişim</th>
                  <th>Müşteri türü</th>
                  <th>Kayıt tarihi</th>
                  <th className="vp-crm-actions-column">İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className={
                      selectedIdSet.has(customer.id)
                        ? "vp-crm-row-selected"
                        : ""
                    }
                  >
                    <td className="vp-crm-check-column">
                      <input
                        type="checkbox"
                        checked={selectedIdSet.has(customer.id)}
                        onChange={() => toggleSelected(customer.id)}
                        aria-label={`${customer.name} müşterisini seç`}
                      />
                    </td>

                    <td>
                      <div className="vp-crm-customer-cell">
                        <div className="vp-crm-avatar">
                          {getInitials(customer.name)}
                        </div>
                        <div className="vp-crm-customer-info">
                          <button
                            type="button"
                            className="vp-crm-customer-name"
                            onClick={() => setSelectedCustomer(customer)}
                          >
                            {customer.name}
                          </button>
                          <span>
                            {customer.company || "Bireysel müşteri"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="vp-crm-contact">
                        {customer.email && (
                          <span>
                            <Mail size={13} />
                            {customer.email}
                          </span>
                        )}
                        {customer.phone && (
                          <span>
                            <Phone size={13} />
                            {customer.phone}
                          </span>
                        )}
                        {!customer.email && !customer.phone && (
                          <span className="vp-crm-muted">Bilgi yok</span>
                        )}
                      </div>
                    </td>

                    <td>
                      <span
                        className={`vp-crm-type ${customer.company.trim()
                            ? "vp-crm-type-company"
                            : "vp-crm-type-individual"
                          }`}
                      >
                        {customer.company.trim() ? "Kurumsal" : "Bireysel"}
                      </span>
                    </td>

                    <td>
                      <span className="vp-crm-date">
                        {formatDate(customer.createdAt)}
                      </span>
                    </td>

                    <td>
                      <div className="vp-crm-row-actions">
                        <button
                          type="button"
                          title="Detayları görüntüle"
                          aria-label="Detayları görüntüle"
                          onClick={() => setSelectedCustomer(customer)}
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          title="Düzenle"
                          aria-label="Düzenle"
                          onClick={() => openEditForm(customer)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          title="Sil"
                          aria-label="Sil"
                          className="vp-crm-delete-icon"
                          onClick={() => handleDelete(customer)}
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

        {filteredCustomers.length > 0 && (
          <div className="vp-crm-list-footer">
            <span>{filteredCustomers.length} kayıt gösteriliyor</span>
            <span>Toplam {customers.length} müşteri</span>
          </div>
        )}
      </div>

      {isFormOpen && (
        <div
          className="vp-crm-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Müşteriyi düzenle" : "Yeni müşteri ekle"}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <form className="vp-crm-modal" onSubmit={handleSubmit}>
            <div className="vp-crm-modal-heading">
              <div>
                <span className="vp-crm-eyebrow">MÜŞTERİ KAYDI</span>
                <h2>{editingId ? "Müşteriyi düzenle" : "Yeni müşteri ekle"}</h2>
                <p>Müşteri bilgilerini aşağıdan doldurabilirsin.</p>
              </div>
              <button
                type="button"
                className="vp-crm-modal-close"
                onClick={closeForm}
                aria-label="Pencereyi kapat"
              >
                <X size={20} />
              </button>
            </div>

            <div className="vp-crm-form-grid">
              <label className="vp-crm-field vp-crm-field-full">
                <span>
                  Ad soyad <b>*</b>
                </span>
                <input
                  autoFocus
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="Müşterinin adı ve soyadı"
                />
              </label>

              <label className="vp-crm-field">
                <span>E-posta</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm({ ...form, email: event.target.value })
                  }
                  placeholder="ornek@mail.com"
                />
              </label>

              <label className="vp-crm-field">
                <span>Telefon</span>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(event) =>
                    setForm({ ...form, phone: event.target.value })
                  }
                  placeholder="05XX XXX XX XX"
                />
              </label>

              <label className="vp-crm-field vp-crm-field-full">
                <span>Şirket / Firma</span>
                <input
                  value={form.company}
                  onChange={(event) =>
                    setForm({ ...form, company: event.target.value })
                  }
                  placeholder="Şirket adı (bireysel müşteri ise boş bırak)"
                />
              </label>

              <label className="vp-crm-field vp-crm-field-full">
                <span>Notlar</span>
                <textarea
                  rows={4}
                  value={form.notes}
                  onChange={(event) =>
                    setForm({ ...form, notes: event.target.value })
                  }
                  placeholder="Müşteri hakkında notlar..."
                />
              </label>
            </div>

            {formError && (
              <p className="vp-crm-form-error" role="alert">
                {formError}
              </p>
            )}

            <div className="vp-crm-modal-footer">
              <button
                type="button"
                className="vp-crm-secondary"
                onClick={closeForm}
              >
                Vazgeç
              </button>
              <button type="submit" className="vp-crm-primary">
                <Check size={17} />
                {editingId ? "Değişiklikleri kaydet" : "Müşteriyi kaydet"}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedCustomer && (
        <div
          className="vp-crm-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedCustomer.name} müşteri profili`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedCustomer(null);
            }
          }}
        >
          <div className="vp-crm-modal vp-crm-detail-modal">
            <div className="vp-crm-detail-top">
              <button
                type="button"
                className="vp-crm-modal-close"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Detay penceresini kapat"
              >
                <X size={20} />
              </button>
              <div className="vp-crm-detail-profile">
                <div className="vp-crm-detail-avatar">
                  {getInitials(selectedCustomer.name)}
                </div>
                <div>
                  <span className="vp-crm-eyebrow">MÜŞTERİ PROFİLİ</span>
                  <h2>{selectedCustomer.name}</h2>
                  <span
                    className={`vp-crm-type ${selectedCustomer.company.trim()
                        ? "vp-crm-type-company"
                        : "vp-crm-type-individual"
                      }`}
                  >
                    {selectedCustomer.company.trim() ? "Kurumsal" : "Bireysel"}
                  </span>
                </div>
              </div>
            </div>

            <div className="vp-crm-detail-content">
              <h3>İletişim bilgileri</h3>

              <div className="vp-crm-detail-grid">
                <div className="vp-crm-detail-item">
                  <Mail size={17} />
                  <div>
                    <span>E-posta</span>
                    <strong>{selectedCustomer.email || "Belirtilmemiş"}</strong>
                  </div>
                </div>
                <div className="vp-crm-detail-item">
                  <Phone size={17} />
                  <div>
                    <span>Telefon</span>
                    <strong>{selectedCustomer.phone || "Belirtilmemiş"}</strong>
                  </div>
                </div>
                <div className="vp-crm-detail-item">
                  <Building2 size={17} />
                  <div>
                    <span>Şirket</span>
                    <strong>
                      {selectedCustomer.company || "Bireysel müşteri"}
                    </strong>
                  </div>
                </div>
                <div className="vp-crm-detail-item">
                  <CalendarDays size={17} />
                  <div>
                    <span>Kayıt tarihi</span>
                    <strong>{formatDate(selectedCustomer.createdAt)}</strong>
                  </div>
                </div>
              </div>

              <div className="vp-crm-detail-notes" style={{ marginTop: 16 }}>
                <h3>
                  <ShoppingBag
                    size={15}
                    style={{ verticalAlign: "middle", marginRight: 6 }}
                  />
                  Satış özeti (
                  {formatMoney(selectedCustomerStats?.completedTotal || 0)} ·{" "}
                  {selectedCustomerStats?.orderCount || 0} işlem)
                </h3>
                {selectedCustomerStats &&
                  selectedCustomerStats.recentSales.length > 0 ? (
                  <ul
                    style={{
                      listStyle: "none",
                      padding: 0,
                      margin: "8px 0 0",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {selectedCustomerStats.recentSales.map((s) => (
                      <li
                        key={s.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.88rem",
                        }}
                      >
                        <span>
                          {s.description} ({formatDate(s.date)})
                        </span>
                        <strong>{formatMoney(s.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Bu müşteriye bağlı satış kaydı bulunmuyor.</p>
                )}
              </div>

              <div className="vp-crm-detail-notes" style={{ marginTop: 16 }}>
                <h3>Müşteri notları</h3>
                <p>
                  {selectedCustomer.notes ||
                    "Bu müşteri için henüz not eklenmemiş."}
                </p>
              </div>
            </div>

            <div className="vp-crm-modal-footer">
              <button
                type="button"
                className="vp-crm-secondary"
                onClick={() => setSelectedCustomer(null)}
              >
                Kapat
              </button>
              <button
                type="button"
                className="vp-crm-primary"
                onClick={() => openEditForm(selectedCustomer)}
              >
                <Pencil size={16} />
                Müşteriyi düzenle
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}