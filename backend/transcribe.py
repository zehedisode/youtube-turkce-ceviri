"""
Whisper ile ses → metin dönüştürme modülü.
faster-whisper (CTranslate2) kullanarak ~4x daha hızlı çalışır.
"""

import os
import sys
import tempfile

# ffmpeg yolunu PATH'e ekle (ses işlemesi için gerekli)
try:
    import imageio_ffmpeg
    import shutil
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ffmpeg_dir = os.path.join(os.path.dirname(ffmpeg_exe), "_ffmpeg_alias")
    os.makedirs(ffmpeg_dir, exist_ok=True)
    ffmpeg_alias = os.path.join(ffmpeg_dir, "ffmpeg.exe")
    if not os.path.exists(ffmpeg_alias):
        shutil.copy2(ffmpeg_exe, ffmpeg_alias)
        print(f"✅ ffmpeg.exe oluşturuldu: {ffmpeg_alias}")
    if ffmpeg_dir not in os.environ.get("PATH", ""):
        os.environ["PATH"] = ffmpeg_dir + os.pathsep + os.environ.get("PATH", "")
        print(f"✅ ffmpeg PATH'e eklendi: {ffmpeg_dir}")
except ImportError:
    print("⚠️ imageio_ffmpeg bulunamadı, ffmpeg sistem PATH'inde olmalı")

from faster_whisper import WhisperModel

# faster-whisper: CTranslate2 tabanlı, CPU'da ~4x daha hızlı
print("🔄 Whisper modeli yükleniyor (small, faster-whisper)...")
model = WhisperModel("small", device="cpu", compute_type="int8")
print("✅ Whisper modeli hazır! (int8 quantized — hızlı mod)")


def transcribe_audio(audio_bytes: bytes) -> str:
    """
    WAV formatındaki ses verisini metne çevirir.
    faster-whisper ile ~4x daha hızlı çalışır.
    """
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp_file:
        tmp_file.write(audio_bytes)
        tmp_path = tmp_file.name

    try:
        segments, info = model.transcribe(
            tmp_path,
            language="en",
            beam_size=1,          # Hız için beam_size=1
            best_of=1,            # Hız için tek deneme
            vad_filter=True,      # Sessiz kısımları atla
            vad_parameters=dict(
                min_silence_duration_ms=500,
            ),
        )

        # Segmentleri birleştir
        text_parts = []
        for segment in segments:
            text_parts.append(segment.text.strip())

        text = " ".join(text_parts).strip()
        print(f"📝 Tanınan metin: {text}")
        return text

    finally:
        if os.path.exists(tmp_path):
            os.unlink(tmp_path)
