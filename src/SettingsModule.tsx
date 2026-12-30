import {
  AlertTriangle,
  Bell,
  BrainCircuit,
  Building2,
  CheckCircle2,
  Coins,
  Database,
  Download,
  Globe,
  Info,
  KeyRound,
  Languages,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  useAppData,
  type Currency,
  type Language,
} from "./context/AppDataContext";

type SettingsSection =
  | "general"
  | "business"
  | "users"
  | "notifications"
  | "data"
  | "security"
  | "ai"
  | "integrations"
  | "system";

type TeamMember = {
  id: string;
  name: string;
  role: "admin" | "sales" | "inventory" | "finance";
  email: string;
  active: boolean;
};

type AISettingsState = {
  provider: "local" | "openai" | "gemini" | "anthropic";
  apiKey: string;
  allowSales: boolean;
  allowInventory: boolean;
  allowFinance: boolean;
  allowCustomers: boolean;
};

type IntegrationItem = {
  id: string;
  nameTr: string;
  nameEn: string;
  descTr: string;
  descEn: string;
  enabled: boolean;
  endpointOrKey: string;
};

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

const EXTRA_STORAGE_KEYS = {
  regional: "veripilot_settings_regional_v1",
  team: "veripilot_settings_team_v1",
  security: "veripilot_settings_security_v1",
  ai: "veripilot_settings_ai_v1",
  integrations: "veripilot_settings_integrations_v1",
} as const;

const SETTINGS_SECTIONS: SettingsSection[] = [
  "general",
  "business",
  "users",
  "notifications",
  "data",
  "security",
  "ai",
  "integrations",
  "system",
];

const SECTION_LABELS: Record<SettingsSection, { tr: string; en: string }> = {
  general: { tr: "Genel tercihler", en: "General preferences" },
  business: { tr: "İşletme profili", en: "Business profile" },
  users: { tr: "Kullanıcılar ve yetkiler", en: "Users and permissions" },
  notifications: { tr: "Bildirimler", en: "Notifications" },
  data: { tr: "Veri ve yedekleme", en: "Data and backup" },
  security: { tr: "Güvenlik", en: "Security" },
  ai: { tr: "Yapay zekâ", en: "Artificial intelligence" },
  integrations: { tr: "Entegrasyonlar", en: "Integrations" },
  system: { tr: "Sistem bilgileri", en: "System information" },
};

const SECTION_ICONS: Record<SettingsSection, LucideIcon> = {
  general: Settings2,
  business: Building2,
  users: Users,
  notifications: Bell,
  data: Database,
  security: ShieldCheck,
  ai: BrainCircuit,
  integrations: Plug,
  system: Info,
};

const DEFAULT_INTEGRATIONS: IntegrationItem[] = [
  {
    id: "efatura",
    nameTr: "E-Fatura / Ön Muhasebe",
    nameEn: "E-Invoice / Accounting",
    descTr: "Satış ve gider faturalarını muhasebe sistemine aktar.",
    descEn: "Sync sales and expense invoices with accounting software.",
    enabled: false,
    endpointOrKey: "",
  },
  {
    id: "ecommerce",
    nameTr: "E-Ticaret Pazaryeri",
    nameEn: "E-Commerce Marketplace",
    descTr: "Sipariş ve stok miktarlarını otomatik eşitle.",
    descEn: "Automatically synchronize orders and stock levels.",
    enabled: false,
    endpointOrKey: "",
  },
  {
    id: "pos",
    nameTr: "POS & Ödeme Sistemleri",
    nameEn: "POS & Payment Gateways",
    descTr: "Mağaza içi tahsilatları satış modülüne yansıt.",
    descEn: "Reflect in-store payments directly into the sales module.",
    enabled: false,
    endpointOrKey: "",
  },
  {
    id: "webhook",
    nameTr: "Özel Webhook / E-Posta Bildirimi",
    nameEn: "Custom Webhook / Email Alerts",
    descTr: "Kritik stok ve günlük özet raporlarını harici adrese gönder.",
    descEn: "Send low-stock alerts and daily summaries to an external endpoint.",
    enabled: false,
    endpointOrKey: "",
  },
];

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event("veripilot:settings-updated"));
  } catch (error) {
    console.warn("Ayarlar kaydedilemedi:", error);
  }
}

async function hashPinCode(rawPin: string): Promise<string> {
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
    console.warn("PIN özetleme kullanılamadı:", error);
  }
  return `plain:${trimmed}`;
}

export default function SettingsModule() {
  const {
    language,
    setLanguage,
    activeBusiness,
    updateBusiness,
    addBusiness,
    setActiveBusiness,
    businesses,
    activeStockSettings,
    updateStockSettings,
    customers,
    categories,
    suppliers,
    warehouses,
    products,
    stockMovements,
    stockLots,
    stockCounts,
    sales,
    expenses,
    restoreBusinessBackup,
    resetActiveBusiness,
  } = useAppData();

  const [activeSection, setActiveSection] =
    useState<SettingsSection>("general");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  // İşletme profili state'leri
  const [businessName, setBusinessName] = useState(
    activeBusiness?.name || "",
  );
  const [newBusinessName, setNewBusinessName] = useState("");
  const [newBusinessCurrency, setNewBusinessCurrency] =
    useState<Currency>("TRY");

  // Veri sıfırlama onay state'i
  const [resetConfirmText, setResetConfirmText] = useState("");

  // Bölgesel ayarlar
  const [regional, setRegional] = useState<RegionalSettingsState>(() =>
    readJsonStorage<RegionalSettingsState>(EXTRA_STORAGE_KEYS.regional, {
      dateFormat: "DD.MM.YYYY",
      numberFormat: "tr-TR",
    }),
  );

  // Kullanıcılar & operatör
  const [operatorName, setOperatorName] = useState(
    activeStockSettings.operatorName || "",
  );
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() =>
    readJsonStorage<TeamMember[]>(EXTRA_STORAGE_KEYS.team, []),
  );
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<TeamMember["role"]>("sales");

  // Bildirim & Stok Otomasyonu state'leri
  const [autoAlertOnLowStock, setAutoAlertOnLowStock] = useState<boolean>(
    activeStockSettings.autoAlertOnLowStock ?? true,
  );
  const [expiryWarningDays, setExpiryWarningDays] = useState<number>(
    activeStockSettings.expiryWarningDays ?? 14,
  );
  const [defaultReorderMultiplier, setDefaultReorderMultiplier] =
    useState<number>(activeStockSettings.defaultReorderMultiplier ?? 2);

  // Güvenlik state'leri
  const [security, setSecurity] = useState<SecuritySettingsState>(() =>
    readJsonStorage<SecuritySettingsState>(EXTRA_STORAGE_KEYS.security, {
      pinEnabled: false,
      pinCode: "",
      autoLockMinutes: 30,
      auditLogging: true,
    }),
  );
  const [pinInput, setPinInput] = useState("");

  // Yapay Zekâ state'leri
  const [aiSettings, setAiSettings] = useState<AISettingsState>(() =>
    readJsonStorage<AISettingsState>(EXTRA_STORAGE_KEYS.ai, {
      provider: "local",
      apiKey: "",
      allowSales: true,
      allowInventory: true,
      allowFinance: true,
      allowCustomers: false,
    }),
  );

  // Entegrasyonlar state'leri
  const [integrations, setIntegrations] = useState<IntegrationItem[]>(() =>
    readJsonStorage<IntegrationItem[]>(
      EXTRA_STORAGE_KEYS.integrations,
      DEFAULT_INTEGRATIONS,
    ),
  );

  const restoreInputRef = useRef<HTMLInputElement>(null);
  const isEnglish = language === "en";

  useEffect(() => {
    setBusinessName(activeBusiness?.name || "");
    setResetConfirmText("");
  }, [activeBusiness?.id, activeBusiness?.name]);

  useEffect(() => {
    setOperatorName(activeStockSettings.operatorName || "");
    setAutoAlertOnLowStock(activeStockSettings.autoAlertOnLowStock ?? true);
    setExpiryWarningDays(activeStockSettings.expiryWarningDays ?? 14);
    setDefaultReorderMultiplier(
      activeStockSettings.defaultReorderMultiplier ?? 2,
    );
  }, [activeStockSettings]);

  const showMessage = (
    text: string,
    type: "success" | "error" = "success",
  ) => {
    setMessage(text);
    setMessageType(type);
  };

  // --- GENEL TERCİHLER ---
  const handleLanguageChange = (nextLanguage: Language) => {
    setLanguage(nextLanguage);
    showMessage(
      nextLanguage === "en"
        ? "Language preference saved."
        : "Dil tercihin kaydedildi.",
    );
  };

  const handleCurrencyChange = (currency: Currency) => {
    if (!activeBusiness) return;
    updateBusiness(activeBusiness.id, { currency });
    showMessage(
      isEnglish
        ? "Business currency saved."
        : "İşletmenin para birimi kaydedildi.",
    );
  };

  const handleRegionalSave = (next: RegionalSettingsState) => {
    setRegional(next);
    writeJsonStorage(EXTRA_STORAGE_KEYS.regional, next);
    showMessage(
      isEnglish
        ? "Regional preferences updated."
        : "Bölgesel gösterim tercihleri güncellendi.",
    );
  };

  // --- İŞLETME PROFİLİ ---
  const handleBusinessSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeBusiness) return;

    const trimmedName = businessName.trim();
    if (!trimmedName) {
      showMessage(
        isEnglish
          ? "Business name cannot be empty."
          : "İşletme adı boş bırakılamaz.",
        "error",
      );
      return;
    }

    updateBusiness(activeBusiness.id, { name: trimmedName });
    showMessage(
      isEnglish
        ? "Business information saved."
        : "İşletme bilgileri kaydedildi.",
    );
  };

  const handleCreateBusiness = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newBusinessName.trim();
    if (!trimmed) {
      showMessage(
        isEnglish
          ? "Please enter a name for the new business."
          : "Yeni işletme için bir ad girin.",
        "error",
      );
      return;
    }

    const created = addBusiness(trimmed, newBusinessCurrency);
    setActiveBusiness(created.id);
    setNewBusinessName("");
    showMessage(
      isEnglish
        ? `"${created.name}" created and selected as active business.`
        : `"${created.name}" oluşturuldu ve aktif işletme olarak seçildi.`,
    );
  };

  // --- KULLANICILAR VE YETKİLER ---
  const handleOperatorSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = operatorName.trim();
    if (!trimmed) {
      showMessage(
        isEnglish
          ? "Operator name cannot be empty."
          : "Hesap sahibi adı boş bırakılamaz.",
        "error",
      );
      return;
    }
    updateStockSettings({ operatorName: trimmed });
    showMessage(
      isEnglish
        ? "Account owner display name updated."
        : "Hesap sahibi görünen adı güncellendi.",
    );
  };

  const handleAddTeamMember = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = memberName.trim();
    if (!trimmedName) {
      showMessage(
        isEnglish ? "Member name is required." : "Ekip üyesi adı zorunludur.",
        "error",
      );
      return;
    }

    const updated: TeamMember[] = [
      ...teamMembers,
      {
        id: `member_${Date.now()}`,
        name: trimmedName,
        email: memberEmail.trim(),
        role: memberRole,
        active: true,
      },
    ];
    setTeamMembers(updated);
    writeJsonStorage(EXTRA_STORAGE_KEYS.team, updated);
    setMemberName("");
    setMemberEmail("");
    showMessage(
      isEnglish
        ? "Team member added to workspace."
        : "Ekip üyesi çalışma alanına eklendi.",
    );
  };

  const handleToggleTeamMember = (id: string) => {
    const updated = teamMembers.map((m) =>
      m.id === id ? { ...m, active: !m.active } : m,
    );
    setTeamMembers(updated);
    writeJsonStorage(EXTRA_STORAGE_KEYS.team, updated);
  };

  const handleRemoveTeamMember = (id: string) => {
    const updated = teamMembers.filter((m) => m.id !== id);
    setTeamMembers(updated);
    writeJsonStorage(EXTRA_STORAGE_KEYS.team, updated);
    showMessage(
      isEnglish ? "Team member removed." : "Ekip üyesi listeden kaldırıldı.",
    );
  };

  // --- BİLDİRİMLER ---
  const handleNotificationSettingsSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const safeExpiryDays = Math.max(
      1,
      Math.min(365, Number(expiryWarningDays) || 14),
    );
    const safeMultiplier = Math.max(
      1,
      Math.min(10, Number(defaultReorderMultiplier) || 2),
    );

    updateStockSettings({
      autoAlertOnLowStock,
      expiryWarningDays: safeExpiryDays,
      defaultReorderMultiplier: safeMultiplier,
    });

    showMessage(
      isEnglish
        ? "Notification and stock alert rules saved."
        : "Bildirim ve stok uyarı kuralları kaydedildi.",
    );
  };

  const handleResetReadNotifications = () => {
    try {
      localStorage.removeItem("veripilot_notification_read_v1");
      window.dispatchEvent(new Event("veripilot:settings-updated"));
    } catch (error) {
      console.warn("Bildirim geçmişi sıfırlanamadı:", error);
    }
    showMessage(
      isEnglish
        ? "Read notification history cleared. Open notifications to see all active alerts."
        : "Okunmuş bildirim geçmişi sıfırlandı. Tüm aktif uyarılar yeniden görünür hale getirildi.",
    );
  };

  // --- VERİ VE YEDEKLEME ---
  const handleBackupExport = () => {
    if (!activeBusiness) {
      showMessage(
        isEnglish
          ? "No active business selected."
          : "Aktif işletme seçilmedi.",
        "error",
      );
      return;
    }

    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(
      now.getMonth() + 1,
    ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const backup = {
      application: "VeriPilot",
      backupType: "active-business",
      exportedAt: now.toISOString(),
      business: activeBusiness,
      data: {
        customers,
        categories,
        suppliers,
        warehouses,
        products,
        stockMovements,
        stockLots,
        stockCounts,
        sales,
        expenses,
      },
    };

    const file = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    const safeName =
      activeBusiness.name.trim().replace(/[^a-z0-9-_]/gi, "_") || "Isletme";

    link.href = url;
    link.download = `VeriPilot_${safeName}_Yedek_${localDate}.json`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showMessage(
      isEnglish
        ? "A backup file for the active business has been downloaded."
        : "Aktif işletmenin yedek dosyası indirildi.",
    );
  };

  const handleBackupRestore = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (parsed?.application !== "VeriPilot" || !parsed?.data) {
        showMessage(
          isEnglish
            ? "Invalid VeriPilot backup file format."
            : "Geçersiz VeriPilot yedek dosyası biçimi.",
          "error",
        );
        return;
      }

      const restoredCount = restoreBusinessBackup(parsed.data);

      showMessage(
        isEnglish
          ? `Backup restored successfully (${restoredCount} records imported).`
          : `Yedek başarıyla geri yüklendi (${restoredCount} kayıt aktarıldı).`,
      );
    } catch {
      showMessage(
        isEnglish
          ? "Could not read backup file. Make sure it is a valid JSON file."
          : "Yedek dosyası okunamadı. Geçerli bir JSON dosyası seçtiğinizden emin olun.",
        "error",
      );
    } finally {
      event.target.value = "";
    }
  };

  const handleResetActiveBusinessData = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeBusiness) return;

    if (resetConfirmText.trim() !== activeBusiness.name.trim()) {
      showMessage(
        isEnglish
          ? `Please type "${activeBusiness.name}" exactly to confirm.`
          : `Onaylamak için işletme adını ("${activeBusiness.name}") eksiksiz yazın.`,
        "error",
      );
      return;
    }

    const totalBefore = resetActiveBusiness();

    setResetConfirmText("");
    showMessage(
      isEnglish
        ? `Workspace cleared (${totalBefore} records removed from "${activeBusiness.name}").`
        : `"${activeBusiness.name}" işletmesine ait ${totalBefore} kayıt temizlendi.`,
    );
  };

  // --- GÜVENLİK ---
  const handleSecuritySave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      security.pinEnabled &&
      pinInput.trim().length < 4 &&
      !security.pinCode
    ) {
      showMessage(
        isEnglish
          ? "PIN code must be at least 4 digits."
          : "PIN kodu en az 4 haneli olmalıdır.",
        "error",
      );
      return;
    }

    const hashedNewPin = pinInput.trim() ? await hashPinCode(pinInput) : "";
    const updated: SecuritySettingsState = {
      ...security,
      pinCode: security.pinEnabled
        ? hashedNewPin || security.pinCode
        : "",
    };

    setSecurity(updated);
    setPinInput("");
    writeJsonStorage(EXTRA_STORAGE_KEYS.security, updated);
    showMessage(
      isEnglish
        ? "Security settings saved."
        : "Güvenlik ayarları kaydedildi.",
    );
  };

  // --- YAPAY ZEKÂ ---
  const handleAiSettingsSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    writeJsonStorage(EXTRA_STORAGE_KEYS.ai, aiSettings);
    showMessage(
      isEnglish
        ? "VeriPilot AI preferences and data permissions saved."
        : "VeriPilot AI tercihleri ve veri erişim izinleri kaydedildi.",
    );
  };

  // --- ENTEGRASYONLAR ---
  const handleIntegrationToggle = (id: string) => {
    const updated = integrations.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item,
    );
    setIntegrations(updated);
    writeJsonStorage(EXTRA_STORAGE_KEYS.integrations, updated);
  };

  const handleIntegrationKeyChange = (id: string, value: string) => {
    setIntegrations((current) =>
      current.map((item) =>
        item.id === id ? { ...item, endpointOrKey: value } : item,
      ),
    );
  };

  const handleIntegrationsSave = () => {
    writeJsonStorage(EXTRA_STORAGE_KEYS.integrations, integrations);
    showMessage(
      isEnglish
        ? "Integration configurations saved."
        : "Entegrasyon yapılandırmaları kaydedildi.",
    );
  };

  // --- SİSTEM BİLGİLERİ ---
  const storageStats = useMemo(() => {
    let totalBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i) || "";
        const val = localStorage.getItem(key) || "";
        totalBytes += (key.length + val.length) * 2;
      }
    } catch (error) {
      console.warn("Depolama boyutu hesaplanamadı:", error);
    }
    return {
      kb: (totalBytes / 1024).toFixed(1),
      totalRecords:
        customers.length +
        products.length +
        sales.length +
        expenses.length +
        stockMovements.length,
    };
  }, [
    customers.length,
    products.length,
    sales.length,
    expenses.length,
    stockMovements.length,
  ]);

  const roleLabels: Record<TeamMember["role"], { tr: string; en: string }> = {
    admin: { tr: "Yönetici (Tam Yetki)", en: "Admin (Full Access)" },
    sales: { tr: "Satış ve Müşteri", en: "Sales & CRM" },
    inventory: { tr: "Stok ve Depo", en: "Inventory & Warehouse" },
    finance: { tr: "Finans ve Raporlar", en: "Finance & Reports" },
  };

  const renderGeneral = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Languages size={20} />
          </div>
          <div>
            <h3>{isEnglish ? "Application language" : "Uygulama dili"}</h3>
            <p>
              {isEnglish
                ? "Choose the language used in VeriPilot."
                : "VeriPilot'ta kullanmak istediğin dili seç."}
            </p>
          </div>
        </div>

        <label className="vp-field">
          <span>{isEnglish ? "Display language" : "Görüntüleme dili"}</span>
          <select
            value={language}
            onChange={(event) =>
              handleLanguageChange(event.target.value as Language)
            }
          >
            <option value="tr">Türkçe</option>
            <option value="en">English</option>
          </select>
        </label>

        <p className="vp-settings-note">
          {isEnglish
            ? "Your language preference is saved immediately across the workspace."
            : "Dil tercihin çalışma alanında anında kaydedilir."}
        </p>
      </article>

      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Coins size={20} />
          </div>
          <div>
            <h3>{isEnglish ? "Business currency" : "İşletme para birimi"}</h3>
            <p>
              {isEnglish
                ? "Currency used for this business."
                : "Aktif işletmenin kullanacağı para birimi."}
            </p>
          </div>
        </div>

        {activeBusiness ? (
          <>
            <label className="vp-field">
              <span>{isEnglish ? "Currency" : "Para birimi"}</span>
              <select
                value={activeBusiness.currency}
                onChange={(event) =>
                  handleCurrencyChange(event.target.value as Currency)
                }
              >
                <option value="TRY">TRY — Türk lirası (₺)</option>
                <option value="USD">USD — US dollar ($)</option>
                <option value="EUR">EUR — Euro (€)</option>
              </select>
            </label>
            <p className="vp-settings-note">
              {isEnglish
                ? "This changes currency formatting across dashboards and reports."
                : "Bu seçim genel bakış ve raporlardaki para birimi gösterimini günceller."}
            </p>
          </>
        ) : (
          <p className="vp-settings-note">
            {isEnglish ? "No active business." : "Aktif işletme bulunamadı."}
          </p>
        )}
      </article>

      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Globe size={20} />
          </div>
          <div>
            <h3>{isEnglish ? "Regional settings" : "Bölgesel ayarlar"}</h3>
            <p>
              {isEnglish
                ? "Configure date and number display conventions."
                : "Tarih ve sayı gösterim biçimlerini düzenle."}
            </p>
          </div>
        </div>

        <label className="vp-field">
          <span>{isEnglish ? "Date format" : "Tarih biçimi"}</span>
          <select
            value={regional.dateFormat}
            onChange={(event) =>
              handleRegionalSave({
                ...regional,
                dateFormat: event.target
                  .value as RegionalSettingsState["dateFormat"],
              })
            }
          >
            <option value="DD.MM.YYYY">GG.AA.YYYY (31.12.2026)</option>
            <option value="YYYY-MM-DD">YYYY-AA-GG (2026-12-31)</option>
            <option value="MM/DD/YYYY">AA/GG/YYYY (12/31/2026)</option>
          </select>
        </label>

        <label className="vp-field">
          <span>{isEnglish ? "Number format" : "Sayı biçimi"}</span>
          <select
            value={regional.numberFormat}
            onChange={(event) =>
              handleRegionalSave({
                ...regional,
                numberFormat: event.target
                  .value as RegionalSettingsState["numberFormat"],
              })
            }
          >
            <option value="tr-TR">1.234,56 (Türkçe)</option>
            <option value="en-US">1,234.56 (Uluslararası)</option>
          </select>
        </label>
      </article>
    </div>
  );

  const renderBusiness = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Building2 size={20} />
          </div>
          <div>
            <h3>{isEnglish ? "Business profile" : "İşletme profili"}</h3>
            <p>
              {isEnglish
                ? "Update the name of your active business."
                : "Aktif işletmenin temel bilgilerini düzenle."}
            </p>
          </div>
        </div>

        {activeBusiness ? (
          <form onSubmit={handleBusinessSave}>
            <label className="vp-field">
              <span>{isEnglish ? "Business name" : "İşletme adı"}</span>
              <input
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                placeholder={isEnglish ? "Business name" : "İşletme adı"}
                maxLength={100}
              />
            </label>

            <div className="vp-settings-info-row">
              <span>
                {isEnglish ? "Business currency" : "İşletme para birimi"}
              </span>
              <strong>{activeBusiness.currency}</strong>
            </div>

            <div className="vp-settings-info-row">
              <span>{isEnglish ? "Created" : "Oluşturulma tarihi"}</span>
              <strong>
                {new Date(activeBusiness.createdAt).toLocaleDateString(
                  isEnglish ? "en-US" : "tr-TR",
                )}
              </strong>
            </div>

            <button type="submit" className="vp-primary-button">
              <Save size={17} />
              {isEnglish ? "Save changes" : "Değişiklikleri kaydet"}
            </button>
          </form>
        ) : (
          <p className="vp-settings-note">
            {isEnglish
              ? "No active business selected."
              : "Aktif işletme seçilmedi."}
          </p>
        )}
      </article>

      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Plus size={20} />
          </div>
          <div>
            <h3>
              {isEnglish ? "Add new business" : "Yeni işletme çalışma alanı"}
            </h3>
            <p>
              {isEnglish
                ? "Create a separate workspace for another branch or company."
                : "Başka bir şube veya şirket için ayrı çalışma alanı oluştur."}
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateBusiness}>
          <label className="vp-field">
            <span>{isEnglish ? "New business name" : "Yeni işletme adı"}</span>
            <input
              value={newBusinessName}
              onChange={(event) => setNewBusinessName(event.target.value)}
              placeholder={
                isEnglish ? "e.g. VeriPilot Şube 2" : "Örn: VeriPilot Merkez Şube"
              }
              maxLength={100}
            />
          </label>

          <label className="vp-field">
            <span>{isEnglish ? "Currency" : "Para birimi"}</span>
            <select
              value={newBusinessCurrency}
              onChange={(event) =>
                setNewBusinessCurrency(event.target.value as Currency)
              }
            >
              <option value="TRY">TRY (₺)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </label>

          <button type="submit" className="vp-primary-button">
            <Plus size={17} />
            {isEnglish ? "Create business" : "İşletme oluştur"}
          </button>
        </form>

        {businesses.length > 1 && (
          <div style={{ marginTop: "1rem" }}>
            <div className="vp-settings-info-row">
              <span>
                {isEnglish ? "Registered businesses" : "Kayıtlı işletmeler"}
              </span>
              <strong>{businesses.length}</strong>
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.5rem",
                marginTop: "0.5rem",
              }}
            >
              {businesses.map((biz) => (
                <button
                  key={biz.id}
                  type="button"
                  className={
                    biz.id === activeBusiness?.id
                      ? "vp-primary-button"
                      : "vp-secondary-button"
                  }
                  onClick={() => {
                    setActiveBusiness(biz.id);
                    showMessage(
                      isEnglish
                        ? `Switched to "${biz.name}".`
                        : `"${biz.name}" işletmesine geçildi.`,
                    );
                  }}
                >
                  {biz.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );

  const renderUsers = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Users size={20} />
          </div>
          <div>
            <h3>{isEnglish ? "Account owner" : "Hesap sahibi ve operatör"}</h3>
            <p>
              {isEnglish
                ? "Name shown in the top bar and stock movement logs."
                : "Üst menüde ve stok hareket kayıtlarında görünen yönetici adı."}
            </p>
          </div>
        </div>

        <form onSubmit={handleOperatorSave}>
          <label className="vp-field">
            <span>{isEnglish ? "Display name" : "Görünen ad"}</span>
            <input
              value={operatorName}
              onChange={(event) => setOperatorName(event.target.value)}
              placeholder={isEnglish ? "Account owner" : "Hesap sahibi"}
              maxLength={60}
            />
          </label>

          <div className="vp-settings-info-row">
            <span>{isEnglish ? "Role" : "Yetki düzeyi"}</span>
            <strong>{isEnglish ? "Administrator" : "Yönetici"}</strong>
          </div>

          <button type="submit" className="vp-primary-button">
            <Save size={17} />
            {isEnglish ? "Save profile" : "Profili kaydet"}
          </button>
        </form>
      </article>

      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <UserPlus size={20} />
          </div>
          <div>
            <h3>
              {isEnglish ? "Team members & roles" : "Ekip üyeleri ve roller"}
            </h3>
            <p>
              {isEnglish
                ? "Define staff roles and workspace access permissions."
                : "Personel rollerini ve modül erişim yetkilerini tanımla."}
            </p>
          </div>
        </div>

        <form onSubmit={handleAddTeamMember}>
          <label className="vp-field">
            <span>{isEnglish ? "Full name" : "Ad Soyad"}</span>
            <input
              value={memberName}
              onChange={(event) => setMemberName(event.target.value)}
              placeholder={
                isEnglish ? "e.g. Ahmet Yılmaz" : "Örn: Ahmet Yılmaz"
              }
              maxLength={60}
            />
          </label>

          <label className="vp-field">
            <span>
              {isEnglish ? "Email (optional)" : "E-posta (isteğe bağlı)"}
            </span>
            <input
              type="email"
              value={memberEmail}
              onChange={(event) => setMemberEmail(event.target.value)}
              placeholder="personel@isletme.com"
            />
          </label>

          <label className="vp-field">
            <span>{isEnglish ? "Permission role" : "Yetki rolü"}</span>
            <select
              value={memberRole}
              onChange={(event) =>
                setMemberRole(event.target.value as TeamMember["role"])
              }
            >
              <option value="admin">
                {isEnglish ? roleLabels.admin.en : roleLabels.admin.tr}
              </option>
              <option value="sales">
                {isEnglish ? roleLabels.sales.en : roleLabels.sales.tr}
              </option>
              <option value="inventory">
                {isEnglish ? roleLabels.inventory.en : roleLabels.inventory.tr}
              </option>
              <option value="finance">
                {isEnglish ? roleLabels.finance.en : roleLabels.finance.tr}
              </option>
            </select>
          </label>

          <button type="submit" className="vp-primary-button">
            <UserPlus size={17} />
            {isEnglish ? "Add member" : "Üye ekle"}
          </button>
        </form>

        {teamMembers.length > 0 && (
          <ul
            className="vp-settings-feature-list"
            style={{ marginTop: "1rem" }}
          >
            {teamMembers.map((member) => (
              <li
                key={member.id}
                style={{
                  justifyContent: "space-between",
                  opacity: member.active ? 1 : 0.55,
                }}
              >
                <div>
                  <strong>{member.name}</strong>{" "}
                  <span>
                    —{" "}
                    {isEnglish
                      ? roleLabels[member.role].en
                      : roleLabels[member.role].tr}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "0.4rem" }}>
                  <button
                    type="button"
                    className="vp-secondary-button"
                    onClick={() => handleToggleTeamMember(member.id)}
                  >
                    {member.active
                      ? isEnglish
                        ? "Active"
                        : "Aktif"
                      : isEnglish
                        ? "Passive"
                        : "Pasif"}
                  </button>
                  <button
                    type="button"
                    className="vp-secondary-button"
                    onClick={() => handleRemoveTeamMember(member.id)}
                    aria-label="Kaldır"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );

  const renderNotifications = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card vp-settings-business">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Bell size={20} />
          </div>
          <div>
            <h3>
              {isEnglish
                ? "Notification & stock alert rules"
                : "Bildirim ve stok uyarı kuralları"}
            </h3>
            <p>
              {isEnglish
                ? "Control when alerts appear in the top notification center."
                : "Üst bildirim merkezinde hangi uyarıların otomatik üretileceğini yönet."}
            </p>
          </div>
        </div>

        <form onSubmit={handleNotificationSettingsSave}>
          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={autoAlertOnLowStock}
              onChange={(event) => setAutoAlertOnLowStock(event.target.checked)}
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish
                ? "Enable automatic low-stock and out-of-stock alerts"
                : "Kritik ve tükenen stok seviyelerinde otomatik uyarı oluştur"}
            </span>
          </label>

          <label className="vp-field">
            <span>
              {isEnglish
                ? "Expiry date warning threshold (days)"
                : "Son kullanma tarihi uyarı eşiği (gün)"}
            </span>
            <input
              type="number"
              min={1}
              max={365}
              value={expiryWarningDays}
              onChange={(event) =>
                setExpiryWarningDays(Number(event.target.value))
              }
            />
          </label>

          <label className="vp-field">
            <span>
              {isEnglish
                ? "Default reorder multiplier (× minimum stock)"
                : "Varsayılan yeniden sipariş çarpanı (× minimum stok)"}
            </span>
            <input
              type="number"
              min={1}
              max={10}
              step={0.5}
              value={defaultReorderMultiplier}
              onChange={(event) =>
                setDefaultReorderMultiplier(Number(event.target.value))
              }
            />
          </label>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            <button type="submit" className="vp-primary-button">
              <Save size={17} />
              {isEnglish ? "Save rules" : "Kuralları kaydet"}
            </button>

            <button
              type="button"
              className="vp-secondary-button"
              onClick={handleResetReadNotifications}
            >
              <RefreshCw size={16} />
              {isEnglish
                ? "Reset read notifications"
                : "Okunmuş bildirimleri sıfırla"}
            </button>
          </div>
        </form>
      </article>
    </div>
  );

  const renderData = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Download size={20} />
          </div>
          <div>
            <h3>
              {isEnglish
                ? "Export business backup"
                : "Aktif işletme yedeğini indir"}
            </h3>
            <p>
              {isEnglish
                ? "Download a JSON copy of all records in the active business."
                : "Aktif işletmenin tüm kayıtlarını JSON dosyası olarak bilgisayarına indir."}
            </p>
          </div>
        </div>

        <div className="vp-settings-backup-counts">
          <div>
            <strong>{customers.length}</strong>
            <span>{isEnglish ? "Customers" : "Müşteri"}</span>
          </div>
          <div>
            <strong>{products.length}</strong>
            <span>{isEnglish ? "Products" : "Ürün"}</span>
          </div>
          <div>
            <strong>{sales.length}</strong>
            <span>{isEnglish ? "Sales" : "Satış"}</span>
          </div>
          <div>
            <strong>{expenses.length}</strong>
            <span>{isEnglish ? "Expenses" : "Gider"}</span>
          </div>
        </div>

        <button
          type="button"
          className="vp-primary-button"
          onClick={handleBackupExport}
          disabled={!activeBusiness}
        >
          <Download size={17} />
          {isEnglish
            ? "Download backup (.json)"
            : "Yedek dosyasını indir (.json)"}
        </button>
      </article>

      <article className="vp-settings-card">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Upload size={20} />
          </div>
          <div>
            <h3>{isEnglish ? "Restore from backup" : "Yedekten geri yükle"}</h3>
            <p>
              {isEnglish
                ? "Import records from a previously exported VeriPilot JSON backup."
                : "Daha önce indirilen VeriPilot JSON yedek dosyasından kayıtları içe aktar."}
            </p>
          </div>
        </div>

        <input
          ref={restoreInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleBackupRestore}
          style={{ display: "none" }}
        />

        <button
          type="button"
          className="vp-secondary-button"
          onClick={() => restoreInputRef.current?.click()}
          disabled={!activeBusiness}
        >
          <Upload size={17} />
          {isEnglish ? "Select JSON backup file" : "JSON yedek dosyası seç"}
        </button>

        <p className="vp-settings-note">
          {isEnglish
            ? "Records in the backup file are appended to the active business workspace."
            : "Seçilen yedek dosyasındaki müşteri, ürün, satış ve gider kayıtları aktif işletmeye aktarılır."}
        </p>
      </article>

      <article
        className="vp-settings-card vp-settings-business"
        style={{ borderColor: "rgba(239, 68, 68, 0.35)" }}
      >
        <div className="vp-settings-card-heading">
          <div
            className="vp-settings-icon"
            style={{
              background: "rgba(239, 68, 68, 0.12)",
              color: "#ef4444",
            }}
          >
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3>
              {isEnglish
                ? "Danger zone — Reset workspace data"
                : "Tehlikeli bölge — İşletme verilerini sıfırla"}
            </h3>
            <p>
              {isEnglish
                ? "Permanently remove all customers, products, sales, and expenses of the active business."
                : "Aktif işletmeye ait tüm müşteri, ürün, satış ve gider kayıtlarını kalıcı olarak temizle."}
            </p>
          </div>
        </div>

        {activeBusiness ? (
          <form onSubmit={handleResetActiveBusinessData}>
            <label className="vp-field">
              <span>
                {isEnglish
                  ? `Type "${activeBusiness.name}" to confirm deletion`
                  : `Silme işlemini onaylamak için "${activeBusiness.name}" yazın`}
              </span>
              <input
                value={resetConfirmText}
                onChange={(event) => setResetConfirmText(event.target.value)}
                placeholder={activeBusiness.name}
              />
            </label>

            <button
              type="submit"
              className="vp-secondary-button"
              disabled={
                resetConfirmText.trim() !== activeBusiness.name.trim()
              }
              style={{
                borderColor: "rgba(239, 68, 68, 0.45)",
                color: "#ef4444",
              }}
            >
              <Trash2 size={16} />
              {isEnglish
                ? "Clear all records in active business"
                : "Aktif işletme verilerini tamamen temizle"}
            </button>
          </form>
        ) : (
          <p className="vp-settings-note">
            {isEnglish ? "No active business." : "Aktif işletme seçilmedi."}
          </p>
        )}
      </article>
    </div>
  );

  const renderSecurity = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card vp-settings-business">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3>
              {isEnglish ? "Workspace security" : "Çalışma alanı güvenliği"}
            </h3>
            <p>
              {isEnglish
                ? "Manage access lock, session timeout, and activity logging."
                : "Erişim kilidi, oturum zaman aşımı ve işlem denetim ayarlarını yönet."}
            </p>
          </div>
        </div>

        <div className="vp-settings-info-row">
          <span>{isEnglish ? "PIN lock status" : "PIN kilidi durumu"}</span>
          <strong
            style={{
              color:
                security.pinEnabled && security.pinCode ? "#10b981" : "#64748b",
            }}
          >
            {security.pinEnabled && security.pinCode
              ? isEnglish
                ? "Active"
                : "Aktif (Üst menüden kilitlenebilir)"
              : isEnglish
                ? "Disabled"
                : "Devre dışı"}
          </strong>
        </div>

        <form onSubmit={handleSecuritySave}>
          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={security.pinEnabled}
              onChange={(event) =>
                setSecurity({ ...security, pinEnabled: event.target.checked })
              }
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish
                ? "Require workspace PIN protection"
                : "Çalışma alanı PIN korumasını etkinleştir"}
            </span>
          </label>

          {security.pinEnabled && (
            <label className="vp-field">
              <span>
                {security.pinCode
                  ? isEnglish
                    ? "New PIN code (leave blank to keep current)"
                    : "Yeni PIN kodu (mevcut PIN'i korumak için boş bırak)"
                  : isEnglish
                    ? "Set 4–8 digit PIN code"
                    : "4–8 haneli PIN kodu belirle"}
              </span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pinInput}
                onChange={(event) => setPinInput(event.target.value)}
                placeholder="••••"
              />
            </label>
          )}

          <label className="vp-field">
            <span>
              {isEnglish
                ? "Auto-lock inactivity timeout"
                : "Hareketsizlik oturum kilidi süresi"}
            </span>
            <select
              value={security.autoLockMinutes}
              onChange={(event) =>
                setSecurity({
                  ...security,
                  autoLockMinutes: Number(event.target.value),
                })
              }
            >
              <option value={15}>15 {isEnglish ? "minutes" : "dakika"}</option>
              <option value={30}>30 {isEnglish ? "minutes" : "dakika"}</option>
              <option value={60}>1 {isEnglish ? "hour" : "saat"}</option>
              <option value={0}>{isEnglish ? "Never" : "Kapalı"}</option>
            </select>
          </label>

          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={security.auditLogging}
              onChange={(event) =>
                setSecurity({ ...security, auditLogging: event.target.checked })
              }
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish
                ? "Record stock and financial change logs"
                : "Stok ve finansal değişikliklerin işlem geçmişini kaydet"}
            </span>
          </label>

          <button type="submit" className="vp-primary-button">
            <KeyRound size={17} />
            {isEnglish
              ? "Save security settings"
              : "Güvenlik ayarlarını kaydet"}
          </button>
        </form>
      </article>
    </div>
  );

  const renderAI = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card vp-settings-business">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <BrainCircuit size={20} />
          </div>
          <div>
            <h3>
              {isEnglish
                ? "VeriPilot AI configuration"
                : "VeriPilot AI yapılandırması"}
            </h3>
            <p>
              {isEnglish
                ? "Select AI engine and configure which business datasets AI can analyze."
                : "Yapay zekâ sağlayıcısını seç ve hangi işletme verilerine erişebileceğini belirle."}
            </p>
          </div>
        </div>

        <form onSubmit={handleAiSettingsSave}>
          <label className="vp-field">
            <span>{isEnglish ? "AI provider" : "Yapay zekâ sağlayıcısı"}</span>
            <select
              value={aiSettings.provider}
              onChange={(event) =>
                setAiSettings({
                  ...aiSettings,
                  provider: event.target.value as AISettingsState["provider"],
                })
              }
            >
              <option value="local">
                {isEnglish
                  ? "VeriPilot Built-in Analytics (No API key needed)"
                  : "VeriPilot Yerleşik Analiz Motoru (Anahtar gerekmez)"}
              </option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="anthropic">Anthropic Claude</option>
            </select>
          </label>

          {aiSettings.provider !== "local" && (
            <label className="vp-field">
              <span>{isEnglish ? "API Key" : "API Anahtarı"}</span>
              <input
                type="password"
                value={aiSettings.apiKey}
                onChange={(event) =>
                  setAiSettings({ ...aiSettings, apiKey: event.target.value })
                }
                placeholder="sk-... / AIza..."
              />
            </label>
          )}

          <div className="vp-settings-info-row">
            <span>
              {isEnglish
                ? "Business data access permissions"
                : "Veri erişim izinleri"}
            </span>
          </div>

          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={aiSettings.allowSales}
              onChange={(event) =>
                setAiSettings({ ...aiSettings, allowSales: event.target.checked })
              }
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish ? "Sales & revenue trends" : "Satış ve ciro verileri"}
            </span>
          </label>

          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={aiSettings.allowInventory}
              onChange={(event) =>
                setAiSettings({
                  ...aiSettings,
                  allowInventory: event.target.checked,
                })
              }
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish
                ? "Inventory & stock movements"
                : "Stok seviyeleri ve depo hareketleri"}
            </span>
          </label>

          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={aiSettings.allowFinance}
              onChange={(event) =>
                setAiSettings({
                  ...aiSettings,
                  allowFinance: event.target.checked,
                })
              }
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish ? "Expenses & cash flow" : "Giderler ve nakit akışı"}
            </span>
          </label>

          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={aiSettings.allowCustomers}
              onChange={(event) =>
                setAiSettings({
                  ...aiSettings,
                  allowCustomers: event.target.checked,
                })
              }
              style={{ width: "auto" }}
            />
            <span>
              {isEnglish
                ? "Customer records (CRM)"
                : "Müşteri kayıtları ve sipariş geçmişi"}
            </span>
          </label>

          <button type="submit" className="vp-primary-button">
            <Save size={17} />
            {isEnglish ? "Save AI settings" : "AI ayarlarını kaydet"}
          </button>
        </form>
      </article>
    </div>
  );

  const renderIntegrations = () => (
    <div className="vp-settings-content-grid">
      {integrations.map((item) => (
        <article key={item.id} className="vp-settings-card">
          <div className="vp-settings-card-heading">
            <div className="vp-settings-icon">
              <Plug size={20} />
            </div>
            <div>
              <h3>{isEnglish ? item.nameEn : item.nameTr}</h3>
              <p>{isEnglish ? item.descEn : item.descTr}</p>
            </div>
          </div>

          <label
            className="vp-field"
            style={{ flexDirection: "row", alignItems: "center", gap: "0.65rem" }}
          >
            <input
              type="checkbox"
              checked={item.enabled}
              onChange={() => handleIntegrationToggle(item.id)}
              style={{ width: "auto" }}
            />
            <span>
              {item.enabled
                ? isEnglish
                  ? "Enabled"
                  : "Bağlantı etkin"
                : isEnglish
                  ? "Disabled"
                  : "Devre dışı"}
            </span>
          </label>

          {item.enabled && (
            <label className="vp-field">
              <span>
                {isEnglish
                  ? "API Key / Webhook URL"
                  : "API Anahtarı / Webhook URL"}
              </span>
              <input
                value={item.endpointOrKey}
                onChange={(event) =>
                  handleIntegrationKeyChange(item.id, event.target.value)
                }
                placeholder="https://... veya API anahtarı"
              />
            </label>
          )}
        </article>
      ))}

      <div style={{ gridColumn: "1 / -1" }}>
        <button
          type="button"
          className="vp-primary-button"
          onClick={handleIntegrationsSave}
        >
          <Save size={17} />
          {isEnglish
            ? "Save all integration settings"
            : "Tüm entegrasyon ayarlarını kaydet"}
        </button>
      </div>
    </div>
  );

  const renderSystem = () => (
    <div className="vp-settings-content-grid">
      <article className="vp-settings-card vp-settings-business">
        <div className="vp-settings-card-heading">
          <div className="vp-settings-icon">
            <Info size={20} />
          </div>
          <div>
            <h3>
              {isEnglish
                ? "System information"
                : "Sistem ve depolama bilgileri"}
            </h3>
            <p>
              {isEnglish
                ? "Live diagnostics of your VeriPilot workspace."
                : "VeriPilot çalışma alanının canlı durum ve depolama özeti."}
            </p>
          </div>
        </div>

        <div className="vp-settings-info-row">
          <span>{isEnglish ? "Application" : "Uygulama"}</span>
          <strong>VeriPilot Business Intelligence</strong>
        </div>
        <div className="vp-settings-info-row">
          <span>{isEnglish ? "Platform" : "Platform"}</span>
          <strong>Web (React + TypeScript)</strong>
        </div>
        <div className="vp-settings-info-row">
          <span>{isEnglish ? "Active business" : "Aktif işletme"}</span>
          <strong>{activeBusiness?.name || "—"}</strong>
        </div>
        <div className="vp-settings-info-row">
          <span>
            {isEnglish ? "Total workspace records" : "Toplam kayıt sayısı"}
          </span>
          <strong>{storageStats.totalRecords.toLocaleString("tr-TR")}</strong>
        </div>
        <div className="vp-settings-info-row">
          <span>
            {isEnglish ? "Local storage usage" : "Yerel depolama kullanımı"}
          </span>
          <strong>{storageStats.kb} KB</strong>
        </div>

        <ul className="vp-settings-feature-list" style={{ marginTop: "1rem" }}>
          <li>
            <CheckCircle2 size={16} />
            <span>
              {isEnglish
                ? "Local persistence engine active"
                : "Yerel veri saklama motoru aktif ve çalışıyor"}
            </span>
          </li>
          <li>
            <CheckCircle2 size={16} />
            <span>
              {isEnglish
                ? "Stock automation & alert listeners connected"
                : "Stok otomasyonu ve bildirim dinleyicileri bağlı"}
            </span>
          </li>
        </ul>
      </article>
    </div>
  );

  return (
    <section className="vp-data-module vp-settings-module">
      <div className="vp-module-header">
        <div>
          <div className="vp-eyebrow">
            {isEnglish
              ? "PREFERENCES AND SYSTEM CONTROL"
              : "TERCİHLER VE SİSTEM YÖNETİMİ"}
          </div>
          <h2>{isEnglish ? "Settings" : "Ayarlar"}</h2>
          <p>
            {isEnglish
              ? "Manage your account, notifications, security, and business workspace."
              : "Hesabını, bildirim kurallarını, güvenliği ve işletme çalışma alanını yönet."}
          </p>
        </div>
      </div>

      <div className="vp-settings-layout">
        <nav
          className="vp-settings-nav"
          aria-label={isEnglish ? "Settings sections" : "Ayar bölümleri"}
        >
          {SETTINGS_SECTIONS.map((section) => {
            const Icon = SECTION_ICONS[section];
            const isActive = activeSection === section;

            return (
              <button
                type="button"
                key={section}
                className={`vp-settings-nav-item ${isActive ? "active" : ""}`}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  setActiveSection(section);
                  setMessage("");
                }}
              >
                <Icon size={17} />
                <span>
                  {isEnglish
                    ? SECTION_LABELS[section].en
                    : SECTION_LABELS[section].tr}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="vp-settings-main">
          {activeSection === "general" && renderGeneral()}
          {activeSection === "business" && renderBusiness()}
          {activeSection === "users" && renderUsers()}
          {activeSection === "notifications" && renderNotifications()}
          {activeSection === "data" && renderData()}
          {activeSection === "security" && renderSecurity()}
          {activeSection === "ai" && renderAI()}
          {activeSection === "integrations" && renderIntegrations()}
          {activeSection === "system" && renderSystem()}

          {message && (
            <p
              className={`vp-settings-message ${messageType === "error" ? "error" : ""
                }`}
              role="status"
            >
              {message}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}