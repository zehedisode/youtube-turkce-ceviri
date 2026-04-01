"""
Türkçe metin için okunabilirlik odaklı son işlem adımları.
- Boşluk/karakter normalizasyonu
- Heuristik noktalama iyileştirmesi
- TTS için cümle sonu güvenceleme
"""

from __future__ import annotations

import re

_SENTENCE_HINTS = {
    "ama",
    "fakat",
    "ancak",
    "çünkü",
    "çunkü",
    "ve",
    "veya",
    "ya da",
    "sonra",
    "ardından",
    "bu yüzden",
    "dolayısıyla",
    "yani",
    "aslında",
    "özellikle",
    "böylece",
}

_ENDINGS = (".", "!", "?", "…")


def _normalize_whitespace(text: str) -> str:
    text = text.replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"\s+([,.;:!?])", r"\1", text)
    return text.strip()


def _capitalize_sentences(text: str) -> str:
    if not text:
        return text

    def repl(match: re.Match[str]) -> str:
        prefix = match.group(1)
        char = match.group(2)
        return f"{prefix}{char.upper()}"

    text = text[0].upper() + text[1:] if text else text
    text = re.sub(r"([.!?]\s+)([a-zçğıöşü])", repl, text)
    return text


def _apply_clause_commas(text: str) -> str:
    for hint in sorted(_SENTENCE_HINTS, key=len, reverse=True):
        pattern = rf"(?<![,])\s+({re.escape(hint)})\s+"
        text = re.sub(pattern, r", \1 ", text, flags=re.IGNORECASE)

    # Virgül fazlalıklarını temizle
    text = re.sub(r",\s*,+", ", ", text)
    text = re.sub(r"\s+,", ",", text)
    return text


def _insert_soft_sentence_breaks(text: str, max_words: int = 14) -> str:
    if not text or any(p in text for p in _ENDINGS):
        return text

    words = text.split()
    if len(words) <= max_words:
        return text

    chunks = []
    current = []
    for word in words:
        current.append(word)
        if len(current) >= max_words and word.lower().strip(",") in _SENTENCE_HINTS:
            chunks.append(" ".join(current).strip())
            current = []

    if current:
        chunks.append(" ".join(current).strip())

    if len(chunks) <= 1:
        mid = len(words) // 2
        chunks = [" ".join(words[:mid]).strip(), " ".join(words[mid:]).strip()]

    return ". ".join(part.rstrip(".,;: ") for part in chunks if part)


def improve_turkish_text(text: str, smart_punctuation: bool = True) -> str:
    """
    Çeviriden çıkan metni daha anlaşılır ve TTS dostu hale getirir.
    """
    text = _normalize_whitespace(text)
    if not text:
        return ""

    if smart_punctuation:
        text = _apply_clause_commas(text)
        text = _insert_soft_sentence_breaks(text)

    text = _capitalize_sentences(text)

    if text and not text.endswith(_ENDINGS):
        text += "."

    return text
