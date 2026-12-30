# VeriPilot

**VeriPilot**, işletmelerin satış, müşteri, stok, finans ve raporlama süreçlerini tek bir arayüzden yönetebilmesi için geliştirilmiş; **React + TypeScript + Vite** tabanlı, yerel **Ollama** yapay zekâ entegrasyonuna sahip modern bir işletme yönetim uygulamasıdır.

---

## Temel Özellikler

- **Genel Bakış:** İşletmeye ait özet göstergeler, kritik stok ve satış bildirimleri, hızlı gezinme.
- **Satış Yönetimi:** Tamamlanan, bekleyen ve iptal edilen satışların takibi.
- **Müşteri Yönetimi:** Müşteri kartları, iletişim bilgileri ve firma kayıtları.
- **Stok Yönetimi:** Ürün tanımları, stok kodları (SKU), alış/satış fiyatları ve minimum stok uyarıları.
- **Finans Yönetimi:** Gelir ve gider kayıtları; `TRY`, `USD` ve `EUR` para birimi desteği.
- **Raporlar:** İşletme performansını görselleştiren grafikler ve analizler.
- **Veri Aktarma Merkezi:** `.xlsx`, `.xls`, `.csv`, `.tsv`, `.txt`, `.json`, `.xml`, `.pdf` ve `.docx` dosyalarından müşteri, ürün, satış ve gider verilerini önizleyerek içe aktarma.
- **VeriPilot AI:** Yerel Ollama modeli üzerinden çalışan yapay zekâ asistanı:
  - **Genel Mod:** Genel konularda Türkçe sohbet ve soru-cevap.
  - **İşletme Analizi Modu:** Aktif işletmenin müşteri, ürün, stok, satış ve gider verilerine dayanarak analiz ve öneriler üretme.
- **Ayarlar:** İşletme bilgilerini yönetme ve yerel veritabanını sıfırlama/düzenleme.

---

## Kullanılan Teknolojiler

### Ön Yüz (Frontend)
- **React 19** & **TypeScript**
- **Vite 8** (geliştirme ve derleme aracı)
- **Lucide React** (ikonlar)
- **Recharts** (grafikler ve rapor görselleştirme)
- **XLSX**, **Mammoth**, **PDF.js (`pdfjs-dist`)** (belge ve tablo içe aktarma)

### Arka Uç / AI Sunucusu (`server/index.js`)
- **Node.js** & **Express 5**
- **Zod** (istek ve veri doğrulama)
- **Helmet** & **express-rate-limit** (temel güvenlik başlıkları ve istek sınırlama)
- **Ollama** (yerel büyük dil modeli sunucusu)

### Veri Saklama
- Uygulama verileri varsayılan olarak tarayıcının `localStorage` alanında (`veripilot_database_v1`) saklanır.

---

## Gereksinimler

Projeyi yerel ortamınızda çalıştırmak için aşağıdakilerin kurulu olması gerekir:

1. **Node.js** (güncel LTS sürümü önerilir) ve **npm**
2. **Ollama** *(yalnızca VeriPilot AI özelliğini kullanmak için)* — [ollama.com](https://ollama.com) üzerinden kurulabilir.

---

## Kurulum ve Çalıştırma

### 1. Bağımlılıkları Yükleyin

```bash
npm install
```

### 2. Ortam Değişkenlerini Ayarlayın (İsteğe Bağlı)

AI sunucusu (`server/index.js`), proje kök dizinindeki `.env` dosyasını okur. Varsayılan değerlerle çalışmak istemiyorsanız `.env` dosyanızı aşağıdaki değişkenlere göre düzenleyebilirsiniz:

```env
PORT=3001
OLLAMA_MODEL=llama3.2:3b
OLLAMA_URL=http://127.0.0.1:11434
```

### 3. Yerel AI Modelini Hazırlayın (VeriPilot AI için)

Ollama kuruluysa kullanacağınız modeli indirin ve Ollama servisinin çalıştığından emin olun:

```bash
ollama pull llama3.2:3b
```

### 4. Uygulamayı Başlatın

Ön yüz ve AI sunucusu iki ayrı terminalde çalıştırılır:

**1. Terminal — Ön yüz (Vite):**
```bash
npm run dev
```
Uygulama varsayılan olarak `http://localhost:5173` adresinde açılır.

**2. Terminal — AI Sunucusu (Express):**
```bash
npm run server
```
Geliştirme sırasında dosya değişikliklerinde sunucunun otomatik yeniden başlaması için:
```bash
npm run server:dev
```
AI sunucusu varsayılan olarak `http://localhost:3001` adresinde çalışır.

---

## Kullanılabilir Komutlar

| Komut | Açıklama |
| :--- | :--- |
| `npm run dev` | Vite geliştirme sunucusunu başlatır (`http://localhost:5173`). |
| `npm run server` | Express tabanlı AI sunucusunu başlatır (`http://localhost:3001`). |
| `npm run server:dev` | AI sunucusunu izleme (`--watch`) modunda başlatır. |
| `npm run build` | TypeScript kontrolü yapar ve `dist/` klasörüne üretim derlemesi alır. |
| `npm run lint` | Proje genelinde ESLint kod kalitesi kontrollerini çalıştırır. |
| `npm run preview` | Alınan üretim derlemesini yerel olarak önizler (`http://localhost:4173`). |

---

## Proje Yapısı

```text
VeriPilot/
├── public/                 # Statik dosyalar
├── server/
│   └── index.js            # Express AI sunucusu ve Ollama entegrasyonu
├── src/
│   ├── assets/             # Görsel varlıklar
│   ├── context/
│   │   └── AppDataContext.tsx  # Uygulama durum yönetimi
│   ├── data/
│   │   └── initialData.ts      # Başlangıç / örnek işletme verileri
│   ├── lib/
│   │   └── database.ts         # localStorage okuma/yazma yardımcıları
│   ├── types/
│   │   └── index.ts            # Ortak TypeScript tipleri
│   ├── AIModule.tsx            # VeriPilot AI sohbet ve analiz modülü
│   ├── CustomerModule.tsx      # Müşteri yönetimi modülü
│   ├── ImportModule.tsx        # Çok formatlı veri içe aktarma modülü
│   ├── ReportsModule.tsx       # Raporlar ve grafikler modülü
│   ├── SalesFinanceModules.tsx # Satış ve finans yönetim modülleri
│   ├── SettingsModule.tsx      # Ayarlar modülü
│   ├── VeriPilotHome.tsx       # Ana kabuk, menü, genel bakış ve stok ekranı
│   ├── App.tsx                 # Kök bileşen
│   └── main.tsx                # Uygulama giriş noktası
├── eslint.config.js        # ESLint yapılandırması
├── package.json            # Bağımlılıklar ve npm komutları
├── tsconfig.json           # TypeScript yapılandırması
└── vite.config.ts          # Vite yapılandırması
```

---

## AI Sunucusu Uç Noktaları

- `GET /api/health` — Ollama bağlantısını ve yapılandırılan modelin hazır olup olmadığını kontrol eder.
- `POST /api/ai/chat` — `general` veya `business` modunda yapay zekâ yanıtı döndürür.

> **Not:** Güvenlik ve kaynak koruması amacıyla `/api/ai/chat` uç noktasında 15 dakikalık pencerede 20 istek sınırı (rate limit) uygulanır. Ayrıca CORS yalnızca yerel Vite geliştirme (`5173`) ve önizleme (`4173`) adreslerine izin verecek şekilde yapılandırılmıştır.
