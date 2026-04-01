/**
 * YouTube TR Çeviri — Content Script (Sunucusuz Altyazı Çeviri)
 *
 * Akış:
 * - YouTube'un mevcut altyazı metni DOM'dan okunur
 * - Metin, background üzerinden Google Translate endpoint'ine gönderilir
 * - Türkçe çeviri özel overlay içinde gösterilir
 */

(() => {
  "use strict";

  let isActive = false;
  let overlay = null;
  let observer = null;
  let pollTimer = null;
  let inFlight = false;

  let lastRawCaption = "";
  let lastRenderedOriginal = "";

  let smartPunctuation = true;
  let showOriginalSubtitle = true;

  const translateCache = new Map();

  function normalizeText(value) {
    return (value || "")
      .replace(/\s+/g, " ")
      .replace(/\u200b/g, "")
      .trim();
  }

  function applySmartPunctuation(text) {
    const t = normalizeText(text);
    if (!t) return "";

    const first = t.charAt(0).toLocaleUpperCase("tr-TR");
    let result = first + t.slice(1);

    if (!/[.!?…]$/.test(result)) {
      result += ".";
    }

    return result;
  }

  function showOverlay() {
    if (overlay) return;

    overlay = document.createElement("div");
    overlay.id = "yt-tr-subtitle-overlay";
    overlay.innerHTML = `
      <div id="yt-tr-subtitle-container">
        <div id="yt-tr-subtitle-text"></div>
        <div id="yt-tr-subtitle-original"></div>
        <div id="yt-tr-status-indicator">
          <span id="yt-tr-status-dot"></span>
          <span id="yt-tr-status-label"></span>
        </div>
      </div>`;

    document.body.appendChild(overlay);
  }

  function hideOverlay() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
  }

  function setLabel(type, msg) {
    const dot = document.getElementById("yt-tr-status-dot");
    const label = document.getElementById("yt-tr-status-label");

    if (dot) dot.className = `status-${type}`;
    if (label) label.textContent = msg;
  }

  function setSubtitle(translated, original) {
    const trNode = document.getElementById("yt-tr-subtitle-text");
    const originalNode = document.getElementById("yt-tr-subtitle-original");

    if (trNode) {
      trNode.textContent = translated || "";
      trNode.style.opacity = translated ? "1" : "0";
    }

    if (originalNode) {
      if (showOriginalSubtitle && original) {
        originalNode.textContent = original;
        originalNode.style.opacity = "0.55";
      } else {
        originalNode.textContent = "";
        originalNode.style.opacity = "0";
      }
    }
  }

  function loadSettings(done) {
    chrome.storage.local.get(["smartPunctuation", "showOriginalSubtitle"], (cfg) => {
      smartPunctuation = cfg.smartPunctuation !== false;
      showOriginalSubtitle = cfg.showOriginalSubtitle !== false;
      if (done) done();
    });
  }

  function getCaptionTextFromDom() {
    const segmentNodes = document.querySelectorAll(".ytp-caption-window-container .ytp-caption-segment");

    if (!segmentNodes.length) {
      return "";
    }

    const text = Array.from(segmentNodes)
      .map((node) => normalizeText(node.textContent || ""))
      .filter(Boolean)
      .join(" ");

    return normalizeText(text);
  }

  function clearSubtitleIfStale() {
    const latest = getCaptionTextFromDom();
    if (latest) return;

    lastRawCaption = "";
    lastRenderedOriginal = "";
    setSubtitle("", "");
    if (isActive) {
      setLabel("active", "🎬 Altyazı çeviri aktif");
    }
  }

  function requestTranslation(text) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: "translateText", text }, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }

        if (!response?.ok) {
          reject(new Error(response?.error || "Çeviri alınamadı"));
          return;
        }

        resolve(response.translated || "");
      });
    });
  }

  async function processCaption() {
    if (!isActive || inFlight) return;

    const raw = getCaptionTextFromDom();

    if (!raw) {
      clearSubtitleIfStale();
      return;
    }

    if (raw === lastRawCaption) {
      return;
    }

    lastRawCaption = raw;
    inFlight = true;
    setLabel("processing", "⚡ Çevriliyor...");

    try {
      const sourceText = smartPunctuation ? applySmartPunctuation(raw) : raw;

      let translated;
      if (translateCache.has(sourceText)) {
        translated = translateCache.get(sourceText);
      } else {
        translated = await requestTranslation(sourceText);
        translateCache.set(sourceText, translated);
      }

      if (!isActive) return;

      const visibleOriginal = smartPunctuation ? applySmartPunctuation(raw) : raw;
      lastRenderedOriginal = visibleOriginal;
      setSubtitle(translated, visibleOriginal);
      setLabel("active", "🎬 Altyazı çeviri aktif");
    } catch (_) {
      if (isActive) {
        setLabel("error", "⚠️ Çeviri hatası");
        setTimeout(() => {
          if (isActive) {
            setLabel("active", "🎬 Altyazı çeviri aktif");
          }
        }, 1500);
      }
    } finally {
      inFlight = false;
    }
  }

  function attachObserver() {
    detachObserver();

    const container = document.querySelector(".ytp-caption-window-container");
    if (!container) {
      return;
    }

    observer = new MutationObserver(() => {
      processCaption();
    });

    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  function detachObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function startLoop() {
    if (pollTimer) clearInterval(pollTimer);

    pollTimer = setInterval(() => {
      if (!isActive) return;
      attachObserver();
      processCaption();
    }, 600);
  }

  function stopLoop() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function activate() {
    if (isActive) return;

    isActive = true;
    lastRawCaption = "";
    lastRenderedOriginal = "";

    loadSettings(() => {
      showOverlay();
      setLabel("active", "🎬 Altyazı çeviri aktif");
      setSubtitle("", "");
      attachObserver();
      startLoop();
      processCaption();
    });
  }

  function deactivate() {
    if (!isActive) return;

    isActive = false;
    inFlight = false;
    lastRawCaption = "";
    lastRenderedOriginal = "";
    detachObserver();
    stopLoop();
    hideOverlay();
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === "toggle") {
      if (isActive) deactivate();
      else activate();
      sendResponse({ active: isActive });
      return true;
    }

    if (message.action === "getStatus") {
      sendResponse({ active: isActive });
      return true;
    }

    if (message.action === "settingsUpdated") {
      loadSettings(() => {
        if (isActive && lastRenderedOriginal) {
          setSubtitle(document.getElementById("yt-tr-subtitle-text")?.textContent || "", lastRenderedOriginal);
        }
        sendResponse({ ok: true });
      });
      return true;
    }

    return true;
  });

  console.log("[YT-TR] Sunucusuz altyazı çeviri modu hazır");
})();
