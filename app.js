const startBtn = document.getElementById("start");
const stopBtn = document.getElementById("stop");
const copyBtn = document.getElementById("copy");
const downloadBtn = document.getElementById("download");
const clearBtn = document.getElementById("clear");
const statusEl = document.getElementById("status");
const output = document.getElementById("output");

let recog, finalText = "", audioContext, analyser, micStream;

function initWebSpeech() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    statusEl.textContent = " Not supported in this browser.";
    return null;
  }
  const rec = new SpeechRecognition();
  rec.lang = "en-IN"; 
  rec.continuous = true;
  rec.interimResults = true;
  rec.onstart = () => { statusEl.textContent = "🎧 Listening..."; setListeningState(true); };
  rec.onend = () => { 
    if (startBtn.disabled) rec.start(); 
    else { statusEl.textContent = "Stopped."; setListeningState(false); }
  };
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const transcript = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += transcript.trim() + " ";
      else interim += transcript;
    }
    output.textContent = finalText + (interim ? "…" + interim : "");
    const hasText = finalText.trim().length > 0;
    [copyBtn, downloadBtn, clearBtn].forEach(btn => {
      btn.classList.toggle("hidden", !hasText);
    });
  };
  return rec;
}

async function startMicVolume() {
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const source = audioContext.createMediaStreamSource(micStream);
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);
  const dataArray = new Uint8Array(analyser.frequencyBinCount);
  function update() {
    analyser.getByteFrequencyData(dataArray);
    let avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    let norm = avg / 255;
    updateVolume(norm);
    requestAnimationFrame(update);
  }
  update();
}

function stopMicVolume() {
  if (micStream) {
    micStream.getTracks().forEach(track => track.stop());
    micStream = null;
  }
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
}

startBtn.onclick = async () => {
  finalText = "";
  output.textContent = "";
  recog = initWebSpeech();
  if (recog) recog.start();
  await startMicVolume();
  startBtn.disabled = true;
  stopBtn.disabled = false;
  [copyBtn, downloadBtn, clearBtn].forEach(btn => btn.classList.add("hidden"));
};

stopBtn.onclick = () => {
  if (recog) recog.stop();
  stopMicVolume();
  startBtn.disabled = false;
  stopBtn.disabled = true;
};

copyBtn.onclick = async () => {
  await navigator.clipboard.writeText(finalText);
  statusEl.textContent = " Copied!";
  setTimeout(() => { statusEl.textContent = "🎧 Listening..."; }, 2000);
};

downloadBtn.onclick = () => {
  const blob = new Blob([finalText], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `transcript_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

clearBtn.onclick = () => {
  finalText = "";
  output.textContent = "";
  [copyBtn, downloadBtn, clearBtn].forEach(btn => btn.classList.add("hidden"));
};
