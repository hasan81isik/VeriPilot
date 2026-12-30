import {
    CheckCircle2,
    Clock,
    Package,
    Plus,
    Search,
    ShoppingCart,
    Trash2,
    XCircle,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
    useAppData,
    type Currency,
    type Sale,
} from "../context/AppDataContext";

type StatusFilter = "all" | Sale["status"];

const CURRENCY_SYMBOLS: Record<Currency, string> = {
    TRY: "₺",
    USD: "$",
    EUR: "€",
};

function formatCurrency(
    amount: number,
    currency: Currency = "TRY",
    locale: "tr-TR" | "en-US" = "tr-TR",
): string {
    const safe = Number.isFinite(amount) ? amount : 0;
    const formatted = safe.toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `${formatted} ${CURRENCY_SYMBOLS[currency]}`;
}

export default function SalesModule() {
    const {
        language,
        activeBusiness,
        defaultWarehouse,
        warehouses,
        customers,
        products,
        sales,
        addSale,
        updateSale,
        deleteSale,
    } = useAppData();

    const isEnglish = language === "en";
    const locale = isEnglish ? "en-US" : "tr-TR";
    const currency: Currency = activeBusiness?.currency || "TRY";

    const [customerId, setCustomerId] = useState<string>("");
    const [productId, setProductId] = useState<string>("");
    const [warehouseId, setWarehouseId] = useState<string>(
        defaultWarehouse?.id || "",
    );
    const [quantity, setQuantity] = useState<number>(1);
    const [unitPrice, setUnitPrice] = useState<string>("");
    const [description, setDescription] = useState<string>("");
    const [amount, setAmount] = useState<string>("");
    const [date, setDate] = useState<string>(() =>
        new Date().toISOString().slice(0, 10),
    );
    const [status, setStatus] = useState<Sale["status"]>("completed");

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
    const [feedback, setFeedback] = useState("");
    const [feedbackType, setFeedbackType] = useState<"success" | "error">(
        "success",
    );

    const selectedProduct = useMemo(
        () => products.find((p) => p.id === productId) || null,
        [products, productId],
    );

    const effectiveWarehouseId = warehouseId || defaultWarehouse?.id || "";

    const availableWarehouseStock = useMemo(() => {
        if (!selectedProduct) return 0;
        if (!effectiveWarehouseId) return selectedProduct.stock;
        if (
            selectedProduct.warehouseStocks &&
            Object.keys(selectedProduct.warehouseStocks).length > 0
        ) {
            return selectedProduct.warehouseStocks[effectiveWarehouseId] ?? 0;
        }
        return selectedProduct.stock;
    }, [selectedProduct, effectiveWarehouseId]);

    const handleProductChange = (nextProductId: string) => {
        setProductId(nextProductId);
        const prod = products.find((p) => p.id === nextProductId);
        if (prod) {
            const qty = Math.max(1, Number(quantity) || 1);
            const salePrice = Number(prod.salePrice) || 0;
            setUnitPrice(String(salePrice));
            setAmount(String(salePrice * qty));
            if (!description.trim()) {
                setDescription(prod.name);
            }
        }
    };

    const handleQuantityChange = (nextQtyRaw: number) => {
        const nextQty = Math.max(1, Number(nextQtyRaw) || 1);
        setQuantity(nextQty);
        const price = Number(unitPrice);
        if (selectedProduct && Number.isFinite(price) && price >= 0) {
            setAmount(String(price * nextQty));
        }
    };

    const handleUnitPriceChange = (nextPriceStr: string) => {
        setUnitPrice(nextPriceStr);
        const price = Number(nextPriceStr);
        const qty = Math.max(1, Number(quantity) || 1);
        if (Number.isFinite(price) && price >= 0) {
            setAmount(String(price * qty));
        }
    };

    const handleCreateSale = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setFeedback("");

        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) || numericAmount < 0) {
            setFeedback(
                isEnglish
                    ? "Please enter a valid sale amount."
                    : "Lütfen geçerli bir satış tutarı girin.",
            );
            setFeedbackType("error");
            return;
        }

        const finalDescription =
            description.trim() ||
            selectedProduct?.name ||
            (isEnglish ? "General sale" : "Genel satış");

        try {
            addSale({
                customerId: customerId || null,
                productId: productId || null,
                quantity: productId ? Math.max(1, Number(quantity) || 1) : undefined,
                unitPrice:
                    productId && Number.isFinite(Number(unitPrice))
                        ? Number(unitPrice)
                        : undefined,
                warehouseId: productId ? effectiveWarehouseId || null : null,
                description: finalDescription,
                amount: numericAmount,
                date: date || new Date().toISOString().slice(0, 10),
                status,
            });

            setCustomerId("");
            setProductId("");
            setQuantity(1);
            setUnitPrice("");
            setDescription("");
            setAmount("");
            setFeedback(
                isEnglish ? "Sale record created." : "Satış kaydı başarıyla eklendi.",
            );
            setFeedbackType("success");
        } catch (err) {
            setFeedback(
                err instanceof Error
                    ? err.message
                    : isEnglish
                        ? "Failed to create sale."
                        : "Satış kaydı oluşturulamadı.",
            );
            setFeedbackType("error");
        }
    };

    const handleStatusChange = (saleId: string, nextStatus: Sale["status"]) => {
        setFeedback("");
        try {
            updateSale(saleId, { status: nextStatus });
            setFeedback(
                isEnglish
                    ? "Sale status updated."
                    : "Satış durumu ve stok kaydı güncellendi.",
            );
            setFeedbackType("success");
        } catch (err) {
            setFeedback(
                err instanceof Error
                    ? err.message
                    : isEnglish
                        ? "Could not update sale status."
                        : "Satış durumu güncellenemedi.",
            );
            setFeedbackType("error");
        }
    };

    const handleDeleteSale = (saleId: string) => {
        setFeedback("");
        try {
            deleteSale(saleId);
            setFeedback(
                isEnglish
                    ? "Sale record deleted."
                    : "Satış kaydı silindi ve stok etkisi geri alındı.",
            );
            setFeedbackType("success");
        } catch (err) {
            setFeedback(
                err instanceof Error
                    ? err.message
                    : isEnglish
                        ? "Could not delete sale."
                        : "Satış kaydı silinemedi.",
            );
            setFeedbackType("error");
        }
    };

    const summary = useMemo(() => {
        let completedTotal = 0;
        let pendingTotal = 0;
        let cancelledCount = 0;

        for (const s of sales) {
            if (s.status === "completed") completedTotal += s.amount || 0;
            else if (s.status === "pending") pendingTotal += s.amount || 0;
            else if (s.status === "cancelled") cancelledCount += 1;
        }

        return {
            totalCount: sales.length,
            completedTotal,
            pendingTotal,
            cancelledCount,
        };
    }, [sales]);

    const customerMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const c of customers) map.set(c.id, c.name);
        return map;
    }, [customers]);

    const productMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const p of products) map.set(p.id, p.name);
        return map;
    }, [products]);

    const warehouseMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const w of warehouses) map.set(w.id, w.name);
        return map;
    }, [warehouses]);

    const filteredSales = useMemo(() => {
        const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
        return sales
            .slice()
            .sort(
                (a, b) =>
                    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            )
            .filter((s) => {
                if (statusFilter !== "all" && s.status !== statusFilter) return false;
                if (!q) return true;
                const custName = s.customerId
                    ? (customerMap.get(s.customerId) || "").toLocaleLowerCase("tr-TR")
                    : "";
                const prodName = s.productId
                    ? (productMap.get(s.productId) || "").toLocaleLowerCase("tr-TR")
                    : "";
                return (
                    s.description.toLocaleLowerCase("tr-TR").includes(q) ||
                    custName.includes(q) ||
                    prodName.includes(q)
                );
            });
    }, [sales, statusFilter, searchQuery, customerMap, productMap]);

    return (
        <section className="vp-data-module vp-sales-module">
            <div className="vp-module-header">
                <div>
                    <div className="vp-eyebrow">
                        {isEnglish
                            ? "REVENUE AND ORDER OPERATIONS"
                            : "SATIŞ VE TAHSİLAT YÖNETİMİ"}
                    </div>
                    <h2>{isEnglish ? "Sales" : "Satışlar"}</h2>
                    <p>
                        {isEnglish
                            ? "Record completed or pending sales, deduct warehouse stock automatically, and track revenue."
                            : "Tamamlanan veya bekleyen satışları kaydet, depodan otomatik stok düş ve ciroyu takip et."}
                    </p>
                </div>
            </div>

            <div className="vp-settings-backup-counts">
                <div>
                    <strong>
                        {formatCurrency(summary.completedTotal, currency, locale)}
                    </strong>
                    <span>
                        {isEnglish ? "Completed revenue" : "Tamamlanan ciro"}
                    </span>
                </div>
                <div>
                    <strong>
                        {formatCurrency(summary.pendingTotal, currency, locale)}
                    </strong>
                    <span>{isEnglish ? "Pending sales" : "Bekleyen satışlar"}</span>
                </div>
                <div>
                    <strong>{summary.totalCount}</strong>
                    <span>{isEnglish ? "Total records" : "Toplam işlem"}</span>
                </div>
                <div>
                    <strong>{summary.cancelledCount}</strong>
                    <span>{isEnglish ? "Cancelled" : "İptal edilen"}</span>
                </div>
            </div>

            <div className="vp-settings-content-grid">
                <article className="vp-settings-card vp-settings-business">
                    <div className="vp-settings-card-heading">
                        <div className="vp-settings-icon">
                            <ShoppingCart size={20} />
                        </div>
                        <div>
                            <h3>{isEnglish ? "New sale record" : "Yeni satış kaydı"}</h3>
                            <p>
                                {isEnglish
                                    ? "Link a product and warehouse to deduct stock on completed sales."
                                    : "Tamamlanan satışlarda stok düşümü için ürün ve depo seçebilirsin."}
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleCreateSale}>
                        <div className="vp-settings-content-grid">
                            <label className="vp-field">
                                <span>
                                    {isEnglish ? "Customer (optional)" : "Müşteri (isteğe bağlı)"}
                                </span>
                                <select
                                    value={customerId}
                                    onChange={(e) => setCustomerId(e.target.value)}
                                >
                                    <option value="">
                                        {isEnglish ? "Walk-in / General" : "Perakende / Genel"}
                                    </option>
                                    {customers.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                            {c.company ? ` (${c.company})` : ""}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="vp-field">
                                <span>
                                    {isEnglish ? "Product (optional)" : "Ürün (isteğe bağlı)"}
                                </span>
                                <select
                                    value={productId}
                                    onChange={(e) => handleProductChange(e.target.value)}
                                >
                                    <option value="">
                                        {isEnglish ? "Service / Manual entry" : "Hizmet / Manuel satış"}
                                    </option>
                                    {products.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} ({isEnglish ? "Stock" : "Stok"}: {p.stock})
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {productId && (
                                <>
                                    <label className="vp-field">
                                        <span>{isEnglish ? "Warehouse" : "Depo"}</span>
                                        <select
                                            value={effectiveWarehouseId}
                                            onChange={(e) => setWarehouseId(e.target.value)}
                                        >
                                            {warehouses.map((w) => (
                                                <option key={w.id} value={w.id}>
                                                    {w.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="vp-field">
                                        <span>
                                            {isEnglish ? "Quantity" : "Miktar"}{" "}
                                            <small>
                                                ({isEnglish ? "Available" : "Mevcut"}:{" "}
                                                {availableWarehouseStock})
                                            </small>
                                        </span>
                                        <input
                                            type="number"
                                            min={1}
                                            value={quantity}
                                            onChange={(e) =>
                                                handleQuantityChange(Number(e.target.value))
                                            }
                                        />
                                    </label>

                                    <label className="vp-field">
                                        <span>{isEnglish ? "Unit price" : "Birim fiyat"}</span>
                                        <input
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            value={unitPrice}
                                            onChange={(e) => handleUnitPriceChange(e.target.value)}
                                        />
                                    </label>
                                </>
                            )}

                            <label className="vp-field">
                                <span>{isEnglish ? "Total amount" : "Toplam tutar"}</span>
                                <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    required
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    placeholder="0.00"
                                />
                            </label>

                            <label className="vp-field">
                                <span>{isEnglish ? "Sale date" : "Satış tarihi"}</span>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                />
                            </label>

                            <label className="vp-field">
                                <span>{isEnglish ? "Status" : "Durum"}</span>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value as Sale["status"])}
                                >
                                    <option value="completed">
                                        {isEnglish ? "Completed" : "Tamamlandı"}
                                    </option>
                                    <option value="pending">
                                        {isEnglish ? "Pending" : "Beklemede"}
                                    </option>
                                    <option value="cancelled">
                                        {isEnglish ? "Cancelled" : "İptal edildi"}
                                    </option>
                                </select>
                            </label>

                            <label className="vp-field" style={{ gridColumn: "1 / -1" }}>
                                <span>{isEnglish ? "Description" : "Açıklama"}</span>
                                <input
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder={
                                        isEnglish
                                            ? "Invoice or order description"
                                            : "Fatura, sipariş veya satış açıklaması"
                                    }
                                    maxLength={140}
                                />
                            </label>
                        </div>

                        <button type="submit" className="vp-primary-button">
                            <Plus size={17} />
                            {isEnglish ? "Save sale" : "Satışı kaydet"}
                        </button>
                    </form>

                    {feedback && (
                        <p
                            className={`vp-settings-message ${feedbackType === "error" ? "error" : ""
                                }`}
                            role="status"
                        >
                            {feedback}
                        </p>
                    )}
                </article>

                <article className="vp-settings-card vp-settings-business">
                    <div className="vp-settings-card-heading">
                        <div className="vp-settings-icon">
                            <Package size={20} />
                        </div>
                        <div>
                            <h3>{isEnglish ? "Sales history" : "Satış geçmişi"}</h3>
                            <p>
                                {isEnglish
                                    ? "Search records, update status, or remove entries."
                                    : "Kayıtları filtrele, durumunu değiştir veya sil."}
                            </p>
                        </div>
                    </div>

                    <div
                        style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "0.75rem",
                            marginBottom: "1rem",
                        }}
                    >
                        <label className="vp-field" style={{ flex: "1 1 220px" }}>
                            <span
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.35rem",
                                }}
                            >
                                <Search size={14} />
                                {isEnglish ? "Search" : "Ara"}
                            </span>
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={
                                    isEnglish
                                        ? "Customer, product, or note..."
                                        : "Müşteri, ürün veya açıklama..."
                                }
                            />
                        </label>

                        <label className="vp-field" style={{ minWidth: "160px" }}>
                            <span>{isEnglish ? "Filter status" : "Durum filtresi"}</span>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                            >
                                <option value="all">{isEnglish ? "All" : "Tümü"}</option>
                                <option value="completed">
                                    {isEnglish ? "Completed" : "Tamamlandı"}
                                </option>
                                <option value="pending">
                                    {isEnglish ? "Pending" : "Beklemede"}
                                </option>
                                <option value="cancelled">
                                    {isEnglish ? "Cancelled" : "İptal edildi"}
                                </option>
                            </select>
                        </label>
                    </div>

                    {filteredSales.length === 0 ? (
                        <p className="vp-settings-note">
                            {isEnglish
                                ? "No sales records match the current filter."
                                : "Seçilen filtreye uygun satış kaydı bulunamadı."}
                        </p>
                    ) : (
                        <ul className="vp-settings-feature-list">
                            {filteredSales.map((sale) => {
                                const cName = sale.customerId
                                    ? customerMap.get(sale.customerId)
                                    : undefined;
                                const pName = sale.productId
                                    ? productMap.get(sale.productId)
                                    : undefined;
                                const wName = sale.warehouseId
                                    ? warehouseMap.get(sale.warehouseId)
                                    : undefined;

                                return (
                                    <li
                                        key={sale.id}
                                        style={{
                                            justifyContent: "space-between",
                                            flexWrap: "wrap",
                                            gap: "0.75rem",
                                        }}
                                    >
                                        <div>
                                            <div
                                                style={{
                                                    display: "flex",
                                                    alignItems: "center",
                                                    gap: "0.45rem",
                                                }}
                                            >
                                                {sale.status === "completed" && (
                                                    <CheckCircle2 size={16} color="#10b981" />
                                                )}
                                                {sale.status === "pending" && (
                                                    <Clock size={16} color="#f59e0b" />
                                                )}
                                                {sale.status === "cancelled" && (
                                                    <XCircle size={16} color="#ef4444" />
                                                )}
                                                <strong>{sale.description}</strong>
                                                <span>
                                                    — {formatCurrency(sale.amount, currency, locale)}
                                                </span>
                                            </div>
                                            <small style={{ color: "#64748b" }}>
                                                {sale.date}
                                                {cName ? ` • ${cName}` : ""}
                                                {pName
                                                    ? ` • ${pName}${sale.quantity ? ` (${sale.quantity})` : ""}`
                                                    : ""}
                                                {wName ? ` • ${wName}` : ""}
                                            </small>
                                        </div>

                                        <div
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "0.5rem",
                                            }}
                                        >
                                            <select
                                                value={sale.status}
                                                onChange={(e) =>
                                                    handleStatusChange(
                                                        sale.id,
                                                        e.target.value as Sale["status"],
                                                    )
                                                }
                                                aria-label={
                                                    isEnglish
                                                        ? "Change sale status"
                                                        : "Satış durumunu değiştir"
                                                }
                                            >
                                                <option value="completed">
                                                    {isEnglish ? "Completed" : "Tamamlandı"}
                                                </option>
                                                <option value="pending">
                                                    {isEnglish ? "Pending" : "Beklemede"}
                                                </option>
                                                <option value="cancelled">
                                                    {isEnglish ? "Cancelled" : "İptal edildi"}
                                                </option>
                                            </select>

                                            <button
                                                type="button"
                                                className="vp-secondary-button"
                                                onClick={() => handleDeleteSale(sale.id)}
                                                aria-label={isEnglish ? "Delete sale" : "Satışı sil"}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </article>
            </div>
        </section>
    );
}