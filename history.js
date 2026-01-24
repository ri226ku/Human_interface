// history.js
(function () {
  const STORAGE_KEY = "ttb_history_v1";
  const listEl = document.getElementById("history-list");
  const emptyEl = document.getElementById("history-empty");

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function speakEnglish(text) {
    if (!text) return;
    const uttr = new SpeechSynthesisUtterance(text);
    uttr.lang = "en-US";
    uttr.rate = 1.0; // ★履歴は常に×1.0固定
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(uttr);
  }

  function render() {
    const history = loadHistory();

    if (!history.length) {
      emptyEl.style.display = "block";
      listEl.innerHTML = "";
      return;
    }

    emptyEl.style.display = "none";
    listEl.innerHTML = "";

    // 古い順で表示（あなたの希望）
    history.forEach((item) => {
      const card = document.createElement("div");
      card.className = `item ${item.speaker === "ja" ? "speaker-ja" : "speaker-en"}`;

      const play = document.createElement("button");
      play.className = "play";
      play.type = "button";
      play.textContent = "🔊";
      play.title = "英語を読み上げ";

      play.addEventListener("click", () => {
        speakEnglish(item.en);
      });

      const jp = document.createElement("div");
      jp.className = "jp";
      jp.textContent = item.jp || "";

      const en = document.createElement("div");
      en.className = "en";
      en.textContent = item.en || "";

      card.appendChild(play);
      card.appendChild(jp);
      card.appendChild(en);
      listEl.appendChild(card);
    });
  }

  render();
})();