# Dershane Açılış Projesi — Proje Yönetim Paneli v2.0

PostgreSQL destekli, PMI / Şelale (Waterfall) metodolojisine uygun, dershane (özel öğretim kurumu) açılış sürecini uçtan uca yöneten web tabanlı proje yönetim paneli.

## Öne Çıkan Özellikler

- **Görev yönetimi (CRUD)** — Ekle, düzenle, sil; durum/ilerleme hızlı güncelleme.
- **Dinamik Kritik Yol (CPM)** — Süre + bağımlılıklardan otomatik hesap; sabit liste değil.
- **SVG Gantt Şeması** — Bağımlılık okları, durum tarihi çizgisi, gecikmiş görev vurgusu, kritik yol çerçevesi.
- **İş Kırılım Yapısı (WBS)** — Faz / görev hiyerarşisi ve faz bazlı maliyet.
- **Kaynak yönetimi (CRUD)** — İş yükü ve toplam maliyet özetleriyle.
- **Risk yönetimi (CRUD)** — Olasılık × etki, seviye ve önleyici eylem planı.
- **Kazanılan Değer Analizi (EVM)** — BAC, PV, EV, AC, CV, SV, CPI, SPI, EAC; durum tarihi ayarlanabilir.
- **Finansal Analiz** — Öğrenci ücreti / kapasite / işletme gideri varsayımlarıyla yıllık kâr–zarar ve başabaş (break-even) öğrenci sayısı.
- **MEB Uyumluluk Kontrol Listesi** — Resmi evrak ve izinleri kategori, yetkili kurum ve durumla takip.
- **Dışa aktarım** — JSON, Excel (.xlsx) ve PDF (yazdır/PDF olarak kaydet).

## Mimari

```
.
├── server.js              Express API (PostgreSQL)
├── schema.sql             Şema + tohum (seed) veri
├── package.json
├── public/
│   ├── index.html         Tek dosyalık SPA arayüz
│   └── calc.js            Paylaşılan hesap modülü (CPM, EVM, başabaş)
├── test/
│   └── calc.test.js       node:test birim testleri
└── .env.example
```

`public/calc.js` hem tarayıcıda (`window.Calc`) hem Node tarafında (`require('./public/calc.js')`) çalışacak şekilde UMD desenli yazılmıştır; böylece kritik yol, EVM ve başabaş hesapları frontend, backend (Excel rapor) ve testler arasında **tek kaynaktan** beslenir.

## Kurulum

### Gereksinimler

- Node.js 18+ (yerleşik `node --test` için)
- PostgreSQL 13+

### Adımlar

1. **Bağımlılıkları yükle**

   ```bash
   npm install
   ```

2. **Veritabanını oluştur**

   ```bash
   createdb dershane_proje
   psql -d dershane_proje -f schema.sql
   ```

3. **`.env` dosyasını hazırla**

   `.env.example` dosyasını `.env` olarak kopyalayıp kendi PostgreSQL bilgilerini gir:

   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=dershane_proje
   DB_USER=postgres
   DB_PASSWORD=*****
   PORT=3000
   ```

4. **Sunucuyu başlat**

   ```bash
   npm start          # üretim
   npm run dev        # nodemon ile geliştirme
   ```

5. Tarayıcıdan aç: <http://localhost:3000>

## Testler

Saf hesap fonksiyonları (CPM, EVM, başabaş) veritabanı gerektirmeyen birim testleriyle korunur:

```bash
npm test
```

## API Referansı (özet)

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET / POST / PUT / DELETE | `/api/tasks[/:id]` | Görev CRUD |
| PATCH | `/api/tasks/:id/status` | Yalnız durum & ilerleme |
| GET / POST / PUT / DELETE | `/api/resources[/:id]` | Kaynak CRUD |
| GET / POST / PUT / DELETE | `/api/risks[/:id]` | Risk CRUD |
| GET / POST / PUT / DELETE | `/api/compliance[/:id]` | MEB uyumluluk CRUD |
| GET / PUT | `/api/settings` | Finansal parametreler |
| GET | `/api/export` | Tüm veri + hesaplar (JSON) |
| GET | `/api/export/excel` | Çok sayfalı .xlsx raporu |
| POST | `/api/reset` | Görev verilerini varsayılana döndür |

## Sürüm Notları

### v2.0
- Görev düzenleme aracı (PUT) ve veritabanından beslenen dinamik faz/kaynak listeleri.
- Kaynak, Risk ve MEB Uyumluluk için tam CRUD.
- Hard-coded kritik yol kaldırıldı; dinamik CPM (`calc.js`).
- Gantt yeniden yazıldı — SVG tabanlı, bağımlılık okları, durum tarihi çizgisi, gecikme vurgusu.
- Gerçek EVM (AC, PV, CV, SV, CPI, SPI, EAC) ve ayarlanabilir durum tarihi.
- Yeni **Finansal Analiz** sekmesi: gelir projeksiyonu ve başabaş analizi.
- Yeni **MEB Uyumluluk** sekmesi: evrak/izin kontrol listesi.
- Excel (.xlsx) raporu ve yazdır/PDF çıktısı.
- README, `.gitignore` ve birim testler.

## Lisans

This project is licensed under the MIT License.

You are free to use, modify and distribute this project in accordance with the terms of the MIT License. See LICENSE file for full details.
