"""
Edge TTS ile metin → ses dönüştürme modülü.
Hız ayarı destekli — async uyumlu (FastAPI içinde çalışır).
"""

import edge_tts
import base64


# Türkçe ses seçenekleri
VOICE_MALE = "tr-TR-AhmetNeural"
VOICE_FEMALE = "tr-TR-EmelNeural"
DEFAULT_VOICE = VOICE_MALE
DEFAULT_RATE = "+40%"


async def generate_speech_async(text: str, voice: str = DEFAULT_VOICE, rate: str = DEFAULT_RATE) -> bytes:
    """Edge TTS ile metni sese çevirir (async — doğrudan FastAPI içinden çağrılabilir)."""
    communicate = edge_tts.Communicate(text, voice=voice, rate=rate)
    audio_data = b""

    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_data += chunk["data"]

    return audio_data


async def text_to_speech(text: str, voice: str = DEFAULT_VOICE, rate: str = DEFAULT_RATE) -> str:
    """
    Metni sese çevirip base64 formatında döndürür.
    Bu fonksiyon async'tir — FastAPI endpoint'inden doğrudan await ile çağrılır.
    """
    if not text or not text.strip():
        return ""

    audio_bytes = await generate_speech_async(text, voice, rate)
    audio_base64 = base64.b64encode(audio_bytes).decode("utf-8")
    print(f"🔊 Ses oluşturuldu: {len(audio_bytes)} bytes (hız: {rate})")

    return audio_base64
