// ==========================================
// 1. ここにGemini APIキーを入れてください
// ==========================================
const API_KEY = 'AIzaSyDVv86DziXDZ9AmDjYY537Atb9tagRr8Bw'; 

// 要素の取得
const btnJa = document.getElementById('btn-ja');
const btnEn = document.getElementById('btn-en');
const outputJa = document.getElementById('output-ja');
const outputEn = document.getElementById('output-en');
const statusJa = document.getElementById('status-ja');
const statusEn = document.getElementById('status-en');
const relationshipSlider = document.getElementById('relationship');

// SpeechRecognitionの準備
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
    // スライダーの値を取得 (1:Formal -> 5:Casual)
    const relValue = relationshipSlider.value;
    let toneInstruction = "";
    
    if (targetLang === 'en') {
        // 日本語 -> 英語の場合、スライダーに応じてトーンを変える
        if (relValue <= 2) toneInstruction = "very polite and formal.";
        else if (relValue == 3) toneInstruction = "neutral and friendly.";
        else toneInstruction = "very casual, slangy, like close friends.";
        
        var prompt = `Translate the following Japanese text to English. 
        Context: Face-to-face conversation.
        Relationship tone: ${toneInstruction}
        Text: "${text}"
        Output only the translated text.`;
    } else {
        // 英語 -> 日本語の場合
        var prompt = `Translate the following English text to Japanese.
        Context: Casual conversation.
        Text: "${text}"
        Output only the translated text.`;
    }

    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });
        
        const data = await response.json();
        const translatedText = data.candidates[0].content.parts[0].text;
        return translatedText;
    } catch (error) {
        console.error("API Error:", error);
        return "Error: Translation failed.";
    }
}

// --- 音声認識のセットアップ関数 ---
function setupRecognition(btn, lang, statusEl, outputEl, isHost) {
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
        statusEl.innerText = isHost ? "ボタンを押して話す" : "Push button & Speak";
    };

    recognition.onresult = async (event) => {
        const transcript = event.results[0][0].transcript;
        
        // 認識中の表示（一旦そのまま表示）
        if(isHost) {
            outputJa.innerText = transcript + " (Translating...)";
        } else {
            outputEn.innerText = transcript + " (Translating...)";
        }

        // 翻訳実行
        let translated = "";
        if (isHost) {
            // 日->英
            translated = await translateWithGemini(transcript, 'ja', 'en');
            outputEn.innerText = translated; // 相手側の画面に表示
            speak(translated, 'en-US');      // 英語で読み上げ
        } else {
            // 英->日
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
setupRecognition(btnJa, 'ja-JP', statusJa, outputJa, true);
setupRecognition(btnEn, 'en-US', statusEn, outputEn, false);
