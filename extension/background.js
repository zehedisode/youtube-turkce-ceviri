/**
 * YouTube TR Çeviri — Background Service Worker
 * Popup ile content script arasındaki mesajlaşmayı yönetir.
 */

// Eklenti yüklendiğinde
chrome.runtime.onInstalled.addListener(() => {
    console.log("[YT-TR] Eklenti yüklendi ✅");
    // Varsayılan ayarlar
    chrome.storage.local.set({
        isEnabled: false,
        backendUrl: "http://localhost:8000",
        bufferSeconds: 5,
    });
});

// Popup'tan gelen toggle mesajlarını content script'e ilet
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "toggleFromPopup") {
        // Aktif YouTube sekmesini bul ve mesaj gönder
        chrome.tabs.query(
            { active: true, currentWindow: true },
            (tabs) => {
                if (tabs[0]) {
                    chrome.tabs.sendMessage(
                        tabs[0].id,
                        { action: "toggle" },
                        (response) => {
                            if (chrome.runtime.lastError) {
                                sendResponse({
                                    success: false,
                                    error: "YouTube sekmesi bulunamadı. Lütfen bir YouTube videosu açın.",
                                });
                            } else {
                                // Durumu kaydet
                                chrome.storage.local.set({ isEnabled: response?.active || false });
                                sendResponse({
                                    success: true,
                                    active: response?.active || false,
                                });
                            }
                        }
                    );
                } else {
                    sendResponse({
                        success: false,
                        error: "Aktif sekme bulunamadı.",
                    });
                }
            }
        );
        return true; // async response
    }

    if (message.action === "getStatusFromPopup") {
        chrome.tabs.query(
            { active: true, currentWindow: true },
            (tabs) => {
                if (tabs[0]) {
                    chrome.tabs.sendMessage(
                        tabs[0].id,
                        { action: "getStatus" },
                        (response) => {
                            if (chrome.runtime.lastError) {
                                sendResponse({ active: false });
                            } else {
                                sendResponse({ active: response?.active || false });
                            }
                        }
                    );
                } else {
                    sendResponse({ active: false });
                }
            }
        );
        return true;
    }

    if (message.action === "checkBackend") {
        fetch("http://localhost:8000/health")
            .then((res) => res.json())
            .then((data) => sendResponse({ online: true, data }))
            .catch(() => sendResponse({ online: false }));
        return true;
    }
});
