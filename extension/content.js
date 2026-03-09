/**
 * YouTube TR Çeviri — Content Script v6 (Akıcı Dublaj)
 *
 * Video HİÇ durmuyor. Netflix dublaj deneyimi:
 *   - Ses sürekli toplanır (4 sn bloklar)
 *   - Her blok sırayla backend'e gönderilir (1 adet aynı anda)
 *   - Türkçe ses geldiğinde orijinal ses yumuşakça kısılır
 *   - Türkçe ses video üzerine çalınır
 *   - Türkçe ses bitince orijinal ses geri gelir
 *   - Geride kalınca eski bloklar atılır (hep en güncel)
 */

(() => {
  "use strict";

  const BACKEND_URL = "http://localhost:8000/process";
  const BUFFER_SECONDS = 4;
  const SAMPLE_RATE = 16000;
  const TTS_PLAYBACK_RATE = 1.25;
  const DIM_VOLUME = 0.05;       // Türkçe ses çalarken orijinal ses
  const FADE_MS = 200;

  let isActive = false;
  let audioContext = null;
  let mediaStreamSource = null;
  let processorNode = null;
  let audioBuffer = [];
  let overlay = null;
  let savedVolume = 1.0;

  // Backend istek kontrolü
  let busy = false;
  let pending = null;   // En son bekleyen segment (eski atılır)

  // TTS kuyruğu
  let ttsQueue = [];
  let ttsPlaying = false;
  let currentAudio = null;
  let fadeInterval = null;

  const getVid = () => document.querySelector("video");

  // ================ SES GEÇİŞİ ================
  function fadeTo(vol) {
    const v = getVid();
    if (!v) return;
    if (fadeInterval) clearInterval(fadeInterval);
    const from = v.volume, diff = vol - from;
    if (Math.abs(diff) < 0.02) { v.volume = vol; return; }
    let step = 0;
    fadeInterval = setInterval(() => {
      step++;
      v.volume = Math.max(0, Math.min(1, from + diff * step / 8));
      if (step >= 8) { clearInterval(fadeInterval); fadeInterval = null; v.volume = vol; }
    }, FADE_MS / 8);
  }

  // ================ OVERLAY ================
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
    if (overlay) { overlay.remove(); overlay = null; }
  }

  function setSub(tr, en) {
    const t = document.getElementById("yt-tr-subtitle-text");
    const o = document.getElementById("yt-tr-subtitle-original");
    if (t && tr) { t.textContent = tr; t.style.opacity = "1"; }
    if (o) { o.textContent = en || ""; o.style.opacity = en ? "0.5" : "0"; }
  }

  function setLabel(type, msg) {
    const d = document.getElementById("yt-tr-status-dot");
    const l = document.getElementById("yt-tr-status-label");
    if (d) { d.className = `status-${type}`; }
    if (l) l.textContent = msg;
  }

  // ================ WAV ================
  function toWAV(samples, sr) {
    const b = new ArrayBuffer(44 + samples.length * 2), v = new DataView(b);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true);
    w(8, "WAVE"); w(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, "data"); v.setUint32(40, samples.length * 2, true);
    let o = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true); o += 2;
    }
    return new Blob([v], { type: "audio/wav" });
  }

  // ================ YAKALAMA ================
  function begin() {
    const vid = getVid();
    if (!vid) { setLabel("error", "Video bulunamadı!"); return; }
    try {
      audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
      try { mediaStreamSource = audioContext.createMediaElementSource(vid); }
      catch { setLabel("error", "Sayfayı F5 ile yenileyin"); return; }

      processorNode = audioContext.createScriptProcessor(4096, 1, 1);
      mediaStreamSource.connect(processorNode);
      processorNode.connect(audioContext.destination);
      mediaStreamSource.connect(audioContext.destination);
      audioBuffer = [];
      savedVolume = vid.volume;

      processorNode.onaudioprocess = (ev) => {
        if (!isActive) return;
        const vid = getVid();
        if (!vid || vid.paused) return;

        audioBuffer.push(...new Float32Array(ev.inputBuffer.getChannelData(0)));
        if (audioBuffer.length >= SAMPLE_RATE * BUFFER_SECONDS) {
          const seg = new Float32Array(audioBuffer.slice(0, SAMPLE_RATE * BUFFER_SECONDS));
          audioBuffer = audioBuffer.slice(SAMPLE_RATE * BUFFER_SECONDS);
          onSegment(seg);
        }
      };

      setLabel("active", "🎬 Dublaj aktif");
    } catch (e) { setLabel("error", "Başlatılamadı"); }
  }

  function end() {
    if (currentAudio) { currentAudio.pause(); currentAudio = null; }
    ttsQueue = []; ttsPlaying = false; busy = false; pending = null;
    if (processorNode) { processorNode.disconnect(); processorNode = null; }
    if (mediaStreamSource) { mediaStreamSource.disconnect(); mediaStreamSource = null; }
    if (audioContext) { audioContext.close(); audioContext = null; }
    audioBuffer = [];
  }

  // ================ SEGMENT İŞLEME ================
  function onSegment(seg) {
    if (busy) {
      pending = seg;  // Eski bekleyen atılır, en güncel tutulur
      return;
    }
    send(seg);
  }

  async function send(seg) {
    busy = true;
    setLabel("processing", "⚡ Çevriliyor...");
    try {
      const fd = new FormData();
      fd.append("file", toWAV(seg, SAMPLE_RATE), "a.wav");
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 20000);
      const r = await fetch(BACKEND_URL, { method: "POST", body: fd, signal: ac.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      if (d.text && d.text.trim()) {
        setSub(d.text, d.english || "");
        if (d.audio) { ttsQueue.push(d.audio); playQ(); }
        setLabel("active", `🎬 Dublaj aktif · ${d.duration || "?"}s`);
      } else {
        setLabel("active", "🎬 Dublaj aktif");
      }
    } catch (e) {
      setLabel("active", "🎬 Dublaj aktif");
    }
    busy = false;
    if (pending && isActive) {
      const next = pending; pending = null;
      send(next);
    }
  }

  // ================ TTS KUYRUK ================
  function playQ() {
    if (ttsPlaying || !ttsQueue.length) return;
    ttsPlaying = true;
    const b64 = ttsQueue.shift();

    fadeTo(DIM_VOLUME);
    setLabel("processing", "🔊 Türkçe ses");

    try {
      const raw = atob(b64);
      const u8 = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: "audio/mp3" }));
      const a = new Audio(url);
      a.playbackRate = TTS_PLAYBACK_RATE;
      currentAudio = a;

      const done = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        ttsPlaying = false;
        if (ttsQueue.length) { playQ(); }
        else { fadeTo(savedVolume); setLabel("active", "🎬 Dublaj aktif"); }
      };
      a.onended = done;
      a.onerror = done;
      a.play().catch(done);
    } catch {
      ttsPlaying = false;
      fadeTo(savedVolume);
      playQ();
    }
  }

  // ================ KONTROL ================
  function activate() {
    isActive = true;
    ttsQueue = []; busy = false; pending = null;
    showOverlay();
    begin();
  }

  function deactivate() {
    isActive = false;
    end(); hideOverlay();
    const v = getVid();
    if (v) v.volume = savedVolume;
  }

  chrome.runtime.onMessage.addListener((m, _, r) => {
    if (m.action === "toggle") { isActive ? deactivate() : activate(); r({ active: isActive }); }
    if (m.action === "getStatus") r({ active: isActive });
    return true;
  });

  console.log("[YT-TR] v6 — Akıcı Dublaj");
})();
