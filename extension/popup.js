/**
 * YouTube TR Çeviri — Popup Logic (Sunucusuz Altyazı Modu)
 */

document.addEventListener("DOMContentLoaded", () => {
    const toggleBtn = document.getElementById("toggleBtn");
    const btnIcon = document.getElementById("btnIcon");
    const btnText = document.getElementById("btnText");
    const statusDot = document.getElementById("statusDot");
    const statusText = document.getElementById("statusText");

    const smartPunctuationToggle = document.getElementById("smartPunctuationToggle");
    const showOriginalToggle = document.getElementById("showOriginalToggle");
    const saveSettingsBtn = document.getElementById("saveSettingsBtn");
    const settingsStatus = document.getElementById("settingsStatus");

    let isActive = false;

    function setSettingsStatus(message, type = "ok") {
        settingsStatus.textContent = message;
        settingsStatus.className = `settings-status ${type}`;
    }

    function loadSettings() {
        chrome.storage.local.get(["smartPunctuation", "showOriginalSubtitle"], (cfg) => {
            smartPunctuationToggle.checked = cfg.smartPunctuation !== false;
            showOriginalToggle.checked = cfg.showOriginalSubtitle !== false;
        });
    }

    function saveSettings() {
        const payload = {
            smartPunctuation: smartPunctuationToggle.checked,
            showOriginalSubtitle: showOriginalToggle.checked,
        };

        chrome.storage.local.set(payload, () => {
            setSettingsStatus("Ayarlar kaydedildi", "ok");

            chrome.runtime.sendMessage({ action: "settingsUpdated" }, () => {
                // no-op
            });

            setTimeout(() => {
                settingsStatus.textContent = "";
                settingsStatus.className = "settings-status";
            }, 1600);
        });
    }

    function updateButtonState() {
        if (!isActive) {
            toggleBtn.className = "toggle-btn start";
            btnIcon.textContent = "▶";
            btnText.textContent = "Çeviriyi Başlat";
        }
    }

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

    function checkStatus() {
        chrome.runtime.sendMessage({ action: "getStatusFromPopup" }, (response) => {
            isActive = !!response?.active;
            updateUI();
        });
    }

    toggleBtn.addEventListener("click", () => {
        toggleBtn.disabled = true;
        btnText.textContent = "İşleniyor...";

        chrome.runtime.sendMessage({ action: "toggleFromPopup" }, (response) => {
            toggleBtn.disabled = false;

            if (response?.success) {
                isActive = !!response.active;
                updateUI();
                return;
            }

            statusDot.className = "status-dot inactive";
            statusText.textContent = response?.error || "Bir hata oluştu";
            updateButtonState();

            setTimeout(() => {
                checkStatus();
            }, 1800);
        });
    });

    saveSettingsBtn.addEventListener("click", saveSettings);

    loadSettings();
    checkStatus();
    toggleBtn.disabled = false;
});
