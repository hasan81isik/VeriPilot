import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import "./AIModule.css";
import { useAppData } from "./context/AppDataContext";
import { askOllama, type OllamaChatMessage } from "./services/ollamaService";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type AIMode = "general" | "business";

type AISettingsState = {
  provider: "local" | "openai" | "gemini" | "anthropic";
  apiKey: string;
  allowSales: boolean;
  allowInventory: boolean;
  allowFinance: boolean;
  allowCustomers: boolean;
};

const AI_SETTINGS_KEY = "veripilot_settings_ai_v1";

const DEFAULT_AI_SETTINGS: AISettingsState = {
  provider: "local",
  apiKey: "",
  allowSales: true,
  allowInventory: true,
  allowFinance: true,
  allowCustomers: false,
};

const PROVIDER_LABELS: Record<AISettingsState["provider"], string> = {
  local: "Yerel AI (Llama 3.2)",
  gemini: "Google Gemini",
  openai: "OpenAI GPT",
  anthropic: "Anthropic Claude",
};

const GENERAL_SUGGESTIONS = [
  "Yapay zekâ nedir, nasıl çalışır?",
  "Bana yeni bir iş fikri öner.",
  "İngilizcemi geliştirmek için bir plan hazırla.",
  "Excel öğrenmeye nereden başlamalıyım?",
] as const;

const BUSINESS_SUGGESTIONS = [
  "İşletmemin genel durumunu analiz et.",
  "Kritik stok seviyesindeki ürünleri listele.",
  "Satış ve gider durumumu karşılaştır.",
  "İşletmemi geliştirmek için öneriler sun.",
] as const;

const createMessageId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function readAISettings(): AISettingsState {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    return {
      ...DEFAULT_AI_SETTINGS,
      ...(JSON.parse(raw) as Partial<AISettingsState>),
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export default function AIModule() {
  const { activeBusiness, customers, products, sales, expenses } = useAppData();

  const [aiSettings, setAiSettings] = useState<AISettingsState>(readAISettings);
  const [mode, setMode] = useState<AIMode>("general");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [localReady, setLocalReady] = useState<boolean | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const syncAiSettings = () => setAiSettings(readAISettings());
    window.addEventListener("veripilot:settings-updated", syncAiSettings);
    window.addEventListener("storage", syncAiSettings);
    return () => {
      window.removeEventListener("veripilot:settings-updated", syncAiSettings);
      window.removeEventListener("storage", syncAiSettings);
    };
  }, []);

  useEffect(() => {
    if (aiSettings.provider !== "local") return;
    let cancelled = false;
    const apiBase =
      import.meta.env.VITE_API_URL?.trim() || "http://localhost:3001";
    const ollamaUrl =
      import.meta.env.VITE_OLLAMA_URL?.trim() || "http://127.0.0.1:11434";

    async function checkLocal() {
      try {
        const res = await fetch(`${apiBase}/api/health`);
        if (res.ok) {
          if (!cancelled) setLocalReady(true);
          return;
        }
      } catch {
        // Fallback to direct Ollama check
      }
      try {
        const res = await fetch(`${ollamaUrl}/api/tags`);
        if (!cancelled) setLocalReady(res.ok);
      } catch {
        if (!cancelled) setLocalReady(false);
      }
    }

    void checkLocal();
    return () => {
      cancelled = true;
    };
  }, [aiSettings.provider]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const permittedSources = useMemo(() => {
    const list: string[] = [];
    if (aiSettings.allowSales) list.push("Satış");
    if (aiSettings.allowInventory) list.push("Stok");
    if (aiSettings.allowFinance) list.push("Finans");
    if (aiSettings.allowCustomers) list.push("Müşteri");
    return list;
  }, [aiSettings]);

  function changeMode(nextMode: AIMode) {
    if (loading || mode === nextMode) return;

    setMode(nextMode);
    setMessages([]);
    setInput("");
    setError("");
  }

  function buildPermittedBusinessContext(settings: AISettingsState): string {
    if (!activeBusiness) return "";

    const currency = activeBusiness.currency || "TRY";
    const lines: string[] = [
      `İşletme Adı: ${activeBusiness.name} | Para Birimi: ${currency}`,
    ];

    if (settings.allowSales) {
      const completedSales = sales.filter((s) => s.status === "completed");
      const pendingSales = sales.filter((s) => s.status === "pending");
      const totalCompleted = completedSales.reduce((acc, s) => acc + s.amount, 0);
      const totalPending = pendingSales.reduce((acc, s) => acc + s.amount, 0);
      lines.push(
        `Satışlar: Tamamlanan ${completedSales.length} işlem (${totalCompleted} ${currency}), Bekleyen ${pendingSales.length} işlem (${totalPending} ${currency}).`,
      );
    }

    if (settings.allowFinance) {
      const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
      const completedSalesAmount = settings.allowSales
        ? sales
          .filter((s) => s.status === "completed")
          .reduce((acc, s) => acc + s.amount, 0)
        : undefined;

      lines.push(
        `Giderler: Toplam ${expenses.length} kayıt (${totalExpenses} ${currency}).`,
      );

      if (completedSalesAmount !== undefined) {
        lines.push(
          `Tamamlanan Satış - Gider Farkı: ${completedSalesAmount - totalExpenses} ${currency}.`,
        );
      }
    }

    if (settings.allowInventory) {
      const totalStockCost = products.reduce(
        (acc, p) => acc + p.stock * p.purchasePrice,
        0,
      );
      const lowStock = products.filter((p) => p.stock <= p.minimumStock);
      const lowStockSummary = lowStock
        .slice(0, 10)
        .map(
          (p) =>
            `${p.name} (Stok: ${p.stock} ${p.unit || "Adet"}, Min: ${p.minimumStock})`,
        )
        .join("; ");

      lines.push(
        `Stok: Toplam ${products.length} ürün çeşidi, alış maliyeti ${totalStockCost} ${currency}, kritik/biten ürün sayısı ${lowStock.length}${lowStockSummary ? ` [${lowStockSummary}]` : ""}.`,
      );
    }

    if (settings.allowCustomers) {
      const companyCount = customers.filter((c) => Boolean(c.company.trim())).length;
      lines.push(
        `Müşteriler: Toplam ${customers.length} kayıt (${companyCount} kurumsal, ${customers.length - companyCount} bireysel).`,
      );
    }

    if (lines.length === 1) {
      lines.push(
        "Kullanıcı şu an hiçbir veri kaynağına erişim izni vermemiş.",
      );
    }

    return lines.join("\n");
  }

  function buildLocalFallbackBusinessAnswer(
    question: string,
    settings: AISettingsState,
  ): string {
    if (!activeBusiness) {
      return "Analiz için aktif bir işletme seçili değil.";
    }

    const fmt = new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: activeBusiness.currency || "TRY",
      maximumFractionDigits: 0,
    });

    const completedSales = sales.filter((s) => s.status === "completed");
    const totalSales = completedSales.reduce((acc, s) => acc + s.amount, 0);
    const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = totalSales - totalExpenses;
    const lowStock = products.filter((p) => p.stock <= p.minimumStock);
    const totalStockCost = products.reduce(
      (acc, p) => acc + p.stock * p.purchasePrice,
      0,
    );

    const q = question.toLocaleLowerCase("tr-TR");

    if (q.includes("stok") || q.includes("kritik") || q.includes("ürün")) {
      if (!settings.allowInventory) {
        return "Ayarlar → Yapay zekâ bölümünden stok verisi erişim izni kapalı görünüyor. Analiz için izni etkinleştirebilirsiniz.";
      }
      if (lowStock.length === 0) {
        return `${activeBusiness.name} işletmesinde şu an kritik stok seviyesinin altında ürün bulunmuyor. Toplam ${products.length} ürün çeşidinin maliyeti ${fmt.format(totalStockCost)} seviyesinde.`;
      }
      const list = lowStock
        .slice(0, 8)
        .map(
          (p) =>
            `• ${p.name}: Mevcut ${p.stock} ${p.unit || "Adet"} (Minimum: ${p.minimumStock})`,
        )
        .join("\n");
      return `${activeBusiness.name} için kritik stok seviyesindeki ${lowStock.length} ürün:\n\n${list}\n\nÖneri: Bu ürünler için yeniden sipariş planlaması yapmanız satış kaybını önleyecektir.`;
    }

    if (
      q.includes("satış") ||
      q.includes("gider") ||
      q.includes("karşılaştır")
    ) {
      if (!settings.allowSales && !settings.allowFinance) {
        return "Ayarlar → Yapay zekâ bölümünden satış ve finans veri erişim izinleri kapalı görünüyor.";
      }
      return `${activeBusiness.name} Satış & Gider Karşılaştırması:\n\n• Tamamlanan Satış (${completedSales.length} işlem): ${fmt.format(totalSales)}\n• Toplam Gider (${expenses.length} kayıt): ${fmt.format(totalExpenses)}\n• Net Bakiye: ${fmt.format(netProfit)}\n\n${netProfit >= 0
          ? "Gelirleriniz giderlerinizi karşılıyor; nakit akışı pozitif seyrediyor."
          : "Giderleriniz tamamlanan satışların üzerinde; maliyet kalemlerini gözden geçirmeniz önerilir."
        }`;
    }

    const lines: string[] = [
      `${activeBusiness.name} Canlı İşletme Özeti (Yerleşik Analiz Motoru):`,
      "",
    ];

    if (settings.allowSales) {
      lines.push(
        `• Tamamlanan Satışlar: ${fmt.format(totalSales)} (${completedSales.length} işlem)`,
      );
    }
    if (settings.allowFinance) {
      lines.push(
        `• Toplam Giderler: ${fmt.format(totalExpenses)} (${expenses.length} kayıt)`,
      );
    }
    if (settings.allowSales && settings.allowFinance) {
      lines.push(`• Net Dönem Bakiyesi: ${fmt.format(netProfit)}`);
    }
    if (settings.allowInventory) {
      lines.push(
        `• Stok Değeri: ${fmt.format(totalStockCost)} (${products.length} ürün, ${lowStock.length} kritik stok)`,
      );
    }
    if (settings.allowCustomers) {
      lines.push(`• Kayıtlı Müşteri Sayısı: ${customers.length}`);
    }

    if (lines.length === 2) {
      lines.push(
        "Şu anda hiçbir veri kaynağına erişim izni açık değil. Ayarlar → Yapay zekâ bölümünden izin verebilirsiniz.",
      );
    }

    return lines.join("\n");
  }

  async function sendMessage(messageText?: string) {
    const message = (messageText ?? input).trim();

    if (!message || loading) return;

    if (mode === "business" && !activeBusiness) {
      setError("İşletme analizi için önce bir işletme seçmelisiniz.");
      return;
    }

    const latestSettings = readAISettings();
    setAiSettings(latestSettings);

    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: "user",
      content: message,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setError("");
    setLoading(true);

    const reqId = ++requestSeqRef.current;

    const historyForOllama: OllamaChatMessage[] = nextMessages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const businessContext =
      mode === "business" ? buildPermittedBusinessContext(latestSettings) : "";

    const apiBase =
      import.meta.env.VITE_API_URL?.trim() || "http://localhost:3001";

    const buildStructuredServerContext = () => {
      if (!activeBusiness) return undefined;
      return {
        business: {
          name: activeBusiness.name,
          currency: activeBusiness.currency,
        },
        customers: latestSettings.allowCustomers
          ? customers.slice(0, 250).map((c) => ({
              id: c.id,
              name: c.name,
              company: c.company || "",
            }))
          : [],
        products: latestSettings.allowInventory
          ? products.slice(0, 250).map((p) => ({
              name: p.name,
              sku: p.sku || "",
              category: p.category || "",
              stock: p.stock,
              purchasePrice: p.purchasePrice,
              salePrice: p.salePrice,
              minimumStock: p.minimumStock,
            }))
          : [],
        sales: latestSettings.allowSales
          ? sales.slice(0, 250).map((s) => ({
              customerId: s.customerId ?? null,
              description: s.description,
              amount: s.amount,
              date: s.date,
              status: s.status,
            }))
          : [],
        expenses: latestSettings.allowFinance
          ? expenses.slice(0, 250).map((e) => ({
              description: e.description,
              category: e.category || "",
              amount: e.amount,
              date: e.date,
            }))
          : [],
      };
    };

    try {
      if (latestSettings.provider !== "local" && !latestSettings.apiKey.trim()) {
        throw new Error(
          `${PROVIDER_LABELS[latestSettings.provider]} için Ayarlar → Yapay zekâ bölümünden API anahtarı girmeniz gerekiyor.`,
        );
      }

      let answer = "";

      // Try VeriPilot Express backend first (supports local Ollama + cloud providers cleanly without CORS issues)
      try {
        const res = await fetch(`${apiBase}/api/ai/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            message,
            provider: latestSettings.provider,
            apiKey: latestSettings.apiKey.trim() || undefined,
            businessContext:
              mode === "business" ? buildStructuredServerContext() : undefined,
          }),
        });
        const data = (await res.json()) as { answer?: string; error?: string };
        if (!res.ok) {
          throw new Error(data.error || `Sunucu hatası (${res.status})`);
        }
        if (data.answer) {
          answer = data.answer;
        }
      } catch (serverErr) {
        if (latestSettings.provider === "local") {
          answer = await askOllama(historyForOllama, businessContext);
        } else if (latestSettings.provider === "gemini") {
          const systemText = [
            "Sen VeriPilot işletme asistanısın. Yanıtları Türkçe, net ve uygulanabilir ver.",
            businessContext ? `Güncel işletme verileri:\n${businessContext}` : "",
          ]
            .filter(Boolean)
            .join("\n\n");
          const resGem = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(latestSettings.apiKey.trim())}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemText }] },
                contents: [{ role: "user", parts: [{ text: message }] }],
              }),
            },
          );
          if (!resGem.ok) {
            throw new Error(`Gemini API hatası (${resGem.status})`, {
              cause: serverErr,
            });
          }
          const gemData = (await resGem.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          answer =
            gemData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        } else if (latestSettings.provider === "openai") {
          const systemText = [
            "Sen VeriPilot işletme asistanısın. Yanıtları Türkçe, net ve uygulanabilir ver.",
            businessContext ? `Güncel işletme verileri:\n${businessContext}` : "",
          ]
            .filter(Boolean)
            .join("\n\n");
          const resOai = await fetch(
            "https://api.openai.com/v1/chat/completions",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${latestSettings.apiKey.trim()}`,
              },
              body: JSON.stringify({
                model: "gpt-4o-mini",
                messages: [
                  { role: "system", content: systemText },
                  ...historyForOllama,
                ],
              }),
            },
          );
          if (!resOai.ok) {
            throw new Error(`OpenAI API hatası (${resOai.status})`, {
              cause: serverErr,
            });
          }
          const oaiData = (await resOai.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          answer = oaiData.choices?.[0]?.message?.content?.trim() || "";
        } else {
          throw serverErr;
        }
      }

      if (requestSeqRef.current !== reqId) return;

      setMessages((previous) => [
        ...previous,
        {
          id: createMessageId(),
          role: "assistant",
          content: answer,
        },
      ]);
    } catch (err) {
      if (requestSeqRef.current !== reqId) return;

      if (mode === "business" && activeBusiness) {
        const fallbackAnswer = buildLocalFallbackBusinessAnswer(
          message,
          latestSettings,
        );
        setMessages((previous) => [
          ...previous,
          {
            id: createMessageId(),
            role: "assistant",
            content: fallbackAnswer,
          },
        ]);
      } else {
        setError(
          err instanceof Error
            ? `${err.message} (Genel sohbet için arka uç sunucusu veya Ollama servisinin çalıştığından emin olun; İşletme Analizi modu çevrimdışı da çalışır.)`
            : "Yapay zekâ servisine bağlanılamadı.",
        );
      }
    } finally {
      if (requestSeqRef.current === reqId) {
        setLoading(false);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  const suggestions =
    mode === "general" ? GENERAL_SUGGESTIONS : BUSINESS_SUGGESTIONS;

  return (
    <section className="vp-ai">
      <div className="vp-ai-header">
        <div>
          <div className="vp-ai-eyebrow">VERİPİLOT INTELLIGENCE</div>
          <h1>Yapay Zekâ Asistanı</h1>
          <p>
            Genel konularda sohbet edin veya işletmenizin verilerini analiz
            edin.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
          {messages.length > 0 && (
            <button
              type="button"
              className="vp-secondary-button"
              onClick={() => {
                setMessages([]);
                setError("");
              }}
              disabled={loading}
            >
              Sohbeti Temizle
            </button>
          )}

          <div className="vp-ai-status">
            <span className="vp-ai-status-dot" />
            {aiSettings.provider === "local"
              ? localReady === false
                ? "Yerleşik Analiz Hazır"
                : `${PROVIDER_LABELS.local} aktif`
              : `${PROVIDER_LABELS[aiSettings.provider]} aktif`}
          </div>
        </div>
      </div>

      <div className="vp-ai-mode-switch">
        <button
          type="button"
          className={mode === "general" ? "active" : ""}
          onClick={() => changeMode("general")}
          disabled={loading}
        >
          <span>✦</span>
          Genel Sohbet
        </button>

        <button
          type="button"
          className={mode === "business" ? "active" : ""}
          onClick={() => changeMode("business")}
          disabled={loading}
        >
          <span>▦</span>
          İşletme Analizi
        </button>
      </div>

      <div className="vp-ai-chat">
        {messages.length === 0 ? (
          <div className="vp-ai-welcome">
            <div className="vp-ai-welcome-icon">✦</div>

            <h2>
              {mode === "general"
                ? "Nasıl yardımcı olabilirim?"
                : "İşletmenizi birlikte inceleyelim."}
            </h2>

            <p>
              {mode === "general"
                ? "Aklınıza gelen her konuda soru sorabilir, fikir alabilir ve yeni şeyler öğrenebilirsiniz."
                : activeBusiness
                  ? `${activeBusiness.name} işletmesinin izin verilen (${permittedSources.length > 0
                    ? permittedSources.join(", ")
                    : "izin verilmiş veri yok"
                  }) verilerini analiz edebilirim.`
                  : "İşletme analizi yapmak için önce bir işletme seçmelisiniz."}
            </p>

            <div className="vp-ai-suggestions">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void sendMessage(suggestion)}
                  disabled={loading}
                >
                  {suggestion}
                  <span>→</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="vp-ai-messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`vp-ai-message vp-ai-${message.role}`}
              >
                <div className="vp-ai-avatar">
                  {message.role === "assistant" ? "✦" : "S"}
                </div>

                <div className="vp-ai-message-content">
                  <div className="vp-ai-message-name">
                    {message.role === "assistant" ? "VeriPilot AI" : "Siz"}
                  </div>

                  <div
                    className="vp-ai-message-text"
                    style={{ whiteSpace: "pre-line" }}
                  >
                    {message.content}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div className="vp-ai-message vp-ai-assistant">
                <div className="vp-ai-avatar">✦</div>

                <div className="vp-ai-message-content">
                  <div className="vp-ai-message-name">VeriPilot AI</div>

                  <div className="vp-ai-typing">
                    {mode === "general"
                      ? "Yanıt hazırlanıyor..."
                      : "İşletme verileriniz analiz ediliyor..."}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}

        {error && (
          <div className="vp-ai-error" role="alert">
            {error}
          </div>
        )}

        <form className="vp-ai-input-area" onSubmit={handleSubmit}>
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              mode === "general"
                ? "İstediğiniz konuda soru sorun..."
                : "İşletmeniz hakkında bir soru sorun..."
            }
            disabled={loading}
            maxLength={2000}
          />

          <button type="submit" disabled={loading || !input.trim()}>
            {loading ? "Yanıt hazırlanıyor..." : "Gönder"}
            <span>➤</span>
          </button>
        </form>

        <div className="vp-ai-disclaimer">
          Aktif motor: <strong>{PROVIDER_LABELS[aiSettings.provider]}</strong>.
          {mode === "business"
            ? ` İzinli veri kaynakları: ${permittedSources.length > 0
              ? permittedSources.join(", ")
              : "Yok (Ayarlar → Yapay zekâ bölümünden açabilirsiniz)"
            }.`
            : " Genel sohbet modunda işletme verileriniz gönderilmez."}
        </div>
      </div>
    </section>
  );
}