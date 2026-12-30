import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileCheck,
  FileSpreadsheet,
  FileText,
  History,
  LoaderCircle,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import * as mammoth from "mammoth/mammoth.browser";
import * as pdfjsLib from "pdfjs-dist";
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import * as XLSX from "xlsx";
import { useAppData } from "./context/AppDataContext";

type Target = "customer" | "product" | "sale" | "expense";

type ParsedSheet = {
  name: string;
  rows: string[][];
};

type ImportHistoryItem = {
  id: string;
  businessId: string;
  source: string;
  format: string;
  importedAt: string;
  imported: number;
  duplicates: number;
  invalid: number;
};

type PreviewRow = {
  values: Record<string, string>;
  valid: boolean;
  duplicate: boolean;
  message: string;
};

const HISTORY_STORAGE_KEY = "veripilot_import_history_v1";

const FIELD_LABELS: Record<Target, Record<string, string>> = {
  customer: {
    name: "Müşteri adı",
    email: "E-posta",
    phone: "Telefon",
    company: "Şirket",
    notes: "Not",
  },
  product: {
    name: "Ürün adı",
    sku: "Stok kodu",
    barcode: "Barkod",
    category: "Kategori",
    stock: "Stok miktarı",
    purchasePrice: "Alış fiyatı",
    salePrice: "Satış fiyatı",
    minimumStock: "Minimum stok",
  },
  sale: {
    description: "Satış açıklaması",
    customerName: "Müşteri adı",
    amount: "Tutar",
    date: "Tarih",
    status: "Durum",
  },
  expense: {
    description: "Gider açıklaması",
    category: "Kategori",
    amount: "Tutar",
    date: "Tarih",
  },
};

const ALIASES: Record<string, string[]> = {
  name: [
    "ad",
    "isim",
    "müşteri",
    "müşteri adı",
    "customer",
    "customer name",
    "name",
    "ürün",
    "ürün adı",
    "product",
    "product name",
  ],
  email: ["e-posta", "eposta", "mail", "email", "e-mail"],
  phone: ["telefon", "tel", "phone", "telephone", "gsm"],
  company: ["şirket", "firma", "company", "business"],
  notes: ["not", "notlar", "açıklama", "notes"],
  sku: ["stok kodu", "ürün kodu", "sku", "code", "product code"],
  barcode: ["barkod", "barcode", "barkod no", "ean", "upc"],
  category: ["kategori", "category", "grup", "group"],
  stock: ["stok", "stok miktarı", "miktar", "quantity", "stock", "adet"],
  purchasePrice: [
    "alış fiyatı",
    "alış",
    "maliyet",
    "birim maliyet",
    "purchase price",
    "cost",
  ],
  salePrice: ["satış fiyatı", "birim fiyat", "sale price", "selling price"],
  minimumStock: ["minimum stok", "kritik stok", "min stock", "minimum stock"],
  description: [
    "açıklama",
    "işlem",
    "ürün/hizmet",
    "description",
    "işlem açıklaması",
    "satış açıklaması",
  ],
  customerName: ["müşteri", "müşteri adı", "customer", "customer name"],
  amount: ["tutar", "toplam", "toplam tutar", "amount", "total", "price"],
  date: ["tarih", "işlem tarihi", "satış tarihi", "date", "transaction date"],
  status: ["durum", "status", "ödeme durumu"],
};

const HISTORY_DATE_FORMATTER = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
});

const formatHistoryDate = (value: string): string => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : HISTORY_DATE_FORMATTER.format(parsed);
};

function normalize(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ");
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const candidates = [",", ";", "\t", "|"];

  return (
    candidates
      .map((delimiter) => ({
        delimiter,
        count: firstLine.split(delimiter).length,
      }))
      .sort((a, b) => b.count - a.count)[0]?.delimiter ?? ","
  );
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      result.push(value.trim());
      value = "";
    } else {
      value += char;
    }
  }

  result.push(value.trim());
  return result;
}

function parseDelimitedText(text: string): string[][] {
  const delimiter = detectDelimiter(text);

  return text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => splitDelimitedLine(line, delimiter));
}

function buildUniqueHeaders(rawHeaders: string[] = []): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((header, index) => {
    const base = String(header ?? "").trim() || `Sütun ${index + 1}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count > 1 ? `${base} (${count})` : base;
  });
}

function makeObjects(
  rows: string[][],
  headers: string[],
): Record<string, string>[] {
  if (rows.length < 2) return [];

  return rows
    .slice(1)
    .map((row) => {
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        record[header] = String(row[index] ?? "").trim();
      });
      return record;
    })
    .filter((record) =>
      Object.values(record).some((value) => value.trim() !== ""),
    );
}

function parseNumber(value: string): number | null {
  if (!value.trim()) return null;

  let cleaned = value.replace(/[^\d,.-]/g, "").trim();

  if (!cleaned) return null;

  const comma = cleaned.lastIndexOf(",");
  const dot = cleaned.lastIndexOf(".");

  if (comma >= 0 && dot >= 0) {
    if (comma > dot) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (comma >= 0) {
    cleaned = cleaned.replace(",", ".");
  }

  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function parseDate(value: string): string {
  if (!value.trim()) return "";

  const localDate = value
    .trim()
    .match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);

  if (localDate) {
    const [, day, month, year] = localDate;
    const monthNum = Number(month);
    const dayNum = Number(day);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    return "";
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }

  return "";
}

function resolveImportDate(value: string): string {
  if (!value.trim()) return new Date().toISOString().slice(0, 10);
  return parseDate(value);
}

function detectMapping(headers: string[], target: Target): Record<string, string> {
  const result: Record<string, string> = {};
  const normalizedHeaders = headers.map((header) => ({
    raw: header,
    normalized: normalize(header),
  }));

  Object.keys(FIELD_LABELS[target]).forEach((field) => {
    const aliases = new Set((ALIASES[field] ?? []).map(normalize));
    const found = normalizedHeaders.find((item) =>
      aliases.has(item.normalized),
    );
    if (found) result[field] = found.raw;
  });

  return result;
}

function makeRowValues(
  record: Record<string, string>,
  mapping: Record<string, string>,
  target: Target,
): Record<string, string> {
  const result: Record<string, string> = {};

  Object.keys(FIELD_LABELS[target]).forEach((field) => {
    const sourceColumn = mapping[field];
    result[field] = sourceColumn
      ? String(record[sourceColumn] ?? "").trim()
      : "";
  });

  return result;
}

function createRecordId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function ImportModule() {
  const {
    activeBusiness,
    customers,
    products,
    sales,
    expenses,
    addCustomer,
    addProduct,
    addSale,
    addExpense,
  } = useAppData();

  const businessId = activeBusiness?.id ?? "";

  const [fileName, setFileName] = useState("");
  const [fileFormat, setFileFormat] = useState("");
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [selectedSheet, setSelectedSheet] = useState(0);
  const [target, setTarget] = useState<Target>("customer");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [historyRevision, setHistoryRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const parseRequestRef = useRef(0);

  const history = useMemo<ImportHistoryItem[]>(() => {
    void historyRevision;
    if (!businessId) return [];
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      const allHistory: ImportHistoryItem[] = saved ? JSON.parse(saved) : [];
      return allHistory.filter((item) => item.businessId === businessId);
    } catch {
      return [];
    }
  }, [businessId, historyRevision]);

  const currentSheet = sheets[selectedSheet];

  const headers = useMemo(
    () => buildUniqueHeaders(currentSheet?.rows[0]),
    [currentSheet],
  );

  const records = useMemo(
    () => makeObjects(currentSheet?.rows ?? [], headers),
    [currentSheet, headers],
  );

  const existingLookup = useMemo(() => {
    const customerEmails = new Set<string>();
    const customerNamePhones = new Set<string>();
    for (const c of customers) {
      if (c.email) customerEmails.add(normalize(c.email));
      customerNamePhones.add(`${normalize(c.name)}|${normalize(c.phone)}`);
    }

    const productSkus = new Set<string>();
    const productNames = new Set<string>();
    for (const p of products) {
      if (p.sku) productSkus.add(normalize(p.sku));
      productNames.add(normalize(p.name));
    }

    const saleKeys = new Set<string>();
    for (const s of sales) {
      saleKeys.add(`${normalize(s.description)}|${s.date}|${s.amount}`);
    }

    const expenseKeys = new Set<string>();
    for (const e of expenses) {
      expenseKeys.add(`${normalize(e.description)}|${e.date}|${e.amount}`);
    }

    return {
      customerEmails,
      customerNamePhones,
      productSkus,
      productNames,
      saleKeys,
      expenseKeys,
    };
  }, [customers, products, sales, expenses]);

  const { previewRows, validCount, duplicateCount, invalidCount } = useMemo(() => {
    let validTotal = 0;
    let duplicateTotal = 0;
    let invalidTotal = 0;
    const rows: PreviewRow[] = [];

    for (const record of records) {
      const values = makeRowValues(record, mapping, target);

      let valid: boolean;
      let reason = "";

      if (target === "customer") {
        valid = Boolean(values.name);
        if (!valid) reason = "Müşteri adı eksik";
      } else if (target === "product") {
        valid = Boolean(values.name);
        if (!valid) reason = "Ürün adı eksik";

        for (const field of [
          "stock",
          "purchasePrice",
          "salePrice",
          "minimumStock",
        ]) {
          if (values[field] && parseNumber(values[field]) === null) {
            valid = false;
            reason = "Sayısal alanlardan biri geçersiz";
          }
        }
      } else {
        const amount = parseNumber(values.amount);
        valid = Boolean(values.description) && amount !== null && amount >= 0;

        if (!values.description) reason = "Açıklama eksik";
        else if (amount === null || amount < 0) reason = "Tutar geçersiz";

        if (values.date && !parseDate(values.date)) {
          valid = false;
          reason = "Tarih biçimi tanınamadı";
        }
      }

      let duplicate: boolean;
      if (target === "customer") {
        duplicate = values.email
          ? existingLookup.customerEmails.has(normalize(values.email))
          : existingLookup.customerNamePhones.has(
            `${normalize(values.name)}|${normalize(values.phone)}`,
          );
      } else if (target === "product") {
        duplicate = values.sku
          ? existingLookup.productSkus.has(normalize(values.sku))
          : existingLookup.productNames.has(normalize(values.name));
      } else {
        const amount = parseNumber(values.amount);
        const date = resolveImportDate(values.date);
        const key = `${normalize(values.description)}|${date}|${amount}`;
        duplicate =
          target === "sale"
            ? existingLookup.saleKeys.has(key)
            : existingLookup.expenseKeys.has(key);
      }

      if (duplicate && valid) {
        reason = "Bu kayıt daha önce aktarılmış olabilir";
      }

      if (duplicate) duplicateTotal += 1;
      if (!valid) invalidTotal += 1;
      if (valid && !duplicate) validTotal += 1;

      rows.push({
        values,
        valid,
        duplicate,
        message: reason,
      });
    }

    return {
      previewRows: rows,
      validCount: validTotal,
      duplicateCount: duplicateTotal,
      invalidCount: invalidTotal,
    };
  }, [records, mapping, target, existingLookup]);

  async function parseFile(file: File) {
    const requestId = ++parseRequestRef.current;

    setLoading(true);
    setError("");
    setMessage("");
    setConfirmed(false);
    setSheets([]);
    setSelectedSheet(0);
    setMapping({});
    setFileName(file.name);

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    setFileFormat(extension.toUpperCase());

    try {
      const buffer = await file.arrayBuffer();
      if (parseRequestRef.current !== requestId) return;

      let parsed: ParsedSheet[] = [];

      if (extension === "xlsx" || extension === "xls") {
        const workbook = XLSX.read(buffer, { type: "array" });

        parsed = workbook.SheetNames.map((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
            header: 1,
            defval: "",
            raw: false,
          });

          return {
            name: sheetName,
            rows: rawRows.map((row) => row.map((cell) => String(cell ?? ""))),
          };
        });
      } else if (["csv", "tsv", "txt"].includes(extension)) {
        const text = new TextDecoder("utf-8").decode(buffer);
        parsed = [
          {
            name: file.name,
            rows: parseDelimitedText(text),
          },
        ];
      } else if (extension === "json") {
        const text = new TextDecoder("utf-8").decode(buffer);
        const data = JSON.parse(text);

        let list: Record<string, unknown>[] = [];

        if (Array.isArray(data)) {
          list = data;
        } else if (data && typeof data === "object") {
          const arrayProperty = Object.values(data).find(Array.isArray);

          if (arrayProperty) {
            list = arrayProperty as Record<string, unknown>[];
          } else {
            list = [data as Record<string, unknown>];
          }
        }

        if (list.length) {
          const extractedHeaders = [
            ...new Set(list.flatMap((item) => Object.keys(item))),
          ];
          parsed = [
            {
              name: file.name,
              rows: [
                extractedHeaders,
                ...list.map((item) =>
                  extractedHeaders.map((header) => String(item[header] ?? "")),
                ),
              ],
            },
          ];
        }
      } else if (extension === "xml") {
        const text = new TextDecoder("utf-8").decode(buffer);
        const xml = new DOMParser().parseFromString(text, "application/xml");

        if (xml.querySelector("parsererror")) {
          throw new Error("XML dosyasının biçimi okunamadı.");
        }

        const root = xml.documentElement;
        const children = Array.from(root.children);

        const entries = children.length
          ? children.map((element) => {
            const record: Record<string, string> = {};
            Array.from(element.children).forEach((child) => {
              record[child.tagName] = child.textContent?.trim() ?? "";
            });
            return Object.keys(record).length
              ? record
              : { [element.tagName]: element.textContent?.trim() ?? "" };
          })
          : [{ [root.tagName]: root.textContent?.trim() ?? "" }];

        const extractedHeaders = [
          ...new Set(entries.flatMap((entry) => Object.keys(entry))),
        ];

        parsed = [
          {
            name: file.name,
            rows: [
              extractedHeaders,
              ...entries.map((entry) =>
                extractedHeaders.map((header) => entry[header] ?? ""),
              ),
            ],
          },
        ];
      } else if (extension === "docx") {
        const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
        if (parseRequestRef.current !== requestId) return;

        const doc = new DOMParser().parseFromString(result.value, "text/html");
        const tableRows = Array.from(doc.querySelectorAll("table tr"));

        if (tableRows.length) {
          parsed = [
            {
              name: file.name,
              rows: tableRows.map((row) =>
                Array.from(row.querySelectorAll("th, td")).map(
                  (cell) => cell.textContent?.trim() ?? "",
                ),
              ),
            },
          ];
        } else {
          const lines = Array.from(doc.querySelectorAll("p"))
            .map((paragraph) => paragraph.textContent?.trim() ?? "")
            .filter(Boolean);

          parsed = [
            {
              name: file.name,
              rows: parseDelimitedText(lines.join("\n")),
            },
          ];
        }
      } else if (extension === "pdf") {
        const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
        if (parseRequestRef.current !== requestId) return;

        const rows: string[][] = [];

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent();
          if (parseRequestRef.current !== requestId) return;

          const grouped = new Map<number, { x: number; text: string }[]>();

          content.items.forEach((item) => {
            if (!("str" in item) || !item.str.trim()) return;

            const transform = item.transform;
            const y = Math.round(transform[5] / 3) * 3;
            const line = grouped.get(y) ?? [];

            line.push({
              x: transform[4],
              text: item.str.trim(),
            });

            grouped.set(y, line);
          });

          const pageRows = [...grouped.entries()]
            .sort((a, b) => b[0] - a[0])
            .map(([, line]) =>
              line.sort((a, b) => a.x - b.x).map((item) => item.text),
            );

          rows.push(...pageRows);
        }

        parsed = [
          {
            name: file.name,
            rows,
          },
        ];
      } else {
        throw new Error("Bu dosya biçimi desteklenmiyor.");
      }

      if (parseRequestRef.current !== requestId) return;

      parsed = parsed.filter((sheet) => sheet.rows.length > 0);

      if (!parsed.length) {
        throw new Error("Dosyada aktarılabilecek tablo veya veri bulunamadı.");
      }

      setSheets(parsed);
      setMapping(detectMapping(buildUniqueHeaders(parsed[0].rows[0]), target));
      setMessage(
        "Dosya okundu. Alan eşleştirmelerini kontrol edip önizlemeyi inceleyebilirsin.",
      );
    } catch (err) {
      if (parseRequestRef.current !== requestId) return;
      setError(
        err instanceof Error
          ? err.message
          : "Dosya okunurken beklenmeyen bir hata oluştu.",
      );
    } finally {
      if (parseRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) void parseFile(file);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragActive(false);
    if (loading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void parseFile(file);
  }

  function changeTarget(nextTarget: Target) {
    setTarget(nextTarget);
    setMapping(detectMapping(headers, nextTarget));
    setConfirmed(false);
  }

  function changeSheet(index: number) {
    setSelectedSheet(index);
    setMapping(detectMapping(buildUniqueHeaders(sheets[index]?.rows[0]), target));
    setConfirmed(false);
  }

  function saveHistory(item: ImportHistoryItem) {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      const allHistory: ImportHistoryItem[] = saved ? JSON.parse(saved) : [];
      const updated = [item, ...allHistory].slice(0, 200);

      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      setHistoryRevision((n) => n + 1);
    } catch {
      setError(
        "Kayıtlar aktarıldı ancak aktarım geçmişi tarayıcıya kaydedilemedi.",
      );
    }
  }

  function clearHistory() {
    if (!businessId || history.length === 0) return;
    if (
      !window.confirm(
        "Bu işletmeye ait aktarım geçmişini temizlemek istediğine emin misin?",
      )
    ) {
      return;
    }

    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      const allHistory: ImportHistoryItem[] = saved ? JSON.parse(saved) : [];
      const remaining = allHistory.filter(
        (entry) => entry.businessId !== businessId,
      );
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(remaining));
      setHistoryRevision((n) => n + 1);
    } catch {
      setError("Aktarım geçmişi temizlenemedi.");
    }
  }

  function confirmImport() {
    if (!businessId) {
      setError("Önce bir işletme seçmelisin.");
      return;
    }

    if (!validCount) {
      setError("Aktarılabilecek geçerli kayıt bulunamadı.");
      return;
    }

    let imported = 0;

    const customerByName =
      target === "sale"
        ? new Map(customers.map((c) => [normalize(c.name), c.id]))
        : null;

    try {
      previewRows.forEach((row) => {
        if (!row.valid || row.duplicate) return;

        const values = row.values;

        if (target === "customer") {
          addCustomer({
            name: values.name,
            email: values.email,
            phone: values.phone,
            company: values.company,
            notes: values.notes,
          });
        } else if (target === "product") {
          addProduct({
            name: values.name,
            sku: values.sku,
            barcode: values.barcode || "",
            category: values.category,
            stock: parseNumber(values.stock) ?? 0,
            purchasePrice: parseNumber(values.purchasePrice) ?? 0,
            salePrice: parseNumber(values.salePrice) ?? 0,
            minimumStock: parseNumber(values.minimumStock) ?? 0,
          });
        } else if (target === "sale") {
          const customerId =
            (values.customerName &&
              customerByName?.get(normalize(values.customerName))) ||
            null;

          const statusText = normalize(values.status);
          const status = ["bekliyor", "pending", "unpaid"].includes(statusText)
            ? "pending"
            : ["iptal", "iptal edildi", "cancelled", "canceled"].includes(
              statusText,
            )
              ? "cancelled"
              : "completed";

          addSale({
            customerId,
            description: values.description,
            amount: parseNumber(values.amount) ?? 0,
            date: resolveImportDate(values.date),
            status,
          });
        } else {
          addExpense({
            description: values.description,
            category: values.category || "Diğer",
            amount: parseNumber(values.amount) ?? 0,
            date: resolveImportDate(values.date),
          });
        }

        imported += 1;
      });

      const item: ImportHistoryItem = {
        id: createRecordId(),
        businessId,
        source: fileName,
        format: fileFormat,
        importedAt: new Date().toISOString(),
        imported,
        duplicates: duplicateCount,
        invalid: invalidCount,
      };

      saveHistory(item);
      setConfirmed(true);
      setMessage(
        `${imported} kayıt işletmene aktarıldı. ${duplicateCount} olası tekrar ve ${invalidCount} hatalı kayıt atlandı.`,
      );
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? `Aktarım sırasında hata oluştu: ${err.message}`
          : "Aktarım sırasında beklenmeyen bir hata oluştu.",
      );
    }
  }

  function resetImport() {
    parseRequestRef.current += 1;
    setLoading(false);
    setFileName("");
    setFileFormat("");
    setSheets([]);
    setSelectedSheet(0);
    setMapping({});
    setError("");
    setMessage("");
    setConfirmed(false);
  }

  return (
    <div className="vp-data-module vp-import-module">
      <div className="vp-module-header">
        <div>
          <span className="vp-eyebrow">VERİ YÖNETİMİ</span>
          <h2>Veri ve Belge Aktarma Merkezi</h2>
          <p>Dosyalarındaki verileri kontrol ederek VeriPilot'a aktar.</p>
        </div>
        {sheets.length > 0 && (
          <button
            type="button"
            className="vp-secondary-button"
            onClick={resetImport}
          >
            <RefreshCw size={16} />
            Yeni aktarım
          </button>
        )}
      </div>

      <div className="vp-import-format-list">
        <div>
          <FileSpreadsheet size={17} />
          <span>Excel, CSV, TSV</span>
        </div>
        <div>
          <FileText size={17} />
          <span>TXT, JSON, XML</span>
        </div>
        <div>
          <FileCheck size={17} />
          <span>PDF, Word</span>
        </div>
      </div>

      {!sheets.length && (
        <label
          className={`vp-import-dropzone ${dragActive ? "active" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!loading) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt,.json,.xml,.pdf,.docx"
            onChange={handleFileChange}
            disabled={loading}
          />
          {loading ? (
            <LoaderCircle className="vp-import-spinner" size={34} />
          ) : (
            <Upload size={34} />
          )}
          <strong>
            {loading
              ? "Dosya okunuyor..."
              : "Dosyanı buraya sürükle veya seç"}
          </strong>
          <span>Excel, CSV, TSV, TXT, JSON, XML, PDF veya DOCX</span>
          <small>
            Dosya tarayıcıda işlenir. Aktarım sen onaylayana kadar yapılmaz.
          </small>
        </label>
      )}

      {error && (
        <div className="vp-import-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="vp-import-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      {sheets.length > 0 && (
        <>
          <div className="vp-import-file-card">
            <div className="vp-import-file-icon">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <strong>{fileName}</strong>
              <span>
                {fileFormat} · {sheets.length} veri sayfası bulundu
              </span>
            </div>
            <span className="vp-import-file-status">Okundu</span>
          </div>

          {sheets.length > 1 && (
            <div className="vp-form-panel">
              <div className="vp-form-heading">
                <div>
                  <h3>Çalışma sayfası</h3>
                  <p>
                    Aktarmak istediğin sayfayı seç. Her sayfa ayrı
                    değerlendirilir.
                  </p>
                </div>
              </div>
              <div className="vp-import-sheet-list">
                {sheets.map((sheet, index) => (
                  <button
                    key={`${sheet.name}-${index}`}
                    type="button"
                    className={selectedSheet === index ? "active" : ""}
                    onClick={() => changeSheet(index)}
                  >
                    {sheet.name}
                    <span>{Math.max(0, sheet.rows.length - 1)} satır</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="vp-form-panel">
            <div className="vp-form-heading">
              <div>
                <h3>Aktarım hedefi ve alan eşleştirme</h3>
                <p>
                  Dosyandaki sütunların VeriPilot'ta hangi alanlara karşılık
                  geldiğini kontrol et.
                </p>
              </div>
            </div>

            <div className="vp-import-target">
              <label className="vp-field">
                <span>Hangi modüle aktarılacak?</span>
                <select
                  value={target}
                  onChange={(event) =>
                    changeTarget(event.target.value as Target)
                  }
                  disabled={confirmed}
                >
                  <option value="customer">Müşteriler</option>
                  <option value="product">Stok / Ürünler</option>
                  <option value="sale">Satışlar</option>
                  <option value="expense">Giderler</option>
                </select>
              </label>
            </div>

            <div className="vp-import-mapping-grid">
              {Object.entries(FIELD_LABELS[target]).map(([field, label]) => (
                <label className="vp-field" key={field}>
                  <span>{label}</span>
                  <select
                    value={mapping[field] ?? ""}
                    onChange={(event) => {
                      setMapping((current) => ({
                        ...current,
                        [field]: event.target.value,
                      }));
                      setConfirmed(false);
                    }}
                    disabled={confirmed}
                  >
                    <option value="">Eşleştirme yok</option>
                    {headers.map((header, index) => (
                      <option key={`${header}-${index}`} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="vp-import-stats">
            <div>
              <span>Toplam satır</span>
              <strong>{previewRows.length}</strong>
            </div>
            <div>
              <span>Aktarılabilir</span>
              <strong className="good">{validCount}</strong>
            </div>
            <div>
              <span>Olası tekrar</span>
              <strong className="warning">{duplicateCount}</strong>
            </div>
            <div>
              <span>Hatalı</span>
              <strong className="bad">{invalidCount}</strong>
            </div>
          </div>

          <div className="vp-table-panel">
            <div className="vp-table-heading">
              <div>
                <h3>Aktarım önizlemesi</h3>
                <p>Kontrol etmediğin veya hatalı olan kayıtlar aktarılmaz.</p>
              </div>
              <span className="vp-table-count">{previewRows.length} satır</span>
            </div>

            <div className="vp-table-scroll">
              <table className="vp-data-table vp-import-table">
                <thead>
                  <tr>
                    <th>Durum</th>
                    {Object.entries(FIELD_LABELS[target]).map(
                      ([field, label]) => (
                        <th key={field}>{label}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.slice(0, 100).map((row, index) => (
                    <tr key={index}>
                      <td>
                        {row.duplicate ? (
                          <span className="vp-import-row-status duplicate">
                            Tekrar olabilir
                          </span>
                        ) : row.valid ? (
                          <span className="vp-import-row-status valid">
                            Hazır
                          </span>
                        ) : (
                          <span className="vp-import-row-status invalid">
                            {row.message || "Hatalı"}
                          </span>
                        )}
                      </td>
                      {Object.keys(FIELD_LABELS[target]).map((field) => (
                        <td key={field}>{row.values[field] || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {previewRows.length > 100 && (
              <p className="vp-import-limit-note">
                Önizlemede ilk 100 satır gösteriliyor. Sayaçlar tüm satırları
                kapsar.
              </p>
            )}

            <div className="vp-import-actions">
              <span>
                Tekrar olabilecek ve hatalı satırlar otomatik olarak atlanır.
              </span>
              <button
                type="button"
                className="vp-primary-button"
                onClick={confirmImport}
                disabled={!validCount || confirmed || loading}
              >
                <ArrowRight size={16} />
                {confirmed ? "Aktarım tamamlandı" : `${validCount} kaydı aktar`}
              </button>
            </div>
          </div>
        </>
      )}

      <div className="vp-table-panel">
        <div className="vp-table-heading">
          <div>
            <h3>
              <History size={17} /> Aktarım geçmişi
            </h3>
            <p>Bu işletmede yapılan son dosya aktarımları.</p>
          </div>
          <div className="vp-row-actions">
            {history.length > 0 && (
              <button
                type="button"
                className="vp-secondary-button"
                onClick={clearHistory}
              >
                <Trash2 size={15} />
                Geçmişi temizle
              </button>
            )}
            <span className="vp-table-count">{history.length} işlem</span>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="vp-empty-state">
            <strong>Henüz aktarım yapılmadı</strong>
            <span>Onayladığın dosya aktarımları burada listelenecek.</span>
          </div>
        ) : (
          <div className="vp-table-scroll">
            <table className="vp-data-table">
              <thead>
                <tr>
                  <th>Dosya</th>
                  <th>Tarih</th>
                  <th>Aktarılan</th>
                  <th>Tekrar</th>
                  <th>Hatalı</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.source}</strong>
                      <span className="vp-table-subtext">{item.format}</span>
                    </td>
                    <td>{formatHistoryDate(item.importedAt)}</td>
                    <td>{item.imported}</td>
                    <td>{item.duplicates}</td>
                    <td>{item.invalid}</td>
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