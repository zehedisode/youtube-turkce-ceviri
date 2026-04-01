"""
YouTube Anlık Türkçe Çeviri — FastAPI Backend Sunucusu (Hızlı Versiyon)

Optimizasyonlar:
  - faster-whisper (CTranslate2, int8 quantized) — ~4x daha hızlı
  - Edge TTS hız ayarı (+40% varsayılan)
  - VAD filtresi ile sessiz kısımlar atlanıyor
"""

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import time

from transcribe import transcribe_audio
from translate import translate_text
from speak import text_to_speech
from text_postprocess import improve_turkish_text

app = FastAPI(
    title="YouTube TR Çeviri API",
    description="YouTube videolarını anlık olarak Türkçeye çevirir (Hızlı Mod)",
    version="2.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "message": "🎬 YouTube TR Çeviri API (Hızlı Mod)",
        "version": "2.0.0",
        "endpoints": {
            "/health": "Sağlık kontrolü",
            "/process": "Ses dosyası işleme (POST)"
        }
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy", "message": "Sunucu çalışıyor ✅", "mode": "fast"}


@app.post("/process")
async def process_audio(
    file: UploadFile = File(...),
    rate: str = Form("+40%"),
    smart_punctuation: bool = Form(True),
):
    """
    Ses → Metin → Çeviri → Ses pipeline.
    rate: TTS konuşma hızı ("+0%" normal, "+40%" hızlı, "+80%" çok hızlı)
    smart_punctuation: Türkçe metinde okunabilirlik için noktalama iyileştirme
    """
    start_time = time.time()

    try:
        audio_bytes = await file.read()

        if len(audio_bytes) == 0:
            raise HTTPException(status_code=400, detail="Boş ses dosyası")

        print(f"\n{'='*50}")
        print(f"📥 Ses alındı: {len(audio_bytes)} bytes")

        # 1. Ses → Metin (faster-whisper)
        t1 = time.time()
        english_text = transcribe_audio(audio_bytes)
        t2 = time.time()
        print(f"⏱️ Whisper: {t2-t1:.1f}s")

        if not english_text.strip():
            return JSONResponse(content={
                "audio": "",
                "text": "",
                "english": "",
                "duration": round(time.time() - start_time, 2),
                "message": "Konuşma algılanamadı"
            })

        # 2. İngilizce → Türkçe
        t3 = time.time()
        turkish_text_raw = translate_text(english_text, target="tr")
        turkish_text = improve_turkish_text(
            turkish_text_raw,
            smart_punctuation=smart_punctuation,
        )
        t4 = time.time()
        print(f"⏱️ Çeviri+Son İşlem: {t4-t3:.1f}s")

        # 3. Türkçe metin → Ses (hızlı)
        t5 = time.time()
        audio_base64 = await text_to_speech(turkish_text, rate=rate)
        t6 = time.time()
        print(f"⏱️ TTS: {t6-t5:.1f}s")

        duration = round(time.time() - start_time, 2)
        print(f"✅ Toplam: {duration}s")
        print(f"{'='*50}\n")

        return JSONResponse(content={
            "audio": audio_base64,
            "text": turkish_text,
            "english": english_text,
            "duration": duration,
            "meta": {
                "smart_punctuation": smart_punctuation,
                "raw_translation": turkish_text_raw,
            },
        })

    except Exception as e:
        print(f"❌ Hata: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
