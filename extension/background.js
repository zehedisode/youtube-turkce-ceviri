/**
 * YouTube TR Çeviri — Background Service Worker
 * Popup ile content script ve native host (opsiyonel) mesajlaşmasını yönetir.
 */

const NATIVE_HOST_NAME = "com.zehedisode.youtube_tr_ceviri";

chrome.runtime.onInstalled.addListener(() => {
    console.log("[YT-TR] Eklenti yüklendi ✅");
    chrome.storage.local.set({
        isEnabled: false,
        backendUrl: "http://localhost:8000",
        bufferSeconds: 5,
        smartPunctuation: true,
        showOriginalSubtitle: true,
        useNativeHost: true,
    });
});

function getActiveYouTubeTab(callback) {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        const url = tab?.url || "";
        const isYoutube = /(^https?:\/\/)?(www\.|m\.)?youtube\.com\//i.test(url);
        callback(isYoutube ? tab : null);
    });
}

function sendToTab(tabId, payload, callback) {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
        if (!chrome.runtime.lastError) {
            callback(null, response);
            return;
        }

        chrome.scripting.executeScript(
            {
                target: { tabId },
                files: ["content.js"],
            },
            () => {
                if (chrome.runtime.lastError) {
                    callback(chrome.runtime.lastError, null);
                    return;
                }

                chrome.tabs.insertCSS(tabId, { file: "content.css" }, () => {
                    chrome.tabs.sendMessage(tabId, payload, (retryResponse) => {
                        if (chrome.runtime.lastError) {
                            callback(chrome.runtime.lastError, null);
                        } else {
                            callback(null, retryResponse);
                        }
                    });
                });
            }
        );
    });
}

function checkBackendOnline(baseUrl, callback) {
    fetch(`${baseUrl}/health`)
        .then((res) => res.json())
        .then((data) => callback({ online: true, data, backendUrl: baseUrl }))
        .catch(() => callback({ online: false, backendUrl: baseUrl }));
}

async function translateToTurkish(text) {
    const raw = (text || "").trim();
    if (!raw) return "";

    const endpoint = "https://translate.googleapis.com/translate_a/single";
    const params = new URLSearchParams({
        client: "gtx",
        sl: "auto",
        tl: "tr",
        dt: "t",
        q: raw,
    });

    const response = await fetch(`${endpoint}?${params.toString()}`);
    if (!response.ok) {
        throw new Error(`Çeviri servisi hatası (${response.status})`);
    }

    const data = await response.json();
    const translated = Array.isArray(data?.[0])
        ? data[0].map((chunk) => chunk?.[0] || "").join("")
        : "";

    return translated || "";
}

function sendNative(action, payload, callback) {
    chrome.runtime.sendNativeMessage(
        NATIVE_HOST_NAME,
        { action, ...(payload || {}) },
        (response) => {
            if (chrome.runtime.lastError) {
                const msg = chrome.runtime.lastError.message || "Native host bağlantısı kurulamadı";
                callback({
                    ok: false,
                    error: msg,
                    nativeMissing: /not found|Specified native messaging host not found/i.test(msg),
                });
                return;
            }

            callback(response || { ok: false, error: "Native host boş yanıt döndürdü" });
        }
    );
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "toggleFromPopup") {
        getActiveYouTubeTab((tab) => {
            if (!tab?.id) {
                sendResponse({
                    success: false,
                    error: "YouTube sekmesi bulunamadı. Aktif sekmede youtube.com/watch açık olmalı.",
                });
                return;
            }

            sendToTab(tab.id, { action: "toggle" }, (err, response) => {
                if (err) {
                    sendResponse({
                        success: false,
                        error: "YouTube sekmesiyle bağlantı kurulamadı. Sayfayı yenileyip tekrar deneyin.",
                    });
                    return;
                }

                chrome.storage.local.set({ isEnabled: response?.active || false });
                sendResponse({
                    success: true,
                    active: response?.active || false,
                });
            });
        });
        return true;
    }

    if (message.action === "getStatusFromPopup") {
        getActiveYouTubeTab((tab) => {
            if (!tab?.id) {
                sendResponse({ active: false });
                return;
            }

            sendToTab(tab.id, { action: "getStatus" }, (err, response) => {
                if (err) {
                    sendResponse({ active: false });
                } else {
                    sendResponse({ active: response?.active || false });
                }
            });
        });
        return true;
    }

    if (message.action === "checkBackend") {
        chrome.storage.local.get(["backendUrl"], (cfg) => {
            const base = (cfg.backendUrl || "http://localhost:8000").replace(/\/$/, "");
            checkBackendOnline(base, sendResponse);
        });
        return true;
    }

    if (message.action === "nativeStatus") {
        sendNative("status", null, sendResponse);
        return true;
    }

    if (message.action === "nativeStart") {
        sendNative("start", null, (nativeResp) => {
            if (!nativeResp?.ok) {
                sendResponse(nativeResp);
                return;
            }

            chrome.storage.local.get(["backendUrl"], (cfg) => {
                const base = (cfg.backendUrl || "http://localhost:8000").replace(/\/$/, "");
                checkBackendOnline(base, (health) => {
                    sendResponse({ ...nativeResp, ...health });
                });
            });
        });
        return true;
    }

    if (message.action === "nativeStop") {
        sendNative("stop", null, sendResponse);
        return true;
    }

    if (message.action === "settingsUpdated") {
        getActiveYouTubeTab((tab) => {
            if (!tab?.id) {
                sendResponse({ success: false });
                return;
            }

            sendToTab(tab.id, { action: "settingsUpdated" }, () => {
                sendResponse({ success: true });
            });
        });
        return true;
    }

    if (message.action === "translateText") {
        translateToTurkish(message.text)
            .then((translated) => sendResponse({ ok: true, translated }))
            .catch((err) => {
                sendResponse({ ok: false, error: err?.message || "Çeviri yapılamadı" });
            });
        return true;
    }
});
