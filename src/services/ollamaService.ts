import type {
    Business,
    Customer,
    Expense,
    Product,
    Sale,
} from "../context/AppDataContext";

export type OllamaChatMessage = {
    role: "system" | "user" | "assistant";
    content: string;
};

const OLLAMA_URL =
    import.meta.env.VITE_OLLAMA_URL?.trim() || "http://localhost:11434";
const OLLAMA_MODEL =
    import.meta.env.VITE_OLLAMA_MODEL?.trim() || "llama3.2:3b";

export function buildBusinessContext(params: {
    business: Business | null;
    products: Product[];
    sales: Sale[];
    expenses: Expense[];
    customers: Customer[];
}): string {
    const { business, products, sales, expenses, customers } = params;
    const currency = business?.currency || "TRY";

    const completedSales = sales
        .filter((s) => s.status === "completed")
        .reduce((sum, s) => sum + s.amount, 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = completedSales - totalExpenses;

    const lowOrEmpty = products
        .filter((p) => p.stock <= p.minimumStock)
        .map(
            (p) =>
                `${p.name} (Stok: ${p.stock} ${p.unit || "Adet"}, Min: ${p.minimumStock})`,
        );

    return [
        `İşletme: ${business?.name || "Bilinmiyor"} (${currency})`,
        `Müşteri sayısı: ${customers.length} | Ürün çeşidi: ${products.length}`,
        `Tamamlanan satış geliri: ${completedSales} ${currency} | Toplam gider: ${totalExpenses} ${currency} | Net fark: ${netProfit} ${currency}`,
        `Kritik/Biten stok (${lowOrEmpty.length}): ${lowOrEmpty.slice(0, 10).join(", ") || "Yok"}`,
    ].join("\n");
}

export async function askOllama(
    messages: OllamaChatMessage[],
    businessContext?: string,
    model: string = OLLAMA_MODEL,
): Promise<string> {
    const systemPrompt: OllamaChatMessage = {
        role: "system",
        content: [
            "Sen VeriPilot işletme asistanısın. Yanıtları Türkçe, kısa, net ve uygulanabilir ver.",
            businessContext ? `Güncel işletme verileri:\n${businessContext}` : "",
        ]
            .filter(Boolean)
            .join("\n\n"),
    };

    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model,
            messages: [systemPrompt, ...messages],
            stream: false,
        }),
    });

    if (!res.ok) {
        throw new Error(`Ollama bağlantı hatası (HTTP ${res.status}).`);
    }

    const data = (await res.json()) as {
        message?: { content?: string };
    };

    return data.message?.content?.trim() || "Yanıt alınamadı.";
}