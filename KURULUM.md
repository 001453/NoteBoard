# 📝 NoteBoard — Kurulum Rehberi
## Supabase (ücretsiz DB) + Netlify (ücretsiz hosting + paylaşılabilir link)

---

## 🗺️ Genel Yapı

```
Sen → Supabase (ücretsiz PostgreSQL + Realtime)
        ↕ otomatik senkronizasyon
Netlify (ücretsiz hosting) → https://senin-noteboard.netlify.app
        ↕ linki paylaş
Ekip arkadaşların aynı anda düzenler
```

---

## ADIM 1 — Supabase Kurulumu (5 dakika)

### 1.1 Hesap Oluştur
1. https://supabase.com adresine git
2. **"Start your project"** → GitHub ile giriş yap (ücretsiz)

### 1.2 Proje Oluştur
1. **"New Project"** tıkla
2. Ad: `noteboard` | Region: Europe (Frankfurt) | Password: bir şey yaz
3. **"Create new project"** — ~1 dakika bekle

### 1.3 Tabloyu Kur
1. Sol menüden **SQL Editor** aç
2. `supabase_schema.sql` dosyasının tüm içeriğini kopyalayıp yapıştır
3. **"Run"** butonuna bas → "Success" görmeli

### 1.4 Bilgilerini Al
1. Sol menüden **Settings → API** aç
2. Şunları bir yere kopyala:
   - **Project URL** → `https://xxxxx.supabase.co`
   - **anon / public key** → `eyJhbG...` uzun bir string

---

## ADIM 2 — Projeyi GitHub'a Yükle (3 dakika)

```bash
# Bu klasörü (noteboard/) GitHub'a push et
cd noteboard
git init
git add .
git commit -m "NoteBoard initial"
# GitHub'da yeni repo oluşturup linki bağla:
git remote add origin https://github.com/KULLANICI/noteboard.git
git push -u origin main
```

---

## ADIM 3 — Netlify ile Deploy Et (5 dakika)

### 3.1 Netlify Hesabı
1. https://netlify.com → **"Sign up"** (GitHub ile — ücretsiz)

### 3.2 Siteyi Bağla
1. **"Add new site" → "Import an existing project"**
2. GitHub seç → `noteboard` reposunu seç
3. Build ayarları:
   - **Build command:** `npm run build`
   - **Publish directory:** `build`
4. **"Deploy site"** bas

### 3.3 Environment Variables Ekle (ÖNEMLİ)
Deploy bitmeden önce:
1. **Site settings → Environment variables → Add variable**
2. Ekle:

| Key | Value |
|-----|-------|
| `REACT_APP_SUPABASE_URL` | `https://xxxxx.supabase.co` |
| `REACT_APP_SUPABASE_ANON_KEY` | `eyJhbG...` |

3. **"Trigger deploy"** → yeniden build et

### 3.4 URL'ni Al
Deploy biter bitmez Netlify sana şöyle bir URL verir:
```
https://amazing-heisenberg-3f2a1b.netlify.app
```

İstersen **Site settings → Change site name** ile özelleştirebilirsin:
```
https://ekibim-noteboard.netlify.app
```

---

## ✅ Hazır!

Artık bu linki ekip arkadaşlarınla paylaş. Herkes:
- Aynı anda düzenleyebilir
- Gerçek zamanlı güncellemeleri görür
- Kendi notlarını düzenleyip silebilir

---

## 💡 Ücretsiz Limitler

| Servis | Ücretsiz Limit |
|--------|---------------|
| **Supabase** | 500 MB DB · 50K auth · Realtime dahil |
| **Netlify** | 100 GB bant genişliği/ay · Sınırsız site |

**Küçük bir ekip için yıllarca ücretsiz kalır.**

---

## 🔧 Sorun Giderme

**"Supabase bağlantı hatası" görüyorum:**
→ Netlify'da env variables doğru girildi mi kontrol et
→ Supabase projen "paused" olmasın (ücretsiz plan 7 günde bir uyku)
→ SQL Editor'da schema çalıştırıldı mı?

**Notlar görünmüyor:**
→ Supabase → Table Editor → notes tablosuna bak, satır var mı?
→ RLS policy'leri doğru mu? (schema.sql'deki policy satırları)

**Realtime çalışmıyor:**
→ Supabase → Database → Replication → notes tablosu enabled mi?
