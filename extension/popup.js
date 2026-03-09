/**
 * YouTube TR Çeviri — Popup Logic
 * Toggle mantığı, durum kontrolü, backend bağlantı testi
 */

document.addEventListener("DOMContentLoaded", () => {
    const toggleBtn = document.getElementById("toggleBtn");
    const btnIcon = document.getElementById("btnIcon");
    const btnText = document.getElementById("btnText");
    const statusDot = document.getElementById("statusDot");
    const statusText = document.getElementById("statusText");
    const serverDot = document.getElementById("serverDot");
    const serverText = document.getElementById("serverText");

    let isActive = false;

    // ================== BACKEND KONTROLÜ ==================
    function checkBackend() {
        serverDot.className = "status-dot checking";
        serverText.textContent = "Kontrol ediliyor...";

        chrome.runtime.sendMessage(
            { action: "checkBackend" },
            (response) => {
                if (response && response.online) {
                    serverDot.className = "status-dot active";
                    serverText.textContent = "Çevrimiçi";
                    toggleBtn.disabled = false;
                    updateButtonState();
                } else {
                    serverDot.className = "status-dot inactive";
                    serverText.textContent = "Çevrimdışı";
                    toggleBtn.disabled = true;
                    toggleBtn.className = "toggle-btn";
                    btnText.textContent = "Sunucu Bağlantısı Yok";
                    btnIcon.textContent = "⚠";
                }
            }
        );
    }

    // ================== DURUM KONTROLÜ ==================
    function checkStatus() {
        chrome.runtime.sendMessage(
            { action: "getStatusFromPopup" },
            (response) => {
                if (response) {
                    isActive = response.active || false;
                    updateUI();
                }
            }
        );
    }

    // ================== UI GÜNCELLEME ==================
    function updateUI() {
        if (isActive) {
            statusDot.className = "status-dot active";
            statusText.textContent = "Aktif";
            toggleBtn.className = "toggle-btn stop";
            btnIcon.textContent = "⏹";
            btnText.textContent = "Çeviriyi Durdur";
        } else {
            statusDot.className = "status-dot inactive";
            statusText.textContent = "Kapalı";
            updateButtonState();
        }
    }

    function updateButtonState() {
        if (!isActive && !toggleBtn.disabled) {
            toggleBtn.className = "toggle-btn start";
            btnIcon.textContent = "▶";
            btnText.textContent = "Çeviriyi Başlat";
        }
    }

    // ================== TOGGLE ==================
    toggleBtn.addEventListener("click", () => {
        toggleBtn.disabled = true;
        btnText.textContent = "İşleniyor...";

        chrome.runtime.sendMessage(
            { action: "toggleFromPopup" },
            (response) => {
                toggleBtn.disabled = false;

                if (response && response.success) {
                    isActive = response.active;
                    updateUI();
                } else {
                    // Hata durumunda
                    statusText.textContent = response?.error || "Bir hata oluştu";
                    statusDot.className = "status-dot inactive";
                    updateButtonState();

                    // 3 saniye sonra tekrar kontrol et
                    setTimeout(() => {
                        checkStatus();
                        checkBackend();
                    }, 3000);
                }
            }
        );
    });

    // ================== BAŞLANGIÇ ==================
    checkBackend();
    checkStatus();
});
