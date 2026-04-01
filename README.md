# 🎬 YouTube TR Çeviri (Sunucusuz Sürüm)

YouTube’daki mevcut altyazıları anlık olarak Türkçeye çeviren Chrome eklentisi.

Bu sürümde **backend yok**, **native host yok**, **Python yok**. Sadece eklentiyi yükleyip kullanabilirsiniz.

---

## ✨ Özellikler

- ⚡ **Sunucusuz çalışma** — Kurulum için ekstra servis gerekmez
- 📝 **Anlık altyazı çevirisi** — YouTube altyazı metni Türkçeye çevrilir
- 👀 **Orijinal metni gösterme** — İngilizce satırı altta soluk biçimde gösterme seçeneği
- ✍️ **Akıllı noktalama** — Çeviri metnini daha okunaklı hale getirme
- 🎨 **Modern popup arayüzü**

---

## 🚀 Kurulum

1. Chrome’da `chrome://extensions/` açın
2. Sağ üstten **Geliştirici modu**nu açın
3. **Paketlenmemiş öğe yükle** butonuna tıklayın
4. Repodaki `extension/` klasörünü seçin

Kurulum tamamlandıktan sonra eklentiyi sabitleyip YouTube sayfasında kullanabilirsiniz.

---

## 🎮 Kullanım

1. YouTube’da altyazı destekli bir video açın
2. Video player’dan **CC (altyazı)** seçeneğini aktif edin
3. Eklenti popup’ını açıp **Çeviriyi Başlat** butonuna basın
4. Türkçe çeviri overlay üzerinde görünür
5. Durdurmak için popup’tan **Çeviriyi Durdur** butonuna basın

> Not: Bu sürüm **ses dublajı yapmaz**. Sadece mevcut altyazı metnini çevirir.

---

## ⚙️ Ayarlar

Popup içinden:

- **Akıllı Noktalama**: Metin çıktısını daha doğal hale getirir
- **Orijinal Altyazıyı Göster**: İngilizce satırı altta gösterir

Ayarlar `chrome.storage.local` içinde saklanır.

---

## 📁 Proje Yapısı

```text
├── extension/
│   ├── manifest.json
│   ├── background.js      # Popup/content mesajlaşması + çeviri isteği
│   ├── content.js         # YouTube altyazısını okur, TR overlay gösterir
│   ├── content.css        # Sayfa üstü overlay stilleri
│   ├── popup.html
│   ├── popup.css
│   ├── popup.js
│   └── icons/
├── backend/               # Eski sürümden kalabilir, bu modda zorunlu değil
├── native_host/           # Eski sürümden kalabilir, bu modda zorunlu değil
└── README.md
```

---

## 🔧 Sorun Giderme

- **Çeviri görünmüyor**
  - YouTube altyazısının açık olduğundan emin olun (CC)
  - Sayfayı yenileyip tekrar deneyin

- **Bazı videolarda çalışmıyor**
  - O videoda altyazı yoksa çevrilecek metin de olmaz

- **Çeviri gecikmeli geliyor**
  - YouTube altyazı güncelleme hızına bağlı olarak kısa gecikme normaldir

---

## 📄 Lisans

MIT License
