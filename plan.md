# 🎬 YouTube Anlık Türkçe Çeviri Eklentisi — Proje Yol Haritası

> **Hedef:** YouTube'da İngilizce videoları izlerken seslendirmeyi anlık olarak Türkçe dinleyebilmek.  
> **Kullanıcı profili:** Teknik bilgisi olmayan son kullanıcı  
> **Yaklaşım:** Açık kaynak araçlar + tarayıcı eklentisi

---

## 🧠 Proje Mantığı (Nasıl Çalışır?)

```
YouTube Sesi
    ↓
[1] Ses Yakalama (tarayıcı eklentisi)
    ↓
[2] Konuşma → Metin (Speech-to-Text / Whisper)
    ↓
[3] İngilizce Metin → Türkçe Metin (Çeviri / LibreTranslate veya DeepL)
    ↓
[4] Türkçe Metin → Ses (Text-to-Speech / Edge TTS veya Coqui)
    ↓
[5] Türkçe Ses Kullanıcıya Çalar
```

---

## 📦 Kullanılacak Açık Kaynak Araçlar

| Bileşen | Araç | Açıklama |
|---|---|---|
| Konuşma Tanıma | [OpenAI Whisper](https://github.com/openai/whisper) | Ücretsiz, çok güçlü |
| Çeviri | [LibreTranslate](https://github.com/LibreTranslate/LibreTranslate) | Tamamen açık kaynak |
| Sesli Okuma | [Edge TTS](https://github.com/rany2/edge-tts) | Microsoft Edge'in ücretsiz TTS motoru |
| Tarayıcı Eklentisi | Chrome Extension (Manifest V3) | Sesi yakalayıp arka uca gönderir |
| Arka Uç Sunucu | Python + FastAPI | Tüm işlemleri yürütür |

---

## 🗺️ Yol Haritası (4 Aşama)

### ✅ Aşama 1 — Ortam Kurulumu (1-2 gün)

**Yapılacaklar:**
- Python 3.10+ kurulumu
- Whisper modelinin indirilmesi (`small` veya `medium` model yeterli)
- LibreTranslate'in lokal kurulumu
- Edge TTS kurulumu
- FastAPI ile basit bir HTTP sunucusu açılması

**Klasör Yapısı:**
```
youtube-tr-ceviri/
├── backend/
│   ├── main.py           ← FastAPI sunucusu
│   ├── transcribe.py     ← Whisper ile metne çevir
│   ├── translate.py      ← LibreTranslate ile çevir
│   ├── speak.py          ← Edge TTS ile seslendir
│   └── requirements.txt
├── extension/
│   ├── manifest.json
│   ├── content.js        ← YouTube sayfasına gömülür
│   ├── background.js     ← Ses yakalama koordinasyonu
│   └── popup.html        ← Açma/kapatma butonu
└── README.md
```

---

### ✅ Aşama 2 — Arka Uç Geliştirme (3-5 gün)

**`main.py` (FastAPI sunucu):**
```python
from fastapi import FastAPI, UploadFile
from transcribe import transcribe_audio
from translate import translate_text
from speak import text_to_speech

app = FastAPI()

@app.post("/process")
async def process_audio(file: UploadFile):
    audio_bytes = await file.read()
    
    # 1. Sesi metne çevir (Whisper)
    english_text = transcribe_audio(audio_bytes)
    
    # 2. İngilizceyi Türkçeye çevir
    turkish_text = translate_text(english_text, target="tr")
    
    # 3. Türkçeyi seslendir
    audio_output = text_to_speech(turkish_text)
    
    return {"audio": audio_output, "text": turkish_text}
```

**`transcribe.py` (Whisper):**
```python
import whisper

model = whisper.load_model("small")  # small/medium/large

def transcribe_audio(audio_bytes: bytes) -> str:
    result = model.transcribe(audio_bytes, language="en")
    return result["text"]
```

**`translate.py` (LibreTranslate):**
```python
import requests

LIBRETRANSLATE_URL = "http://localhost:5000/translate"

def translate_text(text: str, target: str = "tr") -> str:
    response = requests.post(LIBRETRANSLATE_URL, json={
        "q": text,
        "source": "en",
        "target": target,
        "format": "text"
    })
    return response.json()["translatedText"]
```

**`speak.py` (Edge TTS):**
```python
import edge_tts
import asyncio

async def _generate_speech(text: str) -> bytes:
    communicate = edge_tts.Communicate(text, voice="tr-TR-AhmetNeural")
    audio_data = b""
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_data += chunk["data"]
    return audio_data

def text_to_speech(text: str) -> bytes:
    return asyncio.run(_generate_speech(text))
```

---

### ✅ Aşama 3 — Chrome Eklentisi (3-4 gün)

**`manifest.json`:**
```json
{
  "manifest_version": 3,
  "name": "YouTube TR Çeviri",
  "version": "1.0",
  "description": "YouTube videolarını anlık Türkçe çevirir",
  "permissions": ["tabCapture", "activeTab", "storage"],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [{
    "matches": ["*://*.youtube.com/*"],
    "js": ["content.js"]
  }],
  "action": {
    "default_popup": "popup.html"
  }
}
```

**`content.js` (YouTube sayfasında çalışır):**
```javascript
// YouTube videosunun sesini yakala
const videoElement = document.querySelector('video');
const audioContext = new AudioContext();
const source = audioContext.createMediaElementSource(videoElement);
const processor = audioContext.createScriptProcessor(4096, 1, 1);

source.connect(processor);
processor.connect(audioContext.destination);

// Her 3 saniyede bir ses verisini arka uca gönder
let audioBuffer = [];

processor.onaudioprocess = (event) => {
  const inputData = event.inputBuffer.getChannelData(0);
  audioBuffer.push(...inputData);
  
  // 3 saniyelik buffer dolunca gönder
  if (audioBuffer.length >= audioContext.sampleRate * 3) {
    sendAudioToBackend(audioBuffer);
    audioBuffer = [];
  }
};

async function sendAudioToBackend(buffer) {
  const wavBlob = encodeWAV(buffer, audioContext.sampleRate);
  
  const formData = new FormData();
  formData.append("file", wavBlob, "audio.wav");
  
  const response = await fetch("http://localhost:8000/process", {
    method: "POST",
    body: formData
  });
  
  const result = await response.json();
  playTurkishAudio(result.audio);
  showSubtitle(result.text); // Altyazı göster
}
```

**`popup.html` (Eklenti açma/kapama arayüzü):**
```html
<!DOCTYPE html>
<html>
<head>
  <style>
    body { width: 250px; padding: 16px; font-family: Arial; }
    button { width: 100%; padding: 10px; font-size: 16px; cursor: pointer; }
    .on  { background: #4CAF50; color: white; border: none; border-radius: 8px; }
    .off { background: #f44336; color: white; border: none; border-radius: 8px; }
  </style>
</head>
<body>
  <h3>🎬 YouTube TR Çeviri</h3>
  <p id="status">Durum: Kapalı</p>
  <button id="toggleBtn" class="on" onclick="toggle()">Çeviriyi Başlat ▶</button>
  
  <script src="popup.js"></script>
</body>
</html>
```

---

### ✅ Aşama 4 — Test & İyileştirme (2-3 gün)

**Test Edilecekler:**
- [ ] Gecikme süresi (hedef: < 3 saniye)
- [ ] Türkçe ses kalitesi
- [ ] Altyazı senkronizasyonu
- [ ] Farklı aksanlarda doğruluk
- [ ] Bellek ve CPU kullanımı

**Performans İpuçları:**
- Whisper `small` modeli hız için önerilir (daha az doğru ama çok daha hızlı)
- Ses bufferı 2-3 saniye tutmak optimum gecikme sağlar
- LibreTranslate yerine `deep-translator` kütüphanesi (Google Translate) daha hızlı ama internet bağımlı

---

## 🛠️ Kurulum Adımları (Kullanıcı Rehberi)

### Adım 1: Python Kur
```
https://www.python.org/downloads/ → "Download Python 3.11" butonuna tıkla
Kurulum sırasında "Add Python to PATH" seçeneğini işaretle
```

### Adım 2: Gerekli Paketleri Kur
```bash
pip install fastapi uvicorn openai-whisper edge-tts requests python-multipart
```

### Adım 3: LibreTranslate Kur (Lokal)
```bash
pip install libretranslate
libretranslate --load-only en,tr
```

### Adım 4: Sunucuyu Başlat
```bash
cd backend/
uvicorn main:app --reload --port 8000
```

### Adım 5: Chrome Eklentisini Yükle
```
Chrome → Ayarlar → Uzantılar → Geliştirici modu → Paketlenmemiş öğe yükle
→ "extension/" klasörünü seç
```

### Adım 6: YouTube'da Kullan
```
YouTube'a git → Video aç → Eklenti ikonuna tıkla → "Çeviriyi Başlat" ↓
```

---

## ⚡ Alternatif Mimari (Daha Basit Versiyon)

Eğer lokal kurulum çok karmaşık gelirse:

| Bileşen | Alternatif | Avantaj |
|---|---|---|
| Whisper (lokal) | OpenAI Whisper API | Kurulum yok, ücretli |
| LibreTranslate | Google Translate API | Ücretsiz (sınırlı) |
| Edge TTS | Browser Web Speech API | Kurulum yok |

Bu versiyon tamamen tarayıcıda çalışır, Python sunucusuna gerek kalmaz.

---

## 📊 Tahmini Geliştirme Süresi

| Aşama | Süre | Zorluk |
|---|---|---|
| Ortam kurulumu | 1-2 gün | ⭐⭐ |
| Arka uç (Python) | 3-5 gün | ⭐⭐⭐ |
| Chrome eklentisi | 3-4 gün | ⭐⭐⭐⭐ |
| Test & iyileştirme | 2-3 gün | ⭐⭐ |
| **Toplam** | **~2 hafta** | |

---

## 🔗 Faydalı Kaynaklar

- [OpenAI Whisper GitHub](https://github.com/openai/whisper)
- [LibreTranslate GitHub](https://github.com/LibreTranslate/LibreTranslate)
- [Edge TTS GitHub](https://github.com/rany2/edge-tts)
- [FastAPI Docs](https://fastapi.tiangolo.com)
- [Chrome Extension Geliştirici Rehberi](https://developer.chrome.com/docs/extensions/)

---

> 💡 **Not:** Bu proje tamamen açık kaynak ve ücretsiz araçlarla hayata geçirilebilir.  
> Lokal çalıştığı için gizlilik riski yoktur, internet bağlantısına gerek duyan tek bileşen çeviri katmanıdır (LibreTranslate lokal kurulumda bu da gerekmez).