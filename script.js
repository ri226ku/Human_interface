// ==========================================
// 1. ここにGemini APIキーを入れてください
// ==========================================
const API_KEY = 'AIzaSyA40_PUz1SomxsfdPesRjhShPQMTHXzarA'; 
// 要素の取得
const btnJa = document.getElementById('btn-ja');
const btnEn = document.getElementById('btn-en');
const outputJa = document.getElementById('output-ja');
const outputEn = document.getElementById('output-en');
const statusJa = document.getElementById('status-ja');
const statusEn = document.getElementById('status-en');

// --- Relationship Slider Elements ---
// Japanese (Host)
const sliderJa = document.getElementById('relationship');
const displayJa = document.getElementById('relationship-value');
const ticksJa = document.querySelectorAll('.relationship-ticks span');

// English (Guest)
const sliderEn = document.getElementById('relationship-en');
const displayEn = document.getElementById('relationship-value-en');
const ticksEn = document.querySelectorAll('.relationship-ticks-en span');

// --- Description Functions ---
function getRelationshipDescriptionJa(value) {
  switch(parseInt(value)) {
    case 1: return "丁寧";
    case 2: return "やや丁寧";
    case 3: return "普通";
    case 4: return "親しい";
    case 5: return "とても親しい";
    default: return "普通";
  }
}
function getRelationshipDescriptionEn(value) {
  switch(parseInt(value)) {
    case 1: return "Formal";
    case 2: return "Slightly Formal";
    case 3: return "Neutral";
    case 4: return "Friendly";
    case 5: return "Very Casual";
    default: return "Neutral";
  }
}

// --- UI Update Functions ---
function updateRelationshipUI(slider, display, ticks, descFn, value) {
  display.innerText = descFn(value);

  const min = parseInt(slider.min);
  const max = parseInt(slider.max);
  const percent = ((value - min) / (max - min)) * 100;

  slider.style.background =
    `linear-gradient(to right, var(--primary-color) ${percent}%, #ddd ${percent}%)`;

  ticks.forEach(tick => {
    const v = parseInt(tick.dataset.value);
    tick.classList.toggle('active', v <= value);
    tick.classList.toggle('current', v == value);
  });
}

// --- Event Listeners to Sync Sliders ---
sliderJa.addEventListener('input', (e) => {
  const value = e.target.value;
  updateRelationshipUI(sliderJa, displayJa, ticksJa, getRelationshipDescriptionJa, value);

  // Sync the other slider
  sliderEn.value = value;
  updateRelationshipUI(sliderEn, displayEn, ticksEn, getRelationshipDescriptionEn, value);
});

sliderEn.addEventListener('input', (e) => {
  const value = e.target.value;
  updateRelationshipUI(sliderEn, displayEn, ticksEn, getRelationshipDescriptionEn, value);

  // Sync the other slider
  sliderJa.value = value;
  updateRelationshipUI(sliderJa, displayJa, ticksJa, getRelationshipDescriptionJa, value);
});

// --- Initial UI State ---
function initializeUI() {
  const initialValue = sliderJa.value;
  updateRelationshipUI(sliderJa, displayJa, ticksJa, getRelationshipDescriptionJa, initialValue);
  updateRelationshipUI(sliderEn, displayEn, ticksEn, getRelationshipDescriptionEn, initialValue);
}
initializeUI();

// ===== Foreigner Mode Toggle（メニュー＆⇅ボタン共通）=====
const foreignerModeBtn = document.getElementById('foreigner-mode-btn');
const container = document.querySelector('.container');
const menuBtnCheck = document.getElementById('menu-btn-check');
const menuOverlay = document.querySelector('.menu-overlay');

// ★追加：右側の⇅ボタン
const swapBtn = document.getElementById('swap-btn');

function toggleForeignerMode() {
  container.classList.toggle('foreigner-mode');

  // 押下状態をアクセシビリティ的に反映（任意）
  const on = container.classList.contains('foreigner-mode');
  swapBtn.setAttribute('aria-pressed', String(on));

  // メニューを閉じる
  menuBtnCheck.checked = false;
}

foreignerModeBtn.addEventListener('click', (e) => {
  e.preventDefault();
  toggleForeignerMode();
});

// ⇅ボタンでも入れ替え
swapBtn.addEventListener('click', () => {
  toggleForeignerMode();
});

// オーバーレイをクリックしたらメニューを閉じる
menuOverlay.addEventListener('click', () => {
  menuBtnCheck.checked = false;
});

// ===== SpeechRecognitionの準備 =====
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SpeechRecognition) {
  alert("このブラウザは音声認識をサポートしていません。Chromeを使用してください。");
}

// --- 音声合成関数 (Speak) ---
function speak(text, lang) {
  const uttr = new SpeechSynthesisUtterance(text);
  uttr.lang = lang;
  window.speechSynthesis.speak(uttr);
}

// --- Gemini API呼び出し関数 ---
async function translateWithGemini(text, sourceLang, targetLang) {
  // スライダーの値を取得（同期されているのでどちらからでもOK）
  const relValue = sliderJa.value;
  let toneInstruction = "";

  let prompt = "";

  if (targetLang === 'en') {
    // 日本語 -> 英語（スライダーに応じてトーン変更）
    if (relValue <= 2) toneInstruction = "very polite and formal.";
    else if (relValue == 3) toneInstruction = "neutral and friendly.";
    else toneInstruction = "very casual, slangy, like close friends.";

    prompt = `Translate the following Japanese text to English.
Context: Face-to-face conversation.
Relationship tone: ${toneInstruction}
Text: "${text}"
Output only the translated text.`;
  } else {
    // 英語 -> 日本語
    prompt = `Translate the following English text to Japanese.
Context: Casual conversation.
Text: "${text}"
Output only the translated text.`;
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const data = await response.json();
    const translatedText = data.candidates[0].content.parts[0].text;
    return translatedText;
  } catch (error) {
    console.error("API Error:", error);
    return "Error: Translation failed.";
  }
}

// --- 音声認識のセットアップ関数 ---
function setupRecognition(btn, lang, statusEl, isHost) {
  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = false;

  btn.addEventListener('click', () => {
    recognition.start();
    btn.classList.add('listening');
    statusEl.innerText = "Listening...";
  });

  recognition.onend = () => {
    btn.classList.remove('listening');
    statusEl.innerText = isHost ? "ボタンを押して日本語で話す" : "Push button & Speak English";
  };

  recognition.onresult = async (event) => {
    const transcript = event.results[0][0].transcript;

    // 認識中の表示（一旦そのまま表示）
    if (isHost) {
      outputJa.innerText = transcript + " (Translating...)";
    } else {
      outputEn.innerText = transcript + " (Translating...)";
    }

    // 翻訳実行
    let translated = "";
    if (isHost) {
      // 日 -> 英
      translated = await translateWithGemini(transcript, 'ja', 'en');
      outputEn.innerText = translated; // 相手側の画面に表示
      speak(translated, 'en-US');      // 英語で読み上げ
    } else {
      // 英 -> 日
      translated = await translateWithGemini(transcript, 'en', 'ja');
      outputJa.innerText = translated; // 自分側の画面に表示
      speak(translated, 'ja-JP');      // 日本語で読み上げ
    }
  };

  recognition.onerror = (event) => {
    console.error(event.error);
    btn.classList.remove('listening');
    statusEl.innerText = "Error. Try again.";
  };
}

// セットアップ実行
setupRecognition(btnJa, 'ja-JP', statusJa, true);
setupRecognition(btnEn, 'en-US', statusEn, false);
