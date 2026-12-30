import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Boxes,
  Calendar,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronDown,
  CircleHelp,
  Clock,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Sun,
  Unlock,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { FinanceModule, SalesModule } from "./SalesFinanceModules";
import { useAppData } from "./context/AppDataContext";
import {
  getExpiryStatus,
  getReorderSuggestion,
} from "./inventory/inventoryUtils";
import "./VeriPilotHome.css";

const AIModule = lazy(() => import("./AIModule"));
const CustomerModule = lazy(() => import("./CustomerModule"));
const ImportModule = lazy(() => import("./ImportModule"));
const InventoryModule = lazy(() => import("./InventoryModule"));
const ReportsModule = lazy(() => import("./ReportsModule"));
const SettingsModule = lazy(() => import("./SettingsModule"));

type ModuleId =
  | "dashboard"
  | "sales"
  | "customers"
  | "inventory"
  | "finance"
  | "reports"
  | "ai"
  | "import"
  | "settings";

type DateFilterRange = "all" | "today" | "7d" | "30d" | "year";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  module: ModuleId;
  type: "stock" | "sale";
};

type ReadNotifications = Record<string, string[]>;

type SecuritySettingsState = {
  pinEnabled: boolean;
  pinCode: string;
  autoLockMinutes: number;
  auditLogging: boolean;
};

type RegionalSettingsState = {
  dateFormat: "DD.MM.YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  numberFormat: "tr-TR" | "en-US";
};

const STORAGE_KEYS = {
  readNotifications: "veripilot_notification_read_v1",
  activeModule: "veripilot_active_module",
  theme: "veripilot_theme",
  dashboardRange: "veripilot_dashboard_range_v1",
  security: "veripilot_settings_security_v1",
  regional: "veripilot_settings_regional_v1",
  sessionUnlocked: "veripilot_session_unlocked_v1",
} as const;

const DATE_RANGE_OPTIONS: ReadonlyArray<{
  id: DateFilterRange;
  label: string;
  description: string;
}> = [
    {
      id: "all",
      label: "Canlı işletme verileri (Tümü)",
      description: "Tüm kayıtlı dönemler",
    },
    {
      id: "today",
      label: "Bugün",
      description: "Son 24 saatteki kayıtlar",
    },
    {
      id: "7d",
      label: "Son 7 gün",
      description: "Haftalık performans",
    },
    {
      id: "30d",
      label: "Son 30 gün",
      description: "Aylık performans",
    },
    {
      id: "year",
      label: "Bu yıl",
      description: `${new Date().getFullYear()} yılı toplamı`,
    },
  ];

const SEARCHABLE_MODULES = new Set<ModuleId>([
  "sales",
  "customers",
  "inventory",
  "finance",
]);

const NAVIGATION: ReadonlyArray<{
  id: ModuleId;
  label: string;
  labelEn: string;
  icon: LucideIcon;
}> = [
    { id: "dashboard", label: "Genel Bakış", labelEn: "Overview", icon: LayoutDashboard },
    { id: "sales", label: "Satış Yönetimi", labelEn: "Sales", icon: ShoppingCart },
    { id: "customers", label: "Müşteriler", labelEn: "Customers", icon: Users },
    { id: "inventory", label: "Stok Yönetimi", labelEn: "Inventory", icon: Boxes },
    { id: "finance", label: "Finans", labelEn: "Finance", icon: Wallet },
    { id: "reports", label: "Raporlar", labelEn: "Reports", icon: ChartNoAxesCombined },
    { id: "import", label: "Veri Aktarma Merkezi", labelEn: "Import Center", icon: FileSpreadsheet },
  ];

const MODULE_TITLES: Record<ModuleId, string> = {
  dashboard: "Genel Bakış",
  sales: "Satış Yönetimi",
  customers: "Müşteri Yönetimi",
  inventory: "Stok Yönetimi",
  finance: "Finans Yönetimi",
  reports: "Raporlar",
  import: "Veri Aktarma Merkezi",
  ai: "VeriPilot AI",
  settings: "Ayarlar",
};

const MODULE_TITLES_EN: Record<ModuleId, string> = {
  dashboard: "Overview",
  sales: "Sales Management",
  customers: "Customer Management",
  inventory: "Inventory Management",
  finance: "Finance Management",
  reports: "Reports",
  import: "Data Import Center",
  ai: "VeriPilot AI",
  settings: "Settings",
};

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn("Tarayıcı depolama yazılamadı:", error);
  }
}

async function computePinDigest(rawPin: string): Promise<string> {
  const trimmed = rawPin.trim();
  if (!trimmed) return "";
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const encoded = new TextEncoder().encode(`veripilot_pin:${trimmed}`);
      const digest = await crypto.subtle.digest("SHA-256", encoded);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      return `sha256:${hex}`;
    }
  } catch (error) {
    console.warn("PIN şifreleme kullanılamadı:", error);
  }
  return `plain:${trimmed}`;
}

async function verifyPinCode(rawPin: string, storedPin: string): Promise<boolean> {
  const trimmed = rawPin.trim();
  if (!trimmed || !storedPin) return false;
  if (storedPin.startsWith("sha256:")) {
    const candidate = await computePinDigest(trimmed);
    return candidate === storedPin;
  }
  if (storedPin.startsWith("plain:")) {
    return trimmed === storedPin.slice("plain:".length);
  }
  return trimmed === storedPin;
}

function readSecuritySettings(): SecuritySettingsState {
  const raw = readStorage(STORAGE_KEYS.security);
  if (!raw) {
    return {
      pinEnabled: false,
      pinCode: "",
      autoLockMinutes: 30,
      auditLogging: true,
    };
  }
  try {
    return JSON.parse(raw) as SecuritySettingsState;
  } catch {
    return {
      pinEnabled: false,
      pinCode: "",
      autoLockMinutes: 30,
      auditLogging: true,
    };
  }
}

function readRegionalSettings(): RegionalSettingsState {
  const raw = readStorage(STORAGE_KEYS.regional);
  if (!raw) {
    return { dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR" };
  }
  try {
    return JSON.parse(raw) as RegionalSettingsState;
  } catch {
    return { dateFormat: "DD.MM.YYYY", numberFormat: "tr-TR" };
  }
}

function loadReadNotifications(): ReadNotifications {
  const saved = readStorage(STORAGE_KEYS.readNotifications);
  if (!saved) return {};

  try {
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as ReadNotifications)
      : {};
  } catch {
    return {};
  }
}

function getInitialModule(): ModuleId {
  const saved = readStorage(STORAGE_KEYS.activeModule);
  return saved && saved in MODULE_TITLES ? (saved as ModuleId) : "dashboard";
}

function getInitials(name: string, fallback = "İ"): string {
  return (name.trim().charAt(0) || fallback).toLocaleUpperCase("tr-TR");
}

function formatNotificationDate(
  value: string,
  dateFormat: RegionalSettingsState["dateFormat"] = "DD.MM.YYYY",
): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tarih bilgisi yok";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes(),
  ).padStart(2, "0")}`;

  if (dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day} ${time}`;
  if (dateFormat === "MM/DD/YYYY") return `${month}/${day}/${year} ${time}`;
  return `${day}.${month}.${year} ${time}`;
}

function isWithinDateRange(
  dateString: string | undefined,
  range: DateFilterRange,
): boolean {
  if (range === "all") return true;
  if (!dateString) return false;

  const target = new Date(dateString);
  if (Number.isNaN(target.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );

  if (range === "today") {
    return target >= startOfToday;
  }
  if (range === "7d") {
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    return target >= sevenDaysAgo;
  }
  if (range === "30d") {
    const thirtyDaysAgo = new Date(startOfToday);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    return target >= thirtyDaysAgo;
  }
  if (range === "year") {
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    return target >= startOfYear;
  }
  return true;
}

function LockScreen({
  operatorName,
  businessName,
  expectedPin,
  onUnlock,
}: {
  operatorName: string;
  businessName: string;
  expectedPin: string;
  onUnlock: () => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (verifying) return;
    setVerifying(true);
    try {
      const ok = await verifyPinCode(pin, expectedPin);
      if (ok) {
        setError("");
        setPin("");
        onUnlock();
      } else {
        setError("Hatalı PIN kodu girdiniz. Lütfen tekrar deneyin.");
        setPin("");
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)",
        padding: "1.5rem",
        color: "#f8fafc",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "400px",
          background: "rgba(30, 41, 59, 0.92)",
          border: "1px solid rgba(148, 163, 184, 0.2)",
          borderRadius: "20px",
          padding: "2rem",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "16px",
            background: "rgba(99, 102, 241, 0.2)",
            color: "#818cf8",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "1rem",
          }}
        >
          <Lock size={26} />
        </div>

        <div
          style={{
            fontSize: "0.75rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#94a3b8",
            marginBottom: "0.25rem",
          }}
        >
          {businessName || "VeriPilot"}
        </div>
        <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.35rem" }}>
          Çalışma Alanı Kilitli
        </h2>
        <p
          style={{
            margin: "0 0 1.5rem",
            fontSize: "0.875rem",
            color: "#94a3b8",
          }}
        >
          Devam etmek için <strong>{operatorName}</strong> hesabına ait güvenlik
          PIN kodunu girin.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            value={pin}
            onChange={(event) => {
              setPin(event.target.value);
              if (error) setError("");
            }}
            placeholder="••••"
            autoFocus
            style={{
              width: "100%",
              padding: "0.85rem 1rem",
              fontSize: "1.35rem",
              letterSpacing: "0.35em",
              textAlign: "center",
              borderRadius: "12px",
              border: error
                ? "1px solid #ef4444"
                : "1px solid rgba(148, 163, 184, 0.3)",
              background: "rgba(15, 23, 42, 0.75)",
              color: "#ffffff",
              marginBottom: "0.85rem",
              outline: "none",
            }}
          />

          {error && (
            <p
              style={{
                color: "#fca5a5",
                fontSize: "0.82rem",
                margin: "0 0 0.85rem",
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="vp-primary-button"
            disabled={verifying}
            style={{
              width: "100%",
              justifyContent: "center",
              padding: "0.85rem",
            }}
          >
            <Unlock size={18} />
            {verifying ? "Doğrulanıyor..." : "Kilidi Aç"}
          </button>
        </form>
      </div>
    </div>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.55)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        zIndex: 80,
      }}
      onClick={onClose}
    >
      <div
        className="vp-panel"
        style={{
          width: "100%",
          maxWidth: "520px",
          padding: "1.5rem",
          position: "relative",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <CircleHelp size={21} color="#6366f1" />
            <h3 style={{ margin: 0 }}>VeriPilot Hızlı Rehber & Kısayollar</h3>
          </div>
          <button
            type="button"
            className="vp-icon-button"
            onClick={onClose}
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="vp-summary-list">
          <div className="vp-summary-row">
            <span>Hızlı Modül Arama</span>
            <strong>Ctrl + K (veya Üst Arama Çubuğu)</strong>
          </div>
          <div className="vp-summary-row">
            <span>Açık Menüyü Kapat</span>
            <strong>ESC</strong>
          </div>
          <div className="vp-summary-row">
            <span>Otomatik Stok Uyarıları</span>
            <strong>Ayarlar → Bildirimler</strong>
          </div>
          <div className="vp-summary-row">
            <span>Veri Yedekleme & Geri Yükleme</span>
            <strong>Ayarlar → Veri ve yedekleme (.json)</strong>
          </div>
          <div className="vp-summary-row">
            <span>PIN Ekran Kilidi</span>
            <strong>Ayarlar → Güvenlik</strong>
          </div>
        </div>

        <p
          style={{
            fontSize: "0.82rem",
            color: "var(--vp-text-muted, #64748b)",
            marginTop: "1rem",
          }}
        >
          Tüm verileriniz tarayıcınızda yerel olarak güvenle saklanır. Düzenli
          aralıklarla Ayarlar bölümünden JSON yedeği almanız önerilir.
        </p>

        <div style={{ marginTop: "1rem", textAlign: "right" }}>
          <button type="button" className="vp-primary-button" onClick={onClose}>
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
}

function Sidebar({
  activeModule,
  onNavigate,
  mobileOpen,
  onClose,
  operatorName,
  onOpenHelp,
}: {
  activeModule: ModuleId;
  onNavigate: (module: ModuleId) => void;
  mobileOpen: boolean;
  onClose: () => void;
  operatorName: string;
  onOpenHelp: () => void;
}) {
  const {
    language,
    activeBusiness,
    businesses,
    activeBusinessId,
    setActiveBusiness,
    updateStockSettings,
  } = useAppData();

  const isEnglish = language === "en";

  const [profileOpen, setProfileOpen] = useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const businessRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen && !businessMenuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (businessRef.current && !businessRef.current.contains(target)) {
        setBusinessMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setBusinessMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileOpen, businessMenuOpen]);

  const handleSelectModule = (moduleId: ModuleId) => {
    onNavigate(moduleId);
    onClose();
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="vp-sidebar-overlay"
          aria-label="Menüyü kapat"
          onClick={onClose}
        />
      )}

      <aside className={`vp-sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="vp-brand">
          <div className="vp-brand-icon">
            <Activity size={23} />
          </div>
          <div>
            <div className="vp-brand-name">VeriPilot</div>
            <div className="vp-brand-caption">BUSINESS INTELLIGENCE</div>
          </div>
          <button
            type="button"
            className="vp-mobile-close"
            onClick={onClose}
            aria-label="Menüyü kapat"
          >
            <X size={19} />
          </button>
        </div>

        <div className="vp-sidebar-section">
          <span className="vp-section-label">
            {isEnglish ? "WORKSPACE" : "ÇALIŞMA ALANI"}
          </span>
        </div>

        <div className="vp-business-dropdown" ref={businessRef}>
          <button
            type="button"
            className="vp-business-selector"
            onClick={() => setBusinessMenuOpen((current) => !current)}
            aria-expanded={businessMenuOpen}
          >
            <div className="vp-business-avatar">
              {getInitials(activeBusiness?.name || "")}
            </div>
            <div className="vp-business-info">
              <strong>{activeBusiness?.name || "İşletmem"}</strong>
              <span>{isEnglish ? "Active business" : "Aktif işletme"}</span>
            </div>
            <ChevronDown
              size={16}
              className={`vp-business-chevron ${businessMenuOpen ? "is-open" : ""}`}
            />
          </button>

          {businessMenuOpen && (
            <div className="vp-business-menu">
              <div className="vp-business-menu-title">
                {isEnglish ? "My Businesses" : "İşletmelerim"}
              </div>
              {businesses.map((business) => {
                const isSelected = business.id === activeBusinessId;
                return (
                  <button
                    key={business.id}
                    type="button"
                    className={`vp-business-option ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      setActiveBusiness(business.id);
                      setBusinessMenuOpen(false);
                    }}
                  >
                    <span className="vp-business-option-avatar">
                      {getInitials(business.name)}
                    </span>
                    <span className="vp-business-option-name">
                      {business.name}
                    </span>
                    {isSelected && (
                      <span className="vp-business-option-check">✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <nav className="vp-navigation">
          <span className="vp-section-label">
            {isEnglish ? "MANAGEMENT" : "YÖNETİM"}
          </span>
          {NAVIGATION.map(({ id, label, labelEn, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`vp-nav-item ${activeModule === id ? "active" : ""}`}
              onClick={() => handleSelectModule(id)}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{isEnglish ? labelEn : label}</span>
            </button>
          ))}

          <span className="vp-section-label vp-nav-spaced">
            {isEnglish ? "ARTIFICIAL INTELLIGENCE" : "YAPAY ZEKÂ"}
          </span>
          <button
            type="button"
            className={`vp-nav-item vp-ai-nav ${activeModule === "ai" ? "active" : ""}`}
            onClick={() => handleSelectModule("ai")}
          >
            <Sparkles size={19} />
            <span>VeriPilot AI</span>
            <span className="vp-ai-tag">AI</span>
          </button>
        </nav>

        <div className="vp-sidebar-bottom">
          <button
            type="button"
            className={`vp-nav-item ${activeModule === "settings" ? "active" : ""}`}
            onClick={() => handleSelectModule("settings")}
          >
            <Settings size={19} />
            <span>{isEnglish ? "Settings" : "Ayarlar"}</span>
          </button>

          <button
            type="button"
            className="vp-sidebar-help"
            onClick={() => {
              onOpenHelp();
              onClose();
            }}
            style={{
              width: "100%",
              textAlign: "left",
              cursor: "pointer",
              border: "none",
            }}
          >
            <div className="vp-help-icon">
              <CircleHelp size={19} />
            </div>
            <div>
              <strong>
                {isEnglish ? "Need help?" : "Yardıma mı ihtiyacın var?"}
              </strong>
              <span>
                {isEnglish
                  ? "Shortcuts & user guide"
                  : "Kısayollar ve destek rehberi"}
              </span>
            </div>
          </button>

          <div className="vp-profile-container" ref={profileRef}>
            <button
              type="button"
              className="vp-user-profile"
              onClick={() => setProfileOpen((current) => !current)}
              aria-expanded={profileOpen}
            >
              <div className="vp-user-avatar">
                {getInitials(operatorName, "H")}
              </div>
              <div className="vp-user-info">
                <strong>{operatorName}</strong>
                <span>Yönetici</span>
              </div>
              <ChevronDown
                size={17}
                className={
                  profileOpen
                    ? "vp-profile-chevron is-open"
                    : "vp-profile-chevron"
                }
              />
            </button>

            {profileOpen && (
              <div className="vp-user-profile-menu">
                <div className="vp-profile-menu-header">
                  <div className="vp-profile-large-avatar">
                    {getInitials(operatorName, "H")}
                  </div>
                  <div className="vp-profile-heading">
                    <strong>{operatorName}</strong>
                    <span>Yönetici hesabı</span>
                  </div>
                  <button
                    type="button"
                    className="vp-profile-close"
                    onClick={() => setProfileOpen(false)}
                    aria-label="Menüyü kapat"
                  >
                    <X size={17} />
                  </button>
                </div>

                <div className="vp-profile-menu-divider" />

                <div className="vp-profile-section">
                  <span className="vp-profile-section-title">HESABIM</span>
                  <div className="vp-profile-info-row">
                    <span>Hesap türü</span>
                    <strong>Yönetici</strong>
                  </div>
                  <div className="vp-profile-info-row">
                    <span>Aktif işletme</span>
                    <strong>{activeBusiness?.name || "İşletmem"}</strong>
                  </div>
                </div>

                <div className="vp-profile-menu-divider" />

                <div className="vp-profile-section">
                  <span className="vp-profile-section-title">
                    HESAP BİLGİLERİ
                  </span>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const formData = new FormData(event.currentTarget);
                      const name = String(
                        formData.get("operatorName") || "",
                      ).trim();
                      if (!name) return;
                      updateStockSettings({ operatorName: name });
                      setProfileOpen(false);
                    }}
                  >
                    <label htmlFor="vp-profile-name">Görünen ad</label>
                    <input
                      id="vp-profile-name"
                      name="operatorName"
                      type="text"
                      defaultValue={operatorName}
                      maxLength={60}
                      required
                    />
                    <button type="submit">Değişiklikleri kaydet</button>
                  </form>
                </div>

                <div className="vp-profile-menu-divider" />

                <div className="vp-profile-section">
                  <span className="vp-profile-section-title">
                    HIZLI GEÇİŞLER
                  </span>
                  <button
                    type="button"
                    className="vp-profile-info-row"
                    style={{
                      width: "100%",
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      padding: "0.35rem 0",
                    }}
                    onClick={() => {
                      setProfileOpen(false);
                      handleSelectModule("settings");
                    }}
                  >
                    <span>Sistem ve dil ayarları</span>
                    <strong>Ayarları aç →</strong>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

function MetricCard({
  title,
  value,
  change,
  subtitle,
  positive,
  icon: Icon,
  iconClass,
}: {
  title: string;
  value: string;
  change: string;
  subtitle?: string;
  positive: boolean;
  icon: LucideIcon;
  iconClass: string;
}) {
  return (
    <article className="vp-metric-card">
      <div className="vp-metric-top">
        <span>{title}</span>
        <div className={`vp-metric-icon ${iconClass}`}>
          <Icon size={20} />
        </div>
      </div>
      <strong className="vp-metric-value">{value}</strong>
      <div className={`vp-metric-change ${positive ? "positive" : "negative"}`}>
        {positive ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
        <strong>{change}</strong>
        <span>{subtitle || "seçili dönem"}</span>
      </div>
    </article>
  );
}

function Dashboard({
  onNavigate,
  numberLocale,
}: {
  onNavigate: (module: ModuleId) => void;
  numberLocale: RegionalSettingsState["numberFormat"];
}) {
  const { customers, products, sales, expenses, activeBusiness } = useAppData();

  const [dateRange, setDateRange] = useState<DateFilterRange>(() => {
    const saved = readStorage(STORAGE_KEYS.dashboardRange);
    return saved === "today" ||
      saved === "7d" ||
      saved === "30d" ||
      saved === "year"
      ? saved
      : "all";
  });
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const rangeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.dashboardRange, dateRange);
  }, [dateRange]);

  useEffect(() => {
    if (!rangeMenuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        rangeMenuRef.current &&
        !rangeMenuRef.current.contains(event.target as Node)
      ) {
        setRangeMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRangeMenuOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [rangeMenuOpen]);

  const activeRangeOption =
    DATE_RANGE_OPTIONS.find((item) => item.id === dateRange) ||
    DATE_RANGE_OPTIONS[0];

  const metrics = useMemo(() => {
    let totalStockValue = 0;
    const criticalProducts: typeof products = [];

    for (const product of products) {
      totalStockValue += product.stock * product.purchasePrice;
      if (product.stock <= product.minimumStock) {
        criticalProducts.push(product);
      }
    }

    const filteredSales = sales.filter((sale) =>
      isWithinDateRange(sale.date || sale.createdAt, dateRange),
    );
    const filteredExpenses = expenses.filter((expense) =>
      isWithinDateRange(expense.date || expense.createdAt, dateRange),
    );

    let totalSales = 0;
    let pendingSalesTotal = 0;
    let completedSalesCount = 0;
    let pendingSalesCount = 0;

    for (const sale of filteredSales) {
      if (sale.status === "completed") {
        totalSales += sale.amount;
        completedSalesCount += 1;
      } else {
        pendingSalesTotal += sale.amount;
        pendingSalesCount += 1;
      }
    }

    const totalExpenses = filteredExpenses.reduce(
      (sum, expense) => sum + expense.amount,
      0,
    );

    const netBalance = totalSales - totalExpenses;
    const totalVolume = totalSales + totalExpenses;
    const salesRatio =
      totalVolume > 0 ? Math.round((totalSales / totalVolume) * 100) : 0;
    const expenseRatio =
      totalVolume > 0 ? Math.round((totalExpenses / totalVolume) * 100) : 0;

    return {
      totalStockValue,
      criticalProducts,
      lowStockCount: criticalProducts.length,
      totalSales,
      pendingSalesTotal,
      completedSalesCount,
      pendingSalesCount,
      filteredSalesCount: filteredSales.length,
      filteredExpensesCount: filteredExpenses.length,
      totalExpenses,
      netBalance,
      salesRatio,
      expenseRatio,
    };
  }, [products, sales, expenses, dateRange]);

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(numberLocale, {
        style: "currency",
        currency: activeBusiness?.currency || "TRY",
        maximumFractionDigits: 0,
      }),
    [activeBusiness?.currency, numberLocale],
  );

  const money = (amount: number) => currencyFormatter.format(amount);

  return (
    <>
      <section className="vp-welcome">
        <div>
          <div className="vp-eyebrow">İŞLETME PERFORMANSI</div>
          <h2>İşletmene genel bir bakış.</h2>
          <p>İşletmenin performansını tek bir merkezden takip et.</p>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.65rem",
          }}
        >
          <button
            type="button"
            className="vp-primary-button"
            onClick={() => onNavigate("sales")}
          >
            <Plus size={16} />
            Yeni Satış
          </button>

          <button
            type="button"
            className="vp-secondary-button"
            onClick={() => onNavigate("finance")}
          >
            <Plus size={16} />
            Yeni Gider
          </button>

          <div
            ref={rangeMenuRef}
            style={{ position: "relative", display: "inline-block" }}
          >
            <button
              type="button"
              className="vp-date-control"
              onClick={() => setRangeMenuOpen((current) => !current)}
              aria-expanded={rangeMenuOpen}
              aria-haspopup="listbox"
              style={{ cursor: "pointer" }}
            >
              <span className="vp-date-dot" />
              <span>{activeRangeOption.label}</span>
              <ChevronDown
                size={16}
                style={{
                  transform: rangeMenuOpen ? "rotate(180deg)" : "none",
                  transition: "transform 0.2s ease",
                }}
              />
            </button>

            {rangeMenuOpen && (
              <div
                role="listbox"
                aria-label="Veri analizi dönemi"
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 8px)",
                  minWidth: "255px",
                  background: "var(--vp-surface, #ffffff)",
                  border: "1px solid var(--vp-border, #e2e8f0)",
                  borderRadius: "14px",
                  boxShadow: "0 14px 32px rgba(15, 23, 42, 0.14)",
                  padding: "0.45rem",
                  zIndex: 40,
                }}
              >
                <div
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "var(--vp-text-muted, #64748b)",
                    padding: "0.4rem 0.65rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                  }}
                >
                  <Calendar size={13} />
                  Analiz Dönemi Seç
                </div>

                {DATE_RANGE_OPTIONS.map((option) => {
                  const isSelected = option.id === dateRange;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setDateRange(option.id);
                        setRangeMenuOpen(false);
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        padding: "0.55rem 0.65rem",
                        borderRadius: "10px",
                        border: "none",
                        background: isSelected
                          ? "rgba(99, 102, 241, 0.1)"
                          : "transparent",
                        color: "inherit",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: "0.875rem",
                            fontWeight: isSelected ? 600 : 500,
                          }}
                        >
                          {option.label}
                        </div>
                        <div
                          style={{
                            fontSize: "0.75rem",
                            color: "var(--vp-text-muted, #64748b)",
                          }}
                        >
                          {option.description}
                        </div>
                      </div>
                      {isSelected && <Check size={16} color="#6366f1" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="vp-demo-notice">
        <span className="vp-demo-dot" />
        Şu anda <strong>{activeRangeOption.label.toLowerCase()}</strong> için
        canlı işletme verileri görüntüleniyor. Net dönem bakiyesi:{" "}
        <strong>{money(metrics.netBalance)}</strong>.
      </div>

      <section className="vp-metrics-grid">
        <MetricCard
          title="Tamamlanan Satış"
          value={money(metrics.totalSales)}
          change={`${metrics.completedSalesCount} işlem`}
          subtitle={activeRangeOption.description.toLowerCase()}
          positive
          icon={ShoppingCart}
          iconClass="purple"
        />
        <MetricCard
          title="Toplam Gider"
          value={money(metrics.totalExpenses)}
          change={`${metrics.filteredExpensesCount} kayıt`}
          subtitle={activeRangeOption.description.toLowerCase()}
          positive={false}
          icon={Wallet}
          iconClass="green"
        />
        <MetricCard
          title="Toplam Müşteri"
          value={customers.length.toLocaleString(numberLocale)}
          change="Aktif portföy"
          subtitle="kayıtlı müşteri"
          positive
          icon={Users}
          iconClass="blue"
        />
        <MetricCard
          title="Stok Değeri"
          value={money(metrics.totalStockValue)}
          change={`${metrics.lowStockCount} kritik stok`}
          subtitle="anlık depo"
          positive={metrics.lowStockCount === 0}
          icon={Package}
          iconClass="orange"
        />
      </section>

      <section className="vp-dashboard-grid">
        <article className="vp-panel vp-chart-panel">
          <div className="vp-panel-heading">
            <div>
              <h3>Canlı gelir & gider dağılımı</h3>
              <p>{activeRangeOption.label} bazında nakit akışı özeti</p>
            </div>
            <ChartNoAxesCombined size={19} className="vp-muted-icon" />
          </div>

          {metrics.filteredSalesCount === 0 &&
            metrics.filteredExpensesCount === 0 ? (
            <div className="vp-empty-state">
              <div className="vp-empty-icon">
                <ChartNoAxesCombined size={23} />
              </div>
              <strong>Seçili dönemde işlem kaydı bulunamadı</strong>
              <span>
                Satış veya gider kaydı eklediğinde canlı oranlar burada otomatik
                hesaplanır.
              </span>
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1.1rem",
                paddingTop: "0.5rem",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.88rem",
                    marginBottom: "0.4rem",
                  }}
                >
                  <span>Tamamlanan Satışlar (%{metrics.salesRatio})</span>
                  <strong>{money(metrics.totalSales)}</strong>
                </div>
                <div
                  style={{
                    height: "10px",
                    borderRadius: "999px",
                    background: "rgba(99, 102, 241, 0.14)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${metrics.salesRatio}%`,
                      height: "100%",
                      background: "#6366f1",
                      borderRadius: "999px",
                      transition: "width 0.35s ease",
                    }}
                  />
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.88rem",
                    marginBottom: "0.4rem",
                  }}
                >
                  <span>Toplam Giderler (%{metrics.expenseRatio})</span>
                  <strong>{money(metrics.totalExpenses)}</strong>
                </div>
                <div
                  style={{
                    height: "10px",
                    borderRadius: "999px",
                    background: "rgba(16, 185, 129, 0.14)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${metrics.expenseRatio}%`,
                      height: "100%",
                      background: "#10b981",
                      borderRadius: "999px",
                      transition: "width 0.35s ease",
                    }}
                  />
                </div>
              </div>

              <div className="vp-summary-list" style={{ marginTop: "0.25rem" }}>
                <div className="vp-summary-row">
                  <span>
                    Bekleyen satış tutarı ({metrics.pendingSalesCount} işlem)
                  </span>
                  <strong>{money(metrics.pendingSalesTotal)}</strong>
                </div>
                <div className="vp-summary-row">
                  <span>Net dönem farkı</span>
                  <strong
                    style={{
                      color: metrics.netBalance >= 0 ? "#10b981" : "#ef4444",
                    }}
                  >
                    {money(metrics.netBalance)}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </article>

        <article className="vp-panel vp-summary-panel">
          <div className="vp-panel-heading">
            <div>
              <h3>İşletme özeti</h3>
              <p>Mevcut kayıtların özeti</p>
            </div>
            <Activity size={19} className="vp-muted-icon" />
          </div>
          <div className="vp-summary-list">
            <div className="vp-summary-row">
              <span>Müşteri sayısı</span>
              <strong>{customers.length}</strong>
            </div>
            <div className="vp-summary-row">
              <span>Ürün çeşidi</span>
              <strong>{products.length}</strong>
            </div>
            <div className="vp-summary-row">
              <span>Dönem satış kaydı</span>
              <strong>{metrics.filteredSalesCount}</strong>
            </div>
            <div className="vp-summary-row">
              <span>Kritik stok</span>
              <strong>{metrics.lowStockCount}</strong>
            </div>
          </div>
          <div className="vp-summary-footer">
            <span>Veri kaynağı</span>
            <span className="vp-demo-label">{activeRangeOption.label}</span>
          </div>
        </article>
      </section>

      <section className="vp-bottom-grid">
        <article className="vp-panel vp-activity-panel">
          <div className="vp-panel-heading">
            <div>
              <h3>Kritik stok uyarıları</h3>
              <p>Minimum seviyenin altındaki ürünler</p>
            </div>
            <button
              type="button"
              className="vp-secondary-button"
              onClick={() => onNavigate("inventory")}
            >
              Stok Yönetimi →
            </button>
          </div>

          {metrics.criticalProducts.length === 0 ? (
            <div className="vp-summary-list">
              <div className="vp-summary-row">
                <span>Stok durumu</span>
                <strong style={{ color: "#10b981" }}>
                  Tüm ürünler güvenli seviyede ✓
                </strong>
              </div>
              <div className="vp-summary-row">
                <span>Toplam takip edilen ürün</span>
                <strong>{products.length} çeşit</strong>
              </div>
            </div>
          ) : (
            <div className="vp-summary-list">
              {metrics.criticalProducts.slice(0, 4).map((product) => (
                <div key={product.id} className="vp-summary-row">
                  <span>{product.name}</span>
                  <strong
                    style={{
                      color: product.stock <= 0 ? "#ef4444" : "#f59e0b",
                    }}
                  >
                    {product.stock} / min {product.minimumStock}{" "}
                    {product.unit || "Adet"}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </article>

        <article
          className="vp-ai-card"
          onClick={() => onNavigate("ai")}
          style={{ cursor: "pointer" }}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onNavigate("ai");
            }
          }}
        >
          <div className="vp-ai-card-icon">
            <Sparkles size={23} />
          </div>
          <span className="vp-ai-card-label">VERİPILOT AI</span>
          <h3>Verilerin konuşsun, sen karar ver.</h3>
          <p>
            Canlı satış, stok ve gider verilerini VeriPilot AI ile anında
            yorumla ve aksiyon önerileri al.
          </p>
          <span className="vp-ai-coming">VeriPilot AI’yı aç →</span>
        </article>
      </section>
    </>
  );
}

export default function VeriPilotHome() {
  const {
    language,
    activeBusiness,
    activeBusinessId,
    products,
    sales,
    stockMovements,
    stockLots,
    activeStockSettings,
  } = useAppData();

  const isEnglish = language === "en";
  const [activeModule, setActiveModule] = useState<ModuleId>(getInitialModule);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [notificationState, setNotificationState] = useState<{
    open: boolean;
    businessId: string | null;
  }>({ open: false, businessId: null });
  const notificationOpen =
    notificationState.open && notificationState.businessId === activeBusinessId;
  const setNotificationOpen = (
    updater: boolean | ((prev: boolean) => boolean),
  ) => {
    setNotificationState((prev) => {
      const prevOpen = prev.open && prev.businessId === activeBusinessId;
      const nextOpen =
        typeof updater === "function" ? updater(prevOpen) : updater;
      return { open: nextOpen, businessId: activeBusinessId };
    });
  };
  const [helpOpen, setHelpOpen] = useState(false);
  const [readNotifications, setReadNotifications] =
    useState<ReadNotifications>(loadReadNotifications);
  const [darkMode, setDarkMode] = useState(
    () => readStorage(STORAGE_KEYS.theme) === "dark",
  );

  const [security, setSecurity] = useState<SecuritySettingsState>(
    readSecuritySettings,
  );
  const [regional, setRegional] = useState<RegionalSettingsState>(
    readRegionalSettings,
  );
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const sec = readSecuritySettings();
    if (!sec.pinEnabled || !sec.pinCode) return false;
    try {
      return sessionStorage.getItem(STORAGE_KEYS.sessionUnlocked) !== "true";
    } catch {
      return true;
    }
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const businessKey = activeBusinessId || "no-active-business";
  const operatorName =
    activeStockSettings.operatorName?.trim() || "Hesap sahibi";
  const isSearchable = SEARCHABLE_MODULES.has(activeModule);

  useEffect(() => {
    const syncSettings = () => {
      setSecurity(readSecuritySettings());
      setRegional(readRegionalSettings());
      setReadNotifications(loadReadNotifications());
    };
    window.addEventListener("veripilot:settings-updated", syncSettings);
    window.addEventListener("storage", syncSettings);
    return () => {
      window.removeEventListener("veripilot:settings-updated", syncSettings);
      window.removeEventListener("storage", syncSettings);
    };
  }, []);

  useEffect(() => {
    if (!security.pinEnabled || !security.pinCode || !security.autoLockMinutes)
      return;
    if (isLocked) return;

    let timer: number;
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        try {
          sessionStorage.removeItem(STORAGE_KEYS.sessionUnlocked);
        } catch (error) {
          console.warn("Oturum kilidi temizlenemedi:", error);
        }
        setIsLocked(true);
      }, security.autoLockMinutes * 60 * 1000);
    };

    resetTimer();
    const events = ["mousedown", "keydown", "touchstart"];
    events.forEach((evt) => window.addEventListener(evt, resetTimer));
    return () => {
      window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [security, isLocked]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        if (isSearchable && searchInputRef.current) {
          event.preventDefault();
          searchInputRef.current.focus();
        }
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isSearchable]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.theme, darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.activeModule, activeModule);
  }, [activeModule]);

  useEffect(() => {
    writeStorage(
      STORAGE_KEYS.readNotifications,
      JSON.stringify(readNotifications),
    );
  }, [readNotifications]);

  useEffect(() => {
    if (!notificationOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setNotificationState({ open: false, businessId: activeBusinessId });
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotificationState({ open: false, businessId: activeBusinessId });
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [notificationOpen, activeBusinessId]);

  const handleNavigate = (moduleId: ModuleId) => {
    setActiveModule(moduleId);
    setSearchTerm("");
  };

  const handleManualLock = () => {
    const latestSec = readSecuritySettings();
    if (!latestSec.pinEnabled || !latestSec.pinCode) return;
    try {
      sessionStorage.removeItem(STORAGE_KEYS.sessionUnlocked);
    } catch (error) {
      console.warn("Oturum kilidi temizlenemedi:", error);
    }
    setSecurity(latestSec);
    setIsLocked(true);
  };

  const handleUnlock = () => {
    try {
      sessionStorage.setItem(STORAGE_KEYS.sessionUnlocked, "true");
    } catch (error) {
      console.warn("Oturum kilidi durumu kaydedilemedi:", error);
    }
    setIsLocked(false);
  };

  const notifications = useMemo<NotificationItem[]>(() => {
    const productMap = new Map(
      products.map((product) => [product.id, product]),
    );

    const stockAlerts: NotificationItem[] =
      activeStockSettings.autoAlertOnLowStock
        ? products
          .filter((product) => product.stock <= product.minimumStock)
          .map((product) => {
            const isEmpty = product.stock <= 0;
            const suggestion = getReorderSuggestion(
              product,
              stockMovements,
              activeStockSettings.defaultReorderMultiplier,
            );
            const unit = product.unit || "Adet";

            return {
              id: `${businessKey}:stock:${product.id}:${isEmpty ? "empty" : "low"}`,
              title: isEmpty
                ? "Stok tamamen tükendi!"
                : "Minimum stok seviyesi uyarısı",
              message: isEmpty
                ? `${product.name} stokta kalmadı (0). Önerilen yeniden sipariş: +${suggestion.suggestedQty} ${unit}.`
                : `${product.name} stoğu ${product.stock} (min: ${product.minimumStock}). Önerilen sipariş: +${suggestion.suggestedQty} ${unit}.`,
              createdAt: product.createdAt,
              module: "inventory",
              type: "stock",
            };
          })
        : [];

    const expiryAlerts: NotificationItem[] = stockLots
      .filter((lot) => lot.quantity > 0 && Boolean(lot.expiryDate))
      .flatMap((lot) => {
        const exp = getExpiryStatus(
          lot.expiryDate,
          activeStockSettings.expiryWarningDays,
        );
        if (exp.status !== "expired" && exp.status !== "expiring") return [];

        const product = productMap.get(lot.productId);
        return [
          {
            id: `${businessKey}:expiry:${lot.id}:${exp.status}`,
            title:
              exp.status === "expired"
                ? "Son kullanma tarihi geçti!"
                : "Son kullanma tarihi yaklaşıyor",
            message: `${product?.name || "Ürün"} (${lot.lotNumber || "Lot"}) — ${exp.label} (${lot.quantity} adet).`,
            createdAt: lot.createdAt,
            module: "inventory",
            type: "stock",
          },
        ];
      });

    const saleAlerts: NotificationItem[] = sales
      .filter((sale) => sale.status === "pending")
      .map((sale) => ({
        id: `${businessKey}:sale:${sale.id}`,
        title: "Bekleyen satış",
        message: `${sale.description || "Satış"} işlemi henüz tamamlanmadı.`,
        createdAt: sale.createdAt,
        module: "sales",
        type: "sale",
      }));

    return [...stockAlerts, ...expiryAlerts, ...saleAlerts].sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return (
        (Number.isNaN(dateB) ? 0 : dateB) - (Number.isNaN(dateA) ? 0 : dateA)
      );
    });
  }, [
    activeStockSettings.autoAlertOnLowStock,
    activeStockSettings.defaultReorderMultiplier,
    activeStockSettings.expiryWarningDays,
    businessKey,
    products,
    sales,
    stockLots,
    stockMovements,
  ]);

  const currentReadSet = useMemo(
    () => new Set(readNotifications[businessKey] || []),
    [readNotifications, businessKey],
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !currentReadSet.has(item.id)).length,
    [notifications, currentReadSet],
  );

  const markNotificationAsRead = (notificationId: string) => {
    setReadNotifications((current) => {
      const existing = current[businessKey] || [];
      if (existing.includes(notificationId)) return current;
      return {
        ...current,
        [businessKey]: [...existing, notificationId],
      };
    });
  };

  const markAllNotificationsAsRead = () => {
    setReadNotifications((current) => ({
      ...current,
      [businessKey]: [
        ...new Set([
          ...(current[businessKey] || []),
          ...notifications.map((item) => item.id),
        ]),
      ],
    }));
  };

  const handleNotificationClick = (notification: NotificationItem) => {
    markNotificationAsRead(notification.id);
    handleNavigate(notification.module);
    setNotificationOpen(false);
  };

  const renderActiveModule = () => {
    switch (activeModule) {
      case "settings":
        return <SettingsModule />;
      case "customers":
        return <CustomerModule searchTerm={searchTerm} />;
      case "inventory":
        return <InventoryModule searchTerm={searchTerm} />;
      case "sales":
        return <SalesModule searchTerm={searchTerm} />;
      case "reports":
        return <ReportsModule />;
      case "finance":
        return <FinanceModule searchTerm={searchTerm} />;
      case "ai":
        return <AIModule />;
      case "import":
        return <ImportModule />;
      case "dashboard":
      default:
        return (
          <Dashboard
            onNavigate={handleNavigate}
            numberLocale={regional.numberFormat}
          />
        );
    }
  };

  if (isLocked && security.pinEnabled && security.pinCode) {
    return (
      <LockScreen
        operatorName={operatorName}
        businessName={activeBusiness?.name || "VeriPilot"}
        expectedPin={security.pinCode}
        onUnlock={handleUnlock}
      />
    );
  }

  return (
    <div className={`vp-app ${darkMode ? "vp-dark" : ""}`}>
      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}

      <Sidebar
        activeModule={activeModule}
        onNavigate={handleNavigate}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        operatorName={operatorName}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <main className="vp-main">
        <header className="vp-topbar">
          <div className="vp-topbar-left">
            <button
              type="button"
              className="vp-icon-button vp-menu-button"
              onClick={() => setMobileOpen(true)}
              aria-label="Menüyü aç"
            >
              <Menu size={21} />
            </button>

            <div className="vp-breadcrumb">
              <span>VeriPilot</span>
              <span className="vp-breadcrumb-divider">/</span>
              <strong>
                {isEnglish
                  ? MODULE_TITLES_EN[activeModule]
                  : MODULE_TITLES[activeModule]}
              </strong>
            </div>
          </div>

          <div className="vp-topbar-actions">
            {isSearchable && (
              <label className="vp-search">
                <Search size={17} />
                <input
                  ref={searchInputRef}
                  type="search"
                  placeholder={isEnglish ? "Search... (Ctrl+K)" : "Ara... (Ctrl+K)"}
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    aria-label="Aramayı temizle"
                  >
                    <X size={15} />
                  </button>
                )}
              </label>
            )}

            {security.pinEnabled && security.pinCode && (
              <button
                type="button"
                className="vp-icon-button"
                onClick={handleManualLock}
                aria-label="Ekranı kilitle"
                title="Çalışma alanını kilitle"
              >
                <KeyRound size={18} />
              </button>
            )}

            <button
              type="button"
              className="vp-icon-button vp-theme-button"
              onClick={() => setDarkMode((current) => !current)}
              aria-label={darkMode ? "Açık temaya geç" : "Koyu temaya geç"}
              title={darkMode ? "Açık tema" : "Koyu tema"}
            >
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <div className="vp-notification-wrap" ref={notificationRef}>
              <button
                type="button"
                className={`vp-icon-button vp-notification-button ${notificationOpen ? "is-active" : ""}`}
                onClick={() => setNotificationOpen((current) => !current)}
                aria-label={`Bildirimler${unreadCount ? `, ${unreadCount} okunmamış` : ""}`}
                aria-expanded={notificationOpen}
                aria-controls="vp-notification-panel"
                title="Bildirimler"
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="vp-notification-count">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <section
                  className="vp-notification-panel"
                  id="vp-notification-panel"
                  aria-label="Bildirim merkezi"
                >
                  <div className="vp-notification-heading">
                    <div>
                      <h3>Bildirimler</h3>
                      <p>
                        {unreadCount > 0
                          ? `${unreadCount} okunmamış bildirim`
                          : "Tüm bildirimler okundu"}
                      </p>
                    </div>

                    <button
                      type="button"
                      className="vp-notification-close"
                      onClick={() => setNotificationOpen(false)}
                      aria-label="Bildirimleri kapat"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="vp-notification-mark-all"
                      onClick={markAllNotificationsAsRead}
                    >
                      <CheckCheck size={15} />
                      Tümünü okundu işaretle
                    </button>
                  )}

                  <div className="vp-notification-list">
                    {notifications.length === 0 ? (
                      <div className="vp-notification-empty">
                        <div className="vp-notification-empty-icon">
                          <Bell size={23} />
                        </div>
                        <strong>Yeni bildirimin yok</strong>
                        <span>
                          Kritik stok seviyeleri ve bekleyen satışlar burada
                          gösterilecek.
                        </span>
                      </div>
                    ) : (
                      notifications.map((notification) => {
                        const isRead = currentReadSet.has(notification.id);

                        return (
                          <button
                            key={notification.id}
                            type="button"
                            className={`vp-notification-item ${isRead ? "is-read" : "is-unread"}`}
                            onClick={() =>
                              handleNotificationClick(notification)
                            }
                          >
                            <span
                              className={`vp-notification-icon ${notification.type}`}
                            >
                              {notification.type === "stock" ? (
                                <AlertTriangle size={18} />
                              ) : (
                                <ShoppingCart size={18} />
                              )}
                            </span>

                            <span className="vp-notification-content">
                              <strong>{notification.title}</strong>
                              <span>{notification.message}</span>
                              <small>
                                <Clock size={12} />
                                {formatNotificationDate(
                                  notification.createdAt,
                                  regional.dateFormat,
                                )}
                              </small>
                            </span>

                            {!isRead && (
                              <span className="vp-notification-unread-dot" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>

                  {notifications.length > 0 && (
                    <div className="vp-notification-footer">
                      <span>{notifications.length} toplam bildirim</span>
                      <button
                        type="button"
                        onClick={() => setNotificationOpen(false)}
                      >
                        Kapat
                      </button>
                    </div>
                  )}
                </section>
              )}
            </div>

            <div className="vp-topbar-divider" />

            <div className="vp-topbar-user">
              <div className="vp-user-avatar">
                {getInitials(operatorName, "H")}
              </div>
              <div>
                <strong>{operatorName}</strong>
                <span>Yönetici</span>
              </div>
            </div>
          </div>
        </header>

        <div className="vp-content">
          <Suspense
            fallback={
              <div
                className="vp-panel"
                style={{ padding: "2rem", textAlign: "center" }}
              >
                {isEnglish ? "Loading module..." : "Modül yükleniyor..."}
              </div>
            }
          >
            {renderActiveModule()}
          </Suspense>
        </div>

        <footer className="vp-footer">
          <span>© {new Date().getFullYear()} VeriPilot</span>
          <span>
            {isEnglish
              ? "Your business intelligence control center."
              : "İşletmenin akıllı kontrol merkezi."}
          </span>
        </footer>
      </main>
    </div>
  );
}