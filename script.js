// ==========================================
// 1. ここにGemini APIキーを入れてください
// ==========================================


document.addEventListener("DOMContentLoaded", () => {
  // =========================
  // ✅ 履歴設定
  // =========================
  const STORAGE_KEY = "ttb_history_v1";
  const HISTORY_LIMIT = 100;

  // 「リロードしたら履歴を消す」仕様
  // ※通常のページ遷移（index→history）は消えない
  try {
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav && nav.type === "reload") {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch (_) {}

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveHistory(arr) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  }

  function addHistoryRecord({ speaker, jp, en }) {
    // 翻訳失敗は保存しない
    if (!jp || !en) return;
    if (String(jp).startsWith("Error:") || String(en).startsWith("Error:")) return;

    const history = loadHistory();
    history.push({
      id: crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + "_" + Math.random().toString(16).slice(2),
      createdAt: Date.now(),
      speaker, // "ja" or "en"
      jp,
      en,
    });

    // 100件超えたら古いものから削除
    while (history.length > HISTORY_LIMIT) history.shift();

    saveHistory(history);
  }

  // =========================
  // ✅ 要素取得
  // =========================
  const btnJa = document.getElementById("btn-ja");
  const btnEn = document.getElementById("btn-en");
  const outputJa = document.getElementById("output-ja");
  const outputEn = document.getElementById("output-en");
  const statusJa = document.getElementById("status-ja");
  const statusEn = document.getElementById("status-en");

  // ハンバーガーメニュー
  const foreignerModeBtn = document.getElementById("foreigner-mode-btn");
  const readingSpeedBtn = document.getElementById("reading-speed-btn");
  const historyBtn = document.getElementById("history-btn");

  const container = document.querySelector(".container");
  const menuBtnCheck = document.getElementById("menu-btn-check");
  const menuOverlay = document.querySelector(".menu-overlay");

  // ⇅ボタン
  const swapBtn = document.getElementById("swap-btn");

  // Relationship slider
  const sliderJa = document.getElementById("relationship");
  const displayJa = document.getElementById("relationship-value");
  const ticksJa = document.querySelectorAll(".relationship-ticks span");

  const sliderEn = document.getElementById("relationship-en");
  const displayEn = document.getElementById("relationship-value-en");
  const ticksEn = document.querySelectorAll(".relationship-ticks-en span");

  // 読み上げ速度モーダル（3択スライダー + OKボタン）
  const speedModal = document.getElementById("speed-modal");
  const closeModalBtn = speedModal?.querySelector(".modal-close-btn");
  const speedRange = document.getElementById("speed-range");
  const speedTicks = speedModal?.querySelectorAll(".speed-ticks span");
  const speedCurrent = document.getElementById("speed-current");
  const speedOkBtn = document.getElementById("speed-ok-btn");

  // =========================
  // ✅ State
  // =========================
  let currentSpeechRate = 1.0; // index画面の読み上げ速度（あなたの既存仕様）
  const speedSteps = [0.8, 1.0, 1.2];

  // =========================
  // ✅ Relationship 表示関数
  // =========================
  function getRelationshipDescriptionJa(value) {
    switch (parseInt(value, 10)) {
      case 1: return "丁寧";
      case 2: return "やや丁寧";
      case 3: return "普通";
      case 4: return "親しい";
      case 5: return "とても親しい";
      default: return "普通";
    }
  }

  function getRelationshipDescriptionEn(value) {
    switch (parseInt(value, 10)) {
      case 1: return "Formal";
      case 2: return "Slightly Formal";
      case 3: return "Neutral";
      case 4: return "Friendly";
      case 5: return "Very Casual";
      default: return "Neutral";
    }
  }

  function updateRelationshipUI(slider, display, ticks, descFn, value) {
    if (!slider || !display) return;

    display.innerText = descFn(value);

    const min = parseInt(slider.min, 10);
    const max = parseInt(slider.max, 10);
    const percent = ((value - min) / (max - min)) * 100;

    slider.style.background =
      `linear-gradient(to right, var(--primary-color) ${percent}%, #ddd ${percent}%)`;

    ticks?.forEach((tick) => {
      const v = parseInt(tick.dataset.value, 10);
      tick.classList.toggle("active", v <= value);
      tick.classList.toggle("current", v === parseInt(value, 10));
    });
  }

  // =========================
  // ✅ Relationship slider 同期
  // =========================
  if (sliderJa && sliderEn) {
    sliderJa.addEventListener("input", (e) => {
      const value = e.target.value;
      updateRelationshipUI(sliderJa, displayJa, ticksJa, getRelationshipDescriptionJa, value);

      sliderEn.value = value;
      updateRelationshipUI(sliderEn, displayEn, ticksEn, getRelationshipDescriptionEn, value);
    });

    sliderEn.addEventListener("input", (e) => {
      const value = e.target.value;
      updateRelationshipUI(sliderEn, displayEn, ticksEn, getRelationshipDescriptionEn, value);

      sliderJa.value = value;
      updateRelationshipUI(sliderJa, displayJa, ticksJa, getRelationshipDescriptionJa, value);
    });

    const initialValue = sliderJa.value || "3";
    updateRelationshipUI(sliderJa, displayJa, ticksJa, getRelationshipDescriptionJa, initialValue);
    updateRelationshipUI(sliderEn, displayEn, ticksEn, getRelationshipDescriptionEn, initialValue);
  }

  // =========================
  // ✅ 読み上げ速度モーダル（3択 + OK）
  // =========================
  function rateToIndex(rate) {
    let best = 1;
    let bestDiff = Infinity;
    speedSteps.forEach((r, i) => {
      const d = Math.abs(r - rate);
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    });
    return best;
  }

  function updateSpeedUI(idx) {
    if (!speedRange) return;
    const rate = speedSteps[idx];
    if (speedCurrent) speedCurrent.textContent = `×${rate.toFixed(1)}`;

    const percent = (idx / 2) * 100;
    speedRange.style.background =
      `linear-gradient(to right, var(--primary-color) ${percent}%, #ddd ${percent}%)`;

    speedTicks?.forEach((el) => {
      const step = parseInt(el.dataset.step, 10);
      el.classList.toggle("active", step === idx);
    });
  }

  function openSpeedModal() {
    if (!speedModal) return;
    speedModal.style.display = "flex";
    if (menuBtnCheck) menuBtnCheck.checked = false;

    const idx = rateToIndex(currentSpeechRate);
    if (speedRange) speedRange.value = String(idx);
    updateSpeedUI(idx);
  }

  function closeSpeedModal() {
    if (!speedModal) return;
    speedModal.style.display = "none";
  }

  readingSpeedBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    openSpeedModal();
  });

  closeModalBtn?.addEventListener("click", closeSpeedModal);

  speedModal?.addEventListener("click", (e) => {
    if (e.target === speedModal) closeSpeedModal();
  });

  speedRange?.addEventListener("input", () => {
    const idx = parseInt(speedRange.value, 10);
    currentSpeechRate = speedSteps[idx];
    updateSpeedUI(idx);
  });

  speedTicks?.forEach((el) => {
    el.addEventListener("click", () => {
      if (!speedRange) return;
      const idx = parseInt(el.dataset.step, 10);
      speedRange.value = String(idx);
      currentSpeechRate = speedSteps[idx];
      updateSpeedUI(idx);
    });
  });

  speedOkBtn?.addEventListener("click", () => {
    if (!speedRange) {
      closeSpeedModal();
      return;
    }
    const idx = parseInt(speedRange.value, 10);
    currentSpeechRate = speedSteps[idx] ?? 1.0;
    closeSpeedModal();
  });

  // =========================
  // ✅ 履歴ページへ遷移
  // =========================
  historyBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    if (menuBtnCheck) menuBtnCheck.checked = false;
    window.location.href = "history.html";
  });

  // =========================
  // ✅ Foreigner Mode（メニュー＆⇅共通）
  // =========================
  function toggleForeignerMode() {
    if (!container) return;
    container.classList.toggle("foreigner-mode");

    const on = container.classList.contains("foreigner-mode");
    swapBtn?.setAttribute("aria-pressed", String(on));
    if (menuBtnCheck) menuBtnCheck.checked = false;
  }

  foreignerModeBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    toggleForeignerMode();
  });

  swapBtn?.addEventListener("click", () => {
    toggleForeignerMode();
  });

  menuOverlay?.addEventListener("click", () => {
    if (menuBtnCheck) menuBtnCheck.checked = false;
  });

  // =========================
  // ✅ SpeechRecognition 対応チェック
  // =========================
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("このブラウザは音声認識をサポートしていません。Chromeを使用してください。");
    return;
  }

  // =========================
  // ✅ 読み上げ（indexは設定速度を使う）
  // =========================
  function speak(text, lang) {
    if (!text) return;
    const uttr = new SpeechSynthesisUtterance(text);
    uttr.lang = lang;
    uttr.rate = currentSpeechRate;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(uttr);
  }

  // =========================
  // ✅ Gemini API 翻訳
  // =========================
  async function translateWithGemini(text, sourceLang, targetLang) {
    const relValue = sliderJa ? parseInt(sliderJa.value, 10) : 3;
    let prompt = "";

    if (targetLang === "en") {
      let toneInstruction = "";
      if (relValue <= 2) toneInstruction = "very polite and formal.";
      else if (relValue === 3) toneInstruction = "neutral and friendly.";
      else toneInstruction = "very casual, slangy, like close friends.";

      prompt = `Translate the following Japanese text to English.
Context: Face-to-face conversation.
Relationship tone: ${toneInstruction}
Text: "${text}"
Output only the translated text.`;
    } else {
      prompt = `Translate the following English text to Japanese.
Context: Face-to-face conversation.
Text: "${text}"
Output only the translated text.`;
    }

    try {
      if (typeof API_KEY === "undefined" || !API_KEY) {
        console.warn("API_KEY が未設定です。");
        return "Error: API key is missing.";
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );

      const data = await response.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "Error: Translation failed.";
    } catch (error) {
      console.error("API Error:", error);
      return "Error: Translation failed.";
    }
  }

  // =========================
  // ✅ 音声認識セットアップ
  // =========================
  function setupRecognition(btn, lang, statusEl, isHost) {
    if (!btn || !statusEl) return;

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = false;

    btn.addEventListener("click", () => {
      recognition.start();
      btn.classList.add("listening");
      statusEl.innerText = "Listening...";
    });

    recognition.onend = () => {
      btn.classList.remove("listening");
      statusEl.innerText = isHost ? "ボタンを押して日本語で話す" : "Push button & Speak English";
    };

    recognition.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (!transcript) return;

      if (isHost) {
        // 下の人（日本語話者）が話す → 英語に翻訳して読み上げ
        outputJa.innerText = transcript + " (Translating...)";
        const translatedEn = await translateWithGemini(transcript, "ja", "en");

        // 翻訳失敗なら表示だけして保存しない
        outputEn.innerText = translatedEn;

        if (!String(translatedEn).startsWith("Error:")) {
          // ★履歴保存（speaker=ja、上:jp=発話、下:en=翻訳）
          addHistoryRecord({ speaker: "ja", jp: transcript, en: translatedEn });
          speak(translatedEn, "en-US");
        }
      } else {
        // 上の人（英語話者）が話す → 日本語に翻訳して読み上げ
        outputEn.innerText = transcript + " (Translating...)";
        const translatedJa = await translateWithGemini(transcript, "en", "ja");

        outputJa.innerText = translatedJa;

        if (!String(translatedJa).startsWith("Error:")) {
          // ★履歴保存（speaker=en、上:jp=翻訳、下:en=発話）
          addHistoryRecord({ speaker: "en", jp: translatedJa, en: transcript });
          speak(translatedJa, "ja-JP");
        }
      }
    };

    recognition.onerror = (event) => {
      console.error("Recognition error:", event.error);
      btn.classList.remove("listening");
      statusEl.innerText = "Error. Try again.";
    };
  }

  setupRecognition(btnJa, "ja-JP", statusJa, true);
  setupRecognition(btnEn, "en-US", statusEn, false);
});
