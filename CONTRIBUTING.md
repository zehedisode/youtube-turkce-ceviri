# 🤝 Katkıda Bulunma Rehberi (Contributing Guide)

Bu projeye katkıda bulunmak istediğiniz için teşekkürler! 🎉

## 🚀 Nasıl Katkıda Bulunabilirim?

### 1. Projeyi Fork'layın
GitHub'da sağ üstteki **Fork** butonuna tıklayarak projeyi kendi hesabınıza kopyalayın.

### 2. Klonlayın
```bash
git clone https://github.com/KULLANICI_ADINIZ/youtube-turkce-ceviri.git
cd youtube-turkce-ceviri
```

### 3. Branch Oluşturun
```bash
git checkout -b ozellik/yeni-ozellik-adi
```

### 4. Değişiklikleri Yapın
Kodunuzu yazın, test edin ve commit atın:
```bash
git add .
git commit -m "feat: yeni özellik açıklaması"
```

### 5. Push'layın
```bash
git push origin ozellik/yeni-ozellik-adi
```

### 6. Pull Request Açın
GitHub'da **Pull Request** açın ve değişikliklerinizi açıklayın.

---

## 📋 Geliştirme Alanları

Katkı yapabileceğiniz bazı alanlar:

### 🔴 Yüksek Öncelikli
- [ ] Whisper API desteği (lokal GPU olmayanlalar için cloud alternatif)
- [ ] WebSocket ile gerçek zamanlı streaming (fetch yerine)
- [ ] Daha fazla dil desteği (Almanca, Fransızca, İspanyolca vb.)

### 🟡 Orta Öncelikli
- [ ] Popup'ta hız ayarı (kullanıcı TTS hızını seçebilsin)
- [ ] Popup'ta dil seçimi (kaynak ve hedef dil)
- [ ] Altyazı konumu ve boyutu ayarı
- [ ] GPU (CUDA) desteği ile Whisper hızlandırma
- [ ] Whisper `tiny` / `base` / `small` / `medium` model seçimi

### 🟢 Düşük Öncelikli
- [ ] Firefox eklentisi desteği
- [ ] Ses dosyası kaydı (çeviriyi kaydet)
- [ ] İstatistikler (kaç kelime çevrildi, toplam süre vb.)
- [ ] Karanlık/aydınlık tema seçimi

---

## 🛠️ Geliştirme Ortamı Kurulumu

```bash
# Backend
cd backend/
pip install -r requirements.txt
python main.py

# Chrome Eklentisi
# chrome://extensions → Geliştirici modu → Paketlenmemiş öğe yükle → extension/
```

## 📐 Kod Standartları

- Python: PEP 8 kurallarına uyun
- JavaScript: ES6+ modern syntax kullanın
- Commit mesajları: `feat:`, `fix:`, `docs:`, `refactor:` prefix'leri kullanın
- Türkçe veya İngilizce commit mesajı yazabilirsiniz

## 🐛 Bug Raporlama

Issue açarken şunları belirtin:
1. Ne bekliyordunuz?
2. Ne oldu?
3. Adımlar (nasıl tekrarlanır)
4. Sistem bilgisi (OS, Python sürümü, Chrome sürümü)

---

> 💡 Her türlü katkı değerlidir — küçük bir typo düzeltmesi bile! Çekinmeden PR açın.
