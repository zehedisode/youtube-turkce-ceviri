# 🎬 YouTube Anlık Türkçe Çeviri Eklentisi

> YouTube'da İngilizce videoları izlerken anlık Türkçe dublaj ile dinleyin!

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10+-blue.svg)](https://www.python.org/)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green.svg)](https://developer.chrome.com/docs/extensions/)

## 🧠 Nasıl Çalışır?

```
YouTube Sesi → [Whisper] → İngilizce Metin → [Çeviri] → Türkçe Metin → [Edge TTS] → 🔊 Türkçe Ses
```

1. Chrome eklentisi YouTube video sesini yakalar (4 saniyelik bloklar)
2. **faster-whisper** ile İngilizce metin tanıma (~1.5s)
3. **Google Translate** ile Türkçeye çeviri (~0.3s)
4. **Edge TTS** ile Türkçe seslendirme (~1s)
5. Orijinal ses kısılır, Türkçe ses üzerine çalınır (Netflix dublaj gibi)

---

## ✨ Özellikler

- 🎬 **Akıcı Dublaj** — Video hiç durmaz, Türkçe ses üzerine biner
- ⚡ **Hızlı İşleme** — faster-whisper + hızlı çeviri API (~3sn/segment)
- 📝 **Altyazı** — Çevrilen metin video üzerinde gösterilir
- 🔊 **Hız Ayarlı TTS** — %40 hızlı konuşma + 1.25x tarayıcı hızlandırma
- 🌐 **Çevrimdışı Destek** — LibreTranslate ile internet gerektirmeden çalışabilir
- 🎨 **Modern UI** — Karanlık tema, glassmorphism popup tasarımı

---

## 📋 Gereksinimler

- **Python 3.10+**
- **ffmpeg** (Whisper için)
- **Google Chrome**

---

## 🚀 Kurulum

### 1. Repoyu klonlayın
```bash
git clone https://github.com/KULLANICI_ADINIZ/youtube-turkce-ceviri.git
cd youtube-turkce-ceviri
```

### 2. Backend kurulumu
```bash
cd backend/
pip install -r requirements.txt
```

### 3. ffmpeg kurulumu
```bash
# Windows (Chocolatey)
choco install ffmpeg

# Windows (winget)
winget install FFmpeg

# macOS
brew install ffmpeg

# Linux
sudo apt install ffmpeg
```

> 💡 ffmpeg yoksa `imageio-ffmpeg` paketi otomatik olarak kendi ffmpeg'ini kullanır.

### 4. Sunucuyu başlatın
```bash
cd backend/
python main.py
```

Sunucu `http://localhost:8000` adresinde başlayacaktır.

### 5. Chrome eklentisini yükleyin
1. Chrome'da `chrome://extensions/` adresine gidin
2. **Geliştirici modu**'nu açın (sağ üst)
3. **Paketlenmemiş öğe yükle** → `extension/` klasörünü seçin

---

## 🎮 Kullanım

1. ✅ Backend sunucusunun çalıştığından emin olun
2. 🎬 YouTube'da bir İngilizce video açın
3. 🔌 Eklenti ikonuna tıklayın → **"Çeviriyi Başlat"**
4. 🔊 Türkçe dublajı dinleyin!

---

## 📁 Proje Yapısı

```
├── backend/
│   ├── main.py              ← FastAPI sunucu
│   ├── transcribe.py        ← faster-whisper (ses→metin)
│   ├── translate.py         ← Google Translate (EN→TR)
│   ├── speak.py             ← Edge TTS (metin→ses)
│   └── requirements.txt
├── extension/
│   ├── manifest.json        ← Chrome Manifest V3
│   ├── content.js           ← YouTube ses yakalama + dublaj
│   ├── content.css          ← Altyazı overlay stilleri
│   ├── background.js        ← Service Worker
│   ├── popup.html/css/js    ← Eklenti arayüzü
│   └── icons/
├── CONTRIBUTING.md          ← Katkı rehberi
├── LICENSE                  ← MIT lisansı
└── README.md
```

---

## ⚡ Performans

| Adım | Süre | Araç |
|---|---|---|
| Ses tanıma | ~1.5s | faster-whisper (int8, CPU) |
| Çeviri | ~0.3s | Google Translate API |
| Seslendirme | ~1.0s | Edge TTS (+40% hız) |
| **Toplam** | **~3s** | |

---

## 🔧 Sorun Giderme

| Sorun | Çözüm |
|---|---|
| Sunucu çevrimdışı | `python main.py` ile başlatın |
| Whisper yavaş | `tiny` model deneyin (`transcribe.py` dosyasında) |
| ffmpeg bulunamadı | `pip install imageio-ffmpeg` |
| Ses yakalanmıyor | YouTube sayfasını F5 ile yenileyin |

---

## 🤝 Katkıda Bulunun!

Bu proje açık kaynaklıdır ve her türlü katkıya açıktır!

1. 🍴 **Fork**'layın
2. 🌿 Branch oluşturun (`git checkout -b ozellik/yeni-ozellik`)
3. 💻 Değişikliklerinizi yapın
4. 📤 Push'layın (`git push origin ozellik/yeni-ozellik`)
5. 🔀 **Pull Request** açın

Detaylı rehber için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın.

### Geliştirme Fikirleri
- 🌍 Çoklu dil desteği (Almanca, Fransızca, İspanyolca...)
- 🔌 WebSocket ile real-time streaming
- 🎛️ Kullanıcı ayarları (hız, dil, model seçimi)
- 🦊 Firefox eklentisi desteği
- ☁️ Cloud Whisper API desteği

---

## 📄 Lisans

MIT License — Detaylar için [LICENSE](LICENSE) dosyasına bakın.

---

## 🔗 Kullanılan Açık Kaynak Araçlar

- [faster-whisper](https://github.com/SYSTRAN/faster-whisper) — Hızlı konuşma tanıma
- [Edge TTS](https://github.com/rany2/edge-tts) — Microsoft TTS motoru
- [FastAPI](https://fastapi.tiangolo.com) — Python API framework
- [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) — Açık kaynak çeviri

---

> ⭐ Beğendiyseniz bir **star** bırakmayı unutmayın!
