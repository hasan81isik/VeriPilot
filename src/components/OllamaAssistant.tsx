import { useState, type FormEvent } from "react";
import { useAppData } from "../context/AppDataContext";
import {
    askOllama,
    buildBusinessContext,
    type OllamaChatMessage,
} from "../services/ollamaService";

type DisplayMessage = {
    id: string;
    role: "user" | "assistant";
    content: string;
};

export default function OllamaAssistant() {
    const { activeBusiness, products, sales, expenses, customers } =
        useAppData();

    const [messages, setMessages] = useState<DisplayMessage[]>([
        {
            id: "welcome",
            role: "assistant",
            content:
                "Merhaba! İşletmenin stok, satış, gider ve müşteri verileri hakkında soru sorabilirsin.",
        },
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSend = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = input.trim();
        if (!trimmed || loading) return;

        const userMsg: DisplayMessage = {
            id: crypto.randomUUID(),
            role: "user",
            content: trimmed,
        };

        const nextDisplay = [...messages, userMsg];
        setMessages(nextDisplay);
        setInput("");
        setError("");
        setLoading(true);

        const historyForOllama: OllamaChatMessage[] = nextDisplay
            .filter((m) => m.id !== "welcome")
            .map((m) => ({
                role: m.role,
                content: m.content,
            }));

        const contextText = buildBusinessContext({
            business: activeBusiness,
            products,
            sales,
            expenses,
            customers,
        });

        try {
            const reply = await askOllama(historyForOllama, contextText);
            setMessages((prev) => [
                ...prev,
                {
                    id: crypto.randomUUID(),
                    role: "assistant",
                    content: reply,
                },
            ]);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Ollama'ya ulaşılamadı. Servisin açık olduğundan emin ol.",
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="vp-data-module">
            <div className="vp-module-header">
                <div>
                    <div className="vp-eyebrow">YEREL YAPAY ZEKA ASİSTANI (OLLAMA)</div>
                    <h2>İşletme Asistanı</h2>
                    <p>Model: llama3.2:3b · Aktif işletme verilerine bağlı çalışır.</p>
                </div>
            </div>

            <div className="vp-table-panel" style={{ padding: "1rem" }}>
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.75rem",
                        maxHeight: "380px",
                        overflowY: "auto",
                        marginBottom: "1rem",
                    }}
                >
                    {messages.map((m) => (
                        <div
                            key={m.id}
                            style={{
                                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                                maxWidth: "82%",
                                padding: "0.7rem 0.9rem",
                                borderRadius: "12px",
                                whiteSpace: "pre-wrap",
                                background:
                                    m.role === "user"
                                        ? "var(--vp-primary, #2563eb)"
                                        : "var(--vp-surface-alt, rgba(148,163,184,0.14))",
                                color: m.role === "user" ? "#ffffff" : "inherit",
                            }}
                        >
                            {m.content}
                        </div>
                    ))}
                    {loading && <p>Yanıt hazırlanıyor...</p>}
                </div>

                {error && <p className="vp-form-error">{error}</p>}

                <form onSubmit={handleSend} style={{ display: "flex", gap: "0.5rem" }}>
                    <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Örn. Kritik stoktaki ürünleri ve net durumu özetle..."
                        style={{ flex: 1, padding: "0.6rem 0.8rem", borderRadius: "8px" }}
                    />
                    <button
                        type="submit"
                        className="vp-primary-button"
                        disabled={loading}
                    >
                        Gönder
                    </button>
                </form>
            </div>
        </section>
    );
}