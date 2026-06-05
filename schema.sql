-- =====================================================
-- Dershane Acilis Projesi — PostgreSQL Semasi v2.0
-- =====================================================

CREATE TABLE IF NOT EXISTS tasks (
  id          SERIAL PRIMARY KEY,
  name        TEXT        NOT NULL,
  phase       TEXT        NOT NULL,
  start_date  DATE        NOT NULL,
  end_date    DATE        NOT NULL,
  duration    INTEGER     NOT NULL DEFAULT 1,
  pred        TEXT        NOT NULL DEFAULT '-',
  resource    TEXT        NOT NULL,
  cost        INTEGER     NOT NULL DEFAULT 0,
  actual_cost INTEGER     NOT NULL DEFAULT 0,
  status      TEXT        NOT NULL DEFAULT 'Beklemede'
                CHECK (status IN ('Beklemede','Devam Ediyor','Tamamlandı')),
  progress    INTEGER     NOT NULL DEFAULT 0
                CHECK (progress BETWEEN 0 AND 100),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS actual_cost INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS resources (
  id    SERIAL PRIMARY KEY,
  name  TEXT    NOT NULL UNIQUE,
  role  TEXT    NOT NULL,
  rate  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS risks (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  probability TEXT NOT NULL,
  impact      TEXT NOT NULL,
  level       TEXT NOT NULL CHECK (level IN ('low','med','high')),
  action      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS compliance (
  id        SERIAL PRIMARY KEY,
  title     TEXT NOT NULL,
  category  TEXT NOT NULL DEFAULT 'Genel',
  authority TEXT NOT NULL DEFAULT '-',
  required  BOOLEAN NOT NULL DEFAULT TRUE,
  status    TEXT NOT NULL DEFAULT 'Eksik'
              CHECK (status IN ('Eksik','Hazırlanıyor','Tamam')),
  note      TEXT NOT NULL DEFAULT ''
);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- SEED: Kaynaklar
INSERT INTO resources (name, role, rate) VALUES
  ('Ahmet K.',     'Proje Yöneticisi',            3000),
  ('Leyla M.',     'Hukuk & İzin Uzmanı',         2000),
  ('Murat S.',     'Muhasebeci & Mali Müşavir',   1500),
  ('İnşaat Ekibi', 'İnşaat, Tadilat & Tesisat',   5000),
  ('Emre T.',      'IT & Teknoloji Uzmanı',       2500),
  ('Selma A.',     'İK Müdürü & Kurucu Ortak',    2200),
  ('Dr. Hasan B.', 'Akademik Koordinatör',        2800),
  ('Kaan D.',      'Pazarlama & Marka Uzmanı',    2000),
  ('Tüm Ekip',     'Operasyonel Kadro',           8000)
ON CONFLICT (name) DO NOTHING;

-- SEED: Görevler
INSERT INTO tasks (id, name, phase, start_date, end_date, duration, pred, resource, cost, actual_cost, status, progress) VALUES
  (1,'Pazar Araştırması & Rakip Analizi','Planlama','2026-06-01','2026-06-10',10,'-','Ahmet K.',12000,12500,'Tamamlandı',100),
  (2,'Fizibilite Raporu & İş Planı Hazırlama','Planlama','2026-06-11','2026-06-22',12,'1','Ahmet K.',15000,14500,'Tamamlandı',100),
  (3,'Konum Seçimi, Kira Sözleşmesi & Depozito','Planlama','2026-06-23','2026-07-07',15,'2','Ahmet K.',150000,155000,'Tamamlandı',100),
  (4,'MEB Özel Öğretim Kurumu Açma İzni Başvurusu','Yasal İzinler','2026-07-08','2026-08-06',30,'3','Leyla M.',25000,16000,'Devam Ediyor',60),
  (5,'İşyeri Açma & Çalışma Ruhsatı (Belediye)','Yasal İzinler','2026-07-08','2026-07-17',10,'3','Leyla M.',8000,8000,'Tamamlandı',100),
  (6,'Vergi Kaydı, SGK & Muhasebe Kurulumu','Yasal İzinler','2026-07-08','2026-07-14',7,'3','Murat S.',5000,5200,'Tamamlandı',100),
  (7,'İtfaiye & Binanın Teknik Uygunluk Raporu','Yasal İzinler','2026-07-18','2026-07-27',10,'5','Leyla M.',6000,3200,'Devam Ediyor',50),
  (8,'Mimari Proje & Sınıf Planlaması','Mekan Hazırlığı','2026-07-08','2026-07-17',10,'3','İnşaat Ekibi',30000,31000,'Tamamlandı',100),
  (9,'İnşaat, Bölme Duvarı & Alçıpan','Mekan Hazırlığı','2026-07-18','2026-08-06',20,'8','İnşaat Ekibi',100000,48000,'Devam Ediyor',45),
  (10,'Elektrik, Veri & Aydınlatma Tesisatı','Mekan Hazırlığı','2026-07-18','2026-08-01',15,'8','İnşaat Ekibi',55000,23000,'Devam Ediyor',40),
  (11,'Boya, Zemin Kaplaması & Akustik Yalıtım','Mekan Hazırlığı','2026-08-07','2026-08-18',12,'9,10','İnşaat Ekibi',65000,0,'Beklemede',0),
  (12,'Tabela, Pano & İç Dekorasyon','Mekan Hazırlığı','2026-08-19','2026-08-26',8,'11','İnşaat Ekibi',35000,0,'Beklemede',0),
  (13,'Akıllı Tahta & Projeksiyon Sistemi Kurulumu','Teknoloji & Altyapı','2026-08-19','2026-08-28',10,'11','Emre T.',150000,0,'Beklemede',0),
  (14,'Bilgisayar, Yazıcı & Donanım Alımı','Teknoloji & Altyapı','2026-08-07','2026-08-14',8,'7','Emre T.',90000,0,'Beklemede',0),
  (15,'Öğrenci Yönetim Yazılımı & CRM Kurulumu','Teknoloji & Altyapı','2026-08-15','2026-08-26',12,'14','Emre T.',30000,0,'Beklemede',0),
  (16,'Güvenlik Kameraları & Kartlı Giriş Sistemi','Teknoloji & Altyapı','2026-08-07','2026-08-13',7,'7','Emre T.',25000,0,'Beklemede',0),
  (17,'Öğretmen İlanı & Başvuru Süreci','Personel','2026-07-08','2026-07-22',15,'6','Selma A.',8000,8000,'Tamamlandı',100),
  (18,'Öğretmen Mülakatları & İşe Alım','Personel','2026-07-23','2026-08-06',15,'17','Selma A.',10000,7500,'Devam Ediyor',70),
  (19,'İdari Personel Alımı (Sekreter, Güvenlik)','Personel','2026-07-23','2026-08-01',10,'17','Selma A.',8000,5000,'Devam Ediyor',60),
  (20,'Öğretmen Pedagoji & Kurum Uyum Eğitimi','Personel','2026-08-07','2026-08-18',12,'18','Dr. Hasan B.',20000,0,'Beklemede',0),
  (21,'Ders Programı & Yıllık Müfredat Planlaması','Müfredat & Materyal','2026-07-08','2026-07-22',15,'6','Dr. Hasan B.',15000,12000,'Devam Ediyor',80),
  (22,'Deneme Sınavı Kitapları & Test Materyali Alımı','Müfredat & Materyal','2026-07-23','2026-08-01',10,'21','Dr. Hasan B.',45000,0,'Beklemede',0),
  (23,'Dijital Ders İçerikleri & Video Müfredat','Müfredat & Materyal','2026-07-08','2026-07-27',20,'6','Dr. Hasan B.',35000,20000,'Devam Ediyor',55),
  (24,'Kurumsal Kimlik, Logo & Marka Tasarımı','Pazarlama','2026-07-08','2026-07-17',10,'6','Kaan D.',18000,18500,'Tamamlandı',100),
  (25,'Web Sitesi & Sosyal Medya Hesapları Kurulumu','Pazarlama','2026-07-18','2026-08-01',15,'24','Kaan D.',25000,17000,'Devam Ediyor',65),
  (26,'Broşür, Afiş & Tanıtım Materyalleri Baskısı','Pazarlama','2026-07-18','2026-07-25',8,'24','Kaan D.',20000,15500,'Devam Ediyor',75),
  (27,'Okul Tanıtım Günleri & Ön Kayıt Kampanyası','Pazarlama','2026-08-02','2026-08-21',20,'25,26','Kaan D.',40000,0,'Beklemede',0),
  (28,'Deneme Dersleri & Tüm Sistem Testi','Açılış','2026-09-01','2026-09-07',7,'13,15,20,22','Tüm Ekip',15000,0,'Beklemede',0),
  (29,'Öğrenci Oryantasyon & Veli Bilgilendirme','Açılış','2026-09-08','2026-09-10',3,'28','Tüm Ekip',10000,0,'Beklemede',0),
  (30,'Resmi Açılış Töreni','Açılış','2026-09-15','2026-09-15',1,'29,27','Tüm Ekip',30000,0,'Beklemede',0)
ON CONFLICT (id) DO NOTHING;

SELECT setval('tasks_id_seq', (SELECT MAX(id) FROM tasks));

-- SEED: Riskler
INSERT INTO risks (name, probability, impact, level, action) VALUES
  ('MEB Özel Öğretim Kurumu İzin Sürecinin Uzaması','Yüksek','Yüksek','high',
   'Başvuru evraklarını bir hukukçu eşliğinde eksiksiz hazırla; ilerleme dilekçelerini 2 haftada bir takip et.'),
  ('Branşında Deneyimli Öğretmen Bulunamaması','Orta','Yüksek','high',
   'Üniversite kariyer merkezleri ve öğretmen platformlarında eş zamanlı ilan ver; maaşı piyasa üstü konumlandır.'),
  ('İnşaat & Malzeme Maliyetlerinde Enflasyon Artışı','Yüksek','Orta','med',
   'Sabit fiyatlı sözleşme imzala; bütçeye %10 contingency rezervi ekle.'),
  ('Yeterli Öğrenci Kaydının Gerçekleştirilememesi','Orta','Yüksek','high',
   'Açılıştan 2 ay önce tanıtım kampanyasını başlat; erken kayıt indirimi uygula. En az 40 öğrenci eşiği hedefle.'),
  ('Rakip Dershanelerin Agresif Fiyat Savaşı','Orta','Orta','med',
   'Fiyat yerine kalite & teknoloji üzerine konumlan; bireysel koçluk ve dijital içerik avantajını öne çıkar.'),
  ('Akıllı Tahta / Yazılım Teknik Kurulum Sorunları','Düşük','Orta','low',
   'Kurulum öncesi yazılım firmasıyla detaylı teknik şartname hazırla; garanti kapsamını sözleşmeye ekle.'),
  ('Yangın & Sigorta Denetiminde Uygunsuzluk','Düşük','Yüksek','med',
   'Bağımsız yangın güvenlik danışmanı çalıştır; tahliye planları ve yangın donanımlarını standartlara uygun yaptır.'),
  ('Anahtar Personelin Projeden Ayrılması','Düşük','Orta','low',
   'Kritik rol çalışanları için standby aday havuzu oluştur; yetki devri prosedürlerini belgele.')
ON CONFLICT DO NOTHING;

-- SEED: Finansal parametreler
INSERT INTO settings (key, value) VALUES
  ('bac','1200000'),
  ('status_date','2026-08-01'),
  ('tuition_per_student','60000'),
  ('target_students','120'),
  ('capacity','200'),
  ('monthly_opex','180000'),
  ('operating_months','12')
ON CONFLICT (key) DO NOTHING;

-- SEED: MEB Uyumluluk Kontrol Listesi
INSERT INTO compliance (title, category, authority, required, status, note) VALUES
  ('Kurum Açma Başvuru Dilekçesi & Form','Başvuru','MEB / İl Milli Eğitim',TRUE,'Hazırlanıyor','Özel Öğretim Kurumları Yönetmeliği Ek-1 formu.'),
  ('Yapı Kullanma İzin Belgesi (İskan)','Bina','Belediye',TRUE,'Tamam','Binanın iskanlı ve eğitim amaçlı kullanıma uygun olması şart.'),
  ('Yangın Güvenliği / İtfaiye Uygunluk Raporu','Güvenlik','İtfaiye Daire Bşk.',TRUE,'Hazırlanıyor','Tahliye planı, yangın dolabı ve algılama sistemi gerekli.'),
  ('Deprem / Yapı Sağlamlık (Statik) Raporu','Bina','Lisanslı İnş. Müh.',TRUE,'Tamam','Yetkili mühendis onaylı zemin ve taşıyıcı sistem raporu.'),
  ('Kira Sözleşmesi veya Tapu','Bina','Noter / Tapu Müd.',TRUE,'Tamam','En az 1 yıllık kira sözleşmesi.'),
  ('Belediye Onaylı Yerleşim Planı (1/100)','Bina','Belediye',TRUE,'Hazırlanıyor','Sınıf m², kapasite ve kullanım alanlarını gösterir.'),
  ('Kurucu / Kurucu Temsilcisi Adli Sicil Kaydı','Kurucu','Adliye / e-Devlet',TRUE,'Tamam','Yüz kızartıcı suç kaydı bulunmamalı.'),
  ('Müdür Görevlendirme & Çalışma İzni','Personel','MEB',TRUE,'Eksik','Atanacak müdürün diploma ve formasyon belgeleri.'),
  ('Öğretmen Diploma & Çalışma İzin Onayları','Personel','MEB',TRUE,'Eksik','Branş öğretmenlerinin alan ve formasyon uygunluğu.'),
  ('Kurum Yönetmeliği (Onaylı)','Başvuru','MEB',TRUE,'Hazırlanıyor','Kurum tipine uygun çerçeve yönetmelik.'),
  ('Vergi Levhası & Mükellefiyet','Mali','Vergi Dairesi',TRUE,'Tamam','Faaliyet kodu özel öğretim hizmetlerini kapsamalı.'),
  ('SGK İşyeri Tescili','Mali','SGK',TRUE,'Tamam','Personel girişleri öncesi işyeri dosyası açılmalı.'),
  ('Umumi Hijyen / Sağlık Uygunluk Belgesi','Güvenlik','İl Sağlık Müd.',TRUE,'Eksik','İçme suyu, tuvalet ve havalandırma standartları.'),
  ('Engelli Erişim Düzenlemesi','Bina','Belediye',TRUE,'Hazırlanıyor','Rampa, asansör veya zemin kat erişimi.'),
  ('İşyeri Açma ve Çalışma Ruhsatı','Başvuru','Belediye',TRUE,'Tamam','Tüm uygunluk raporları sonrası verilir.')
ON CONFLICT DO NOTHING;

-- ============================================================
-- v3.0 EKLENTİLERİ: Öğrenci kayıt + taksit + aktivite günlüğü
-- ============================================================

-- Öğrenci profilleri
CREATE TABLE IF NOT EXISTS students (
  id           SERIAL PRIMARY KEY,
  full_name    TEXT NOT NULL,
  parent_name  TEXT NOT NULL DEFAULT '',
  phone        TEXT NOT NULL DEFAULT '',
  email        TEXT NOT NULL DEFAULT '',
  grade        TEXT NOT NULL DEFAULT '',
  class_name   TEXT NOT NULL DEFAULT '',
  enrolled_at  DATE NOT NULL DEFAULT CURRENT_DATE,
  annual_fee   NUMERIC NOT NULL DEFAULT 0,
  discount_pct NUMERIC NOT NULL DEFAULT 0 CHECK (discount_pct BETWEEN 0 AND 100),
  status       TEXT NOT NULL DEFAULT 'Aktif'
                 CHECK (status IN ('Aktif','Pasif','Mezun','Ayrıldı')),
  note         TEXT NOT NULL DEFAULT ''
);

-- Taksit tablosu (her öğrencinin aylık taksitleri)
CREATE TABLE IF NOT EXISTS installments (
  id         SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  due_date   DATE NOT NULL,
  amount     NUMERIC NOT NULL DEFAULT 0,
  paid       BOOLEAN NOT NULL DEFAULT FALSE,
  paid_date  DATE,
  paid_amount NUMERIC,
  method     TEXT NOT NULL DEFAULT '',
  note       TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_inst_student ON installments (student_id);
CREATE INDEX IF NOT EXISTS idx_inst_due ON installments (due_date);
CREATE INDEX IF NOT EXISTS idx_inst_paid ON installments (paid);

-- Audit log
CREATE TABLE IF NOT EXISTS activity_log (
  id          BIGSERIAL PRIMARY KEY,
  ts          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor       TEXT NOT NULL DEFAULT 'sistem',
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   TEXT,
  details     JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_act_ts ON activity_log (ts DESC);
CREATE INDEX IF NOT EXISTS idx_act_entity ON activity_log (entity_type, entity_id);

-- ── ÖĞRENCİ TOHUMU ──
INSERT INTO students (id, full_name, parent_name, phone, email, grade, class_name, enrolled_at, annual_fee, discount_pct, status, note) VALUES
  (1,'Ahmet Yılmaz',     'Hasan Yılmaz',      '0532 111 2233', 'a.yilmaz@example.com', '12. Sınıf', 'TYT-1', '2026-08-15', 36000, 10, 'Aktif', 'Erken kayıt indirimi'),
  (2,'Zeynep Demir',     'Ayşe Demir',        '0533 222 3344', 'z.demir@example.com',   '11. Sınıf', 'AYT-Sayısal-1', '2026-08-20', 36000, 0,  'Aktif', ''),
  (3,'Mehmet Kara',      'Murat Kara',        '0535 333 4455', '',                       '12. Sınıf', 'TYT-1', '2026-08-22', 36000, 5,  'Aktif', 'Kardeş indirimi'),
  (4,'Elif Şahin',       'Selma Şahin',       '0536 444 5566', 'e.sahin@example.com',   '11. Sınıf', 'AYT-Eşit Ağırlık', '2026-08-25', 36000, 0,  'Aktif', ''),
  (5,'Burak Çelik',      'Mehmet Çelik',      '0541 555 6677', '',                       '12. Sınıf', 'TYT-2', '2026-08-28', 36000, 15, 'Aktif', 'Burs hak kazandı'),
  (6,'Selin Öztürk',     'Filiz Öztürk',      '0542 666 7788', 's.ozturk@example.com',  '11. Sınıf', 'AYT-Sözel', '2026-08-30', 36000, 0,  'Aktif', ''),
  (7,'Can Doğan',        'Hüseyin Doğan',     '0543 777 8899', '',                       '12. Sınıf', 'TYT-1', '2026-09-02', 36000, 0,  'Aktif', ''),
  (8,'Aslı Polat',       'Aysel Polat',       '0544 888 9900', 'a.polat@example.com',   '11. Sınıf', 'AYT-Sayısal-1', '2026-09-05', 36000, 0,  'Aktif', '')
ON CONFLICT (id) DO NOTHING;

SELECT setval('students_id_seq', (SELECT MAX(id) FROM students));

-- ── TAKSİT TOHUMU (8 öğrenci × 9 aylık taksit = 72 kayıt, Eylül-Mayıs) ──
DO $$
DECLARE
  s_row RECORD;
  m INTEGER;
  due DATE;
  amt NUMERIC;
  monthly NUMERIC;
BEGIN
  FOR s_row IN SELECT id, annual_fee, discount_pct, enrolled_at FROM students LOOP
    amt := s_row.annual_fee * (1 - s_row.discount_pct/100.0);
    monthly := ROUND(amt / 9.0);
    FOR m IN 0..8 LOOP
      due := DATE '2026-09-15' + (m * INTERVAL '1 month');
      IF NOT EXISTS (SELECT 1 FROM installments WHERE student_id = s_row.id AND due_date = due) THEN
        INSERT INTO installments (student_id, due_date, amount, paid, paid_date, paid_amount, method, note) VALUES
          (s_row.id, due, monthly,
           m < 2,  -- ilk 2 ay ödenmiş varsay
           CASE WHEN m < 2 THEN due ELSE NULL END,
           CASE WHEN m < 2 THEN monthly ELSE NULL END,
           CASE WHEN m < 2 THEN 'Havale' ELSE '' END,
           '');
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- ── Ek ayarlar ──
INSERT INTO settings (key, value) VALUES
  ('admin_password_hint', 'Boş bırakılırsa panel açık modda'),
  ('default_annual_fee',  '36000'),
  ('installment_count',   '9')
ON CONFLICT (key) DO NOTHING;
