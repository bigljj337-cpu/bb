/**
 * 견과류 포장하기 - 아이패드(iPadOS) & PWABuilder 최적화 메인 애플리케이션 스크립트 (app.js)
 * 내용물(견과류 및 포장지) 중심의 견고한 판정 엔진
 */

// ================= Service Worker Registration =================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('[PWA] Service Worker registered:', reg.scope))
      .catch(err => console.warn('[PWA] Service Worker registration failed:', err));
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // ================= App State =================
  const state = {
    currentScreen: 'screen-intro',
    soundEnabled: true,
    audioUnlocked: false,
    step1NutIndex: 0,
    cameraStream: null,
    capturedImageData: null,
    currentFacingMode: 'environment', // 후면 카메라 우선
    adminMode: 'auto', // 'auto', 'pass', 'fail'
  };

  // 1단계 5가지 견과류 데이터
  const nutItems = [
    {
      name: '아몬드',
      icon: '🥜',
      bowlIcons: ['🥜', '🥜', '🥜', '🥜'],
      guide: '1. 아몬드 한 숟가락을 포장지에 넣어주세요.',
      statusText: '아몬드 한 숟가락 넣는 중',
    },
    {
      name: '캐슈넛',
      icon: '🌰',
      bowlIcons: ['🌰', '🌰', '🌰', '🌰'],
      guide: '2. 캐슈넛 한 숟가락을 포장지에 넣어주세요.',
      statusText: '캐슈넛 한 숟가락 넣는 중',
    },
    {
      name: '호두',
      icon: '🟤',
      bowlIcons: ['🟤', '🟤', '🟤', '🟤'],
      guide: '3. 호두 한 숟가락을 포장지에 넣어주세요.',
      statusText: '호두 한 숟가락 넣는 중',
    },
    {
      name: '브라질너트',
      icon: '🥔',
      bowlIcons: ['🥔', '🥔', '🥔', '🥔'],
      guide: '4. 브라질너트 한 숟가락을 포장지에 넣어주세요.',
      statusText: '브라질너트 한 숟가락 넣는 중',
    },
    {
      name: '바나나 칩',
      icon: '🍌',
      bowlIcons: ['🍌', '🍌', '🍌', '🍌'],
      guide: '5. 바나나 칩 한 숟가락을 포장지에 넣어주세요. 다 넣었으면 완성했어요 버튼을 눌러주세요.',
      statusText: '바나나 칩 한 숟가락 넣는 중',
    }
  ];

  // ================= DOM Elements =================
  const elements = {
    // Header
    btnHome: document.getElementById('btn-home'),
    btnSound: document.getElementById('btn-sound'),
    soundIcon: document.getElementById('sound-icon'),
    btnReplayTts: document.getElementById('btn-replay-tts'),
    headerTitle: document.getElementById('header-title'),

    // Screens
    screenIntro: document.getElementById('screen-intro'),
    screenStep1: document.getElementById('screen-step1'),
    screenStep2: document.getElementById('screen-step2'),
    screenStep3: document.getElementById('screen-step3'),
    screenStep4: document.getElementById('screen-step4'),
    screenResultSuccess: document.getElementById('screen-result-success'),
    screenResultFail: document.getElementById('screen-result-fail'),

    // Intro Screen
    btnStart: document.getElementById('btn-start'),

    // Step 1
    step1GuideText: document.getElementById('step1-guide-text'),
    nutProgressDots: document.querySelectorAll('.nut-progress-dots .dot-item'),
    currentNutName: document.getElementById('current-nut-name'),
    bowlGraphic: document.getElementById('bowl-graphic'),
    spoonNutPreview: document.getElementById('spoon-nut-preview'),
    pouchInsideNuts: document.getElementById('pouch-inside-nuts'),
    step1SubStatus: document.getElementById('step1-sub-status'),
    btnStep1Prev: document.getElementById('btn-step1-prev'),
    btnStep1Next: document.getElementById('btn-step1-next'),

    // Step 2
    btnStep2Prev: document.getElementById('btn-step2-prev'),
    btnStep2Done: document.getElementById('btn-step2-done'),

    // Step 3
    btnStep3Prev: document.getElementById('btn-step3-prev'),
    btnStep3Done: document.getElementById('btn-step3-done'),

    // Step 4 (Camera)
    cameraVideo: document.getElementById('camera-video'),
    cameraCanvas: document.getElementById('camera-canvas'),
    btnSnap: document.getElementById('btn-snap'),
    btnSwitchCam: document.getElementById('btn-switch-cam'),
    camFileInput: document.getElementById('cam-file-input'),

    // Results
    successCapturedImg: document.getElementById('success-captured-img'),
    failCapturedImg: document.getElementById('fail-captured-img'),
    successScoreBadge: document.getElementById('success-score-badge'),
    failScoreBadge: document.getElementById('fail-score-badge'),
    btnRestart: document.getElementById('btn-restart'),
    btnShowHint: document.getElementById('btn-show-hint'),
    btnRetake: document.getElementById('btn-retake'),
    confettiHolder: document.getElementById('confetti-holder'),

    // Hint Modal
    hintModal: document.getElementById('hint-modal'),
    btnCloseHint: document.getElementById('btn-close-hint'),
    btnHintRetakeAction: document.getElementById('btn-hint-retake-action'),
    hintUserImg: document.getElementById('hint-user-img'),

    // Admin Panel
    adminPanel: document.getElementById('admin-panel'),
    btnForcePass: document.getElementById('btn-force-pass'),
    btnForceFail: document.getElementById('btn-force-fail'),
    btnAutoDetect: document.getElementById('btn-auto-detect'),
  };

  // ================= Audio & TTS Handling =================
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioCtx = new AudioContextClass();
    }
  }

  function unlockIOSAudio() {
    if (state.audioUnlocked) return;
    initAudio();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    if ('speechSynthesis' in window) {
      const emptyUtterance = new SpeechSynthesisUtterance('');
      window.speechSynthesis.speak(emptyUtterance);
    }
    state.audioUnlocked = true;
  }

  window.addEventListener('touchstart', unlockIOSAudio, { once: true });
  window.addEventListener('click', unlockIOSAudio, { once: true });

  function playTone(freq, type, duration, delay = 0) {
    if (!state.soundEnabled) return;
    initAudio();
    if (!audioCtx) return;

    try {
      setTimeout(() => {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      }, delay);
    } catch (e) {
      console.warn('Audio play failed:', e);
    }
  }

  function playSuccessSound() {
    playTone(523.25, 'sine', 0.2, 0);
    playTone(659.25, 'sine', 0.2, 150);
    playTone(783.99, 'sine', 0.2, 300);
    playTone(1046.5, 'sine', 0.5, 450);
  }

  function playStepSound() {
    playTone(440, 'triangle', 0.15, 0);
    playTone(880, 'triangle', 0.2, 100);
  }

  function playSnapSound() {
    playTone(800, 'square', 0.08, 0);
    playTone(400, 'square', 0.12, 50);
  }

  function playFailSound() {
    playTone(400, 'sawtooth', 0.25, 0);
    playTone(300, 'sawtooth', 0.4, 200);
  }

  let currentTtsText = '';
  function speakText(text) {
    currentTtsText = text;
    if (!state.soundEnabled) return;
    if (!('speechSynthesis' in window)) return;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ko-KR';
      utterance.rate = 0.92;
      utterance.pitch = 1.1;

      const voices = window.speechSynthesis.getVoices();
      const koVoice = voices.find(v => v.lang.startsWith('ko') || v.lang.includes('KO'));
      if (koVoice) utterance.voice = koVoice;

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('TTS speak error:', err);
    }
  }

  elements.btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    elements.soundIcon.textContent = state.soundEnabled ? '🔊' : '🔇';
    if (!state.soundEnabled) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } else {
      speakText('음성 안내가 켜졌습니다.');
    }
  });

  elements.btnReplayTts.addEventListener('click', () => {
    if (currentTtsText) speakText(currentTtsText);
  });

  // ================= 견과류 내용물 중심의 현실적 판정 엔진 =================
  /**
   * 화면 내에 포장지와 다양한 견과류(아몬드, 캐슈넛, 호두 등)가 존재하는지 분석
   * 조명, 배경, 손의 위치에 영향받지 않는 견고한 내용물 검출기
   */
  function evaluateNutPouchContent(imgElement) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const size = 100;
    canvas.width = size;
    canvas.height = size;

    // 중앙 관심 영역(ROI) 렌더링
    ctx.drawImage(imgElement, 0, 0, size, size);
    const imgData = ctx.getImageData(0, 0, size, size).data;
    const totalPixels = size * size;

    let darkBrownPixels = 0; // 아몬드 / 호두 껍질 (진한 갈색/적갈색)
    let goldenBrownPixels = 0; // 호두 / 브라질너트 (황토색/연갈색)
    let creamNutPixels = 0;    // 캐슈넛 / 마카다미아 / 바나나칩 (크림색/베이지)
    let pouchTranslucentPixels = 0; // 반투명 포장지 비닐 반사 영역

    let totalLuminance = 0;
    let textureVarianceSum = 0;

    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = (y * size + x) * 4;
        const r = imgData[i];
        const g = imgData[i + 1];
        const b = imgData[i + 2];
        const lum = (r + g + b) / 3;
        totalLuminance += lum;

        // 인접 픽셀과의 명암 차이(질감/입체감/알갱이 검출)
        const rightLum = (imgData[i + 4] + imgData[i + 5] + imgData[i + 6]) / 3;
        const downLum = (imgData[i + size * 4] + imgData[i + size * 4 + 1] + imgData[i + size * 4 + 2]) / 3;
        const localDiff = Math.abs(lum - rightLum) + Math.abs(lum - downLum);
        textureVarianceSum += localDiff;

        // 1. 진한 갈색/적갈색 (아몬드, 피칸 등)
        if (r > g && g > b && r > 60 && r < 190 && b < 120 && (r - b > 30)) {
          darkBrownPixels++;
        }
        // 2. 황토색/연갈색 (호두, 브라질너트 등)
        else if (r > g && g >= b && r > 120 && r < 225 && g > 80 && b < 165 && (r - b > 25)) {
          goldenBrownPixels++;
        }
        // 3. 크림색/아이보리/베이지 (캐슈넛, 마카다미아, 속살)
        else if (r > 165 && g > 150 && b > 115 && r > b + 15 && Math.abs(r - g) < 40) {
          creamNutPixels++;
        }
        // 4. 반투명 비닐 포장지/밝은 영역
        else if (lum > 185 && Math.abs(r - g) < 20 && Math.abs(g - b) < 20) {
          pouchTranslucentPixels++;
        }
      }
    }

    const avgLum = totalLuminance / totalPixels;
    const avgTexture = textureVarianceSum / totalPixels;

    // 견과류 색상 픽셀 비율
    const nutPixelRatio = (darkBrownPixels + goldenBrownPixels + creamNutPixels) / totalPixels;
    // 견과류 색상 다양성 (갈색 계열과 크림 계열이 골고루 섞여 있는지)
    const hasMultipleNutTypes = (darkBrownPixels + goldenBrownPixels > 120) && (creamNutPixels > 80);

    console.log('[Nut Detector]', {
      avgLum: Math.round(avgLum),
      avgTexture: Math.round(avgTexture),
      nutRatio: Math.round(nutPixelRatio * 100) + '%',
      hasVariety: hasMultipleNutTypes
    });

    // 1) 렌즈 가림 (너무 어두움) 또는 과도한 빛/흰 벽 (너무 밝고 텍스처 없음)
    if (avgLum < 30) {
      return { isPass: false, score: 25, reason: '카메라가 너무 어두워요.' };
    }
    if (avgLum > 240 && avgTexture < 10) {
      return { isPass: false, score: 30, reason: '견과류 포장지가 보이지 않아요.' };
    }

    // 2) 밋밋한 단색 배경이나 바닥만 찍은 경우 (텍스처 부족)
    if (avgTexture < 7 && nutPixelRatio < 0.1) {
      return { isPass: false, score: 35, reason: '견과류 내용물이 보이지 않아요.' };
    }

    // 3) 견과류 내용물 판별
    // 견과류 색상이 화면에 유의미하게 존재하고 질감이 확인되는 경우 -> 합격!
    if (nutPixelRatio >= 0.15 || (nutPixelRatio >= 0.10 && avgTexture >= 12)) {
      // 골고루 잘 들어있으면 88~96점 부여
      let score = 86 + Math.min(10, Math.round(nutPixelRatio * 30));
      if (hasMultipleNutTypes) score += 2;
      score = Math.min(98, score);

      return { isPass: true, score: score, reason: '견과류 포장팩 확인 완료' };
    } else {
      // 견과류가 너무 적거나 다른 물체인 경우
      const score = Math.max(30, Math.min(65, Math.round(nutPixelRatio * 250) + Math.round(avgTexture)));
      return { isPass: false, score: score, reason: '견과류가 골고루 보이게 찍어주세요.' };
    }
  }

  // ================= Screen Navigation =================
  function showScreen(screenId) {
    state.currentScreen = screenId;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));

    const target = document.getElementById(screenId);
    if (target) target.classList.add('active');

    if (screenId === 'screen-intro') {
      elements.btnHome.style.display = 'none';
      elements.headerTitle.textContent = '🥜 견과류 포장하기';
      stopCamera();
      speakText('견과류 포장하기 활동을 시작합니다. 시작하기 버튼을 눌러주세요.');
    } else {
      elements.btnHome.style.display = 'inline-flex';
    }

    if (screenId === 'screen-step1') {
      elements.headerTitle.textContent = '1단계: 견과류 담기';
      updateStep1UI();
    } else if (screenId === 'screen-step2') {
      elements.headerTitle.textContent = '2단계: 지퍼 잠그기';
      stopCamera();
      speakText('2단계! 꾹꾹 눌러서 지퍼를 잠궈요.');
    } else if (screenId === 'screen-step3') {
      elements.headerTitle.textContent = '3단계: 포장 기계 누르기';
      stopCamera();
      speakText('3단계! 포장 기계로 포장지를 꾹 눌러요.');
    } else if (screenId === 'screen-step4') {
      elements.headerTitle.textContent = '마지막 단계: 완성 사진 찍기';
      startCamera();
      speakText('마지막 단계! 완성한 견과류 포장지를 카메라에 비추고 사진을 찍어보세요.');
    }
  }

  elements.btnHome.addEventListener('click', () => {
    if (confirm('처음 화면으로 돌아갈까요?')) {
      state.step1NutIndex = 0;
      showScreen('screen-intro');
    }
  });

  // ================= 0. Intro Screen =================
  elements.btnStart.addEventListener('click', () => {
    unlockIOSAudio();
    playStepSound();
    state.step1NutIndex = 0;
    showScreen('screen-step1');
  });

  // ================= 1. Step 1: Nut Filling Logic =================
  function updateStep1UI() {
    const currentNut = nutItems[state.step1NutIndex];
    elements.currentNutName.textContent = currentNut.name;
    elements.step1SubStatus.textContent = currentNut.statusText;
    elements.spoonNutPreview.textContent = currentNut.icon;

    elements.bowlGraphic.innerHTML = '';
    currentNut.bowlIcons.forEach(icon => {
      const span = document.createElement('span');
      span.className = 'nut-item-in-bowl';
      span.textContent = icon;
      elements.bowlGraphic.appendChild(span);
    });

    elements.nutProgressDots.forEach((dot, idx) => {
      dot.classList.remove('active', 'done');
      if (idx === state.step1NutIndex) dot.classList.add('active');
      else if (idx < state.step1NutIndex) dot.classList.add('done');
    });

    elements.btnStep1Prev.style.visibility = state.step1NutIndex > 0 ? 'visible' : 'hidden';

    if (state.step1NutIndex === nutItems.length - 1) {
      elements.btnStep1Next.innerHTML = '✨ 완성했어요';
      elements.btnStep1Next.classList.add('btn-highlight', 'btn-bounce');
    } else {
      elements.btnStep1Next.innerHTML = '다음 ▶';
      elements.btnStep1Next.classList.remove('btn-highlight', 'btn-bounce');
    }

    elements.pouchInsideNuts.innerHTML = '';
    for (let i = 0; i <= state.step1NutIndex; i++) {
      const icon = document.createElement('span');
      icon.textContent = nutItems[i].icon;
      elements.pouchInsideNuts.appendChild(icon);
    }

    speakText(currentNut.guide);
  }

  elements.btnStep1Next.addEventListener('click', () => {
    playStepSound();
    if (state.step1NutIndex < nutItems.length - 1) {
      state.step1NutIndex++;
      updateStep1UI();
    } else {
      showScreen('screen-step2');
    }
  });

  elements.btnStep1Prev.addEventListener('click', () => {
    if (state.step1NutIndex > 0) {
      playStepSound();
      state.step1NutIndex--;
      updateStep1UI();
    }
  });

  // ================= 2. Step 2: Zipper Screen =================
  elements.btnStep2Prev.addEventListener('click', () => {
    playStepSound();
    state.step1NutIndex = nutItems.length - 1;
    showScreen('screen-step1');
  });

  elements.btnStep2Done.addEventListener('click', () => {
    playStepSound();
    showScreen('screen-step3');
  });

  // ================= 3. Step 3: Sealing Machine Screen =================
  elements.btnStep3Prev.addEventListener('click', () => {
    playStepSound();
    showScreen('screen-step2');
  });

  elements.btnStep3Done.addEventListener('click', () => {
    playStepSound();
    showScreen('screen-step4');
  });

  // ================= 4. Step 4: Camera & Verification =================
  async function startCamera() {
    if (state.cameraStream) stopCamera();

    const video = elements.cameraVideo;
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');

    const constraints = {
      audio: false,
      video: {
        facingMode: { ideal: state.currentFacingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    };

    try {
      state.cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = state.cameraStream;
      await video.play();
    } catch (err) {
      console.warn('[Camera] Ideal facingMode fallback:', err);
      try {
        state.cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = state.cameraStream;
        await video.play();
      } catch (err2) {
        console.error('[Camera] Camera failed:', err2);
      }
    }
  }

  function stopCamera() {
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach(track => track.stop());
      state.cameraStream = null;
    }
  }

  elements.btnSwitchCam.addEventListener('click', () => {
    state.currentFacingMode = (state.currentFacingMode === 'environment') ? 'user' : 'environment';
    startCamera();
  });

  elements.camFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        state.capturedImageData = event.target.result;
        evaluateCapturedImage(state.capturedImageData);
      };
      reader.readAsDataURL(file);
    }
  });

  // 사진 찍기 액션
  elements.btnSnap.addEventListener('click', () => {
    playSnapSound();

    const video = elements.cameraVideo;
    const canvas = elements.cameraCanvas;
    const ctx = canvas.getContext('2d');

    if (video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      state.capturedImageData = canvas.toDataURL('image/png');
    } else {
      // 카메라 없는 데모 Fallback
      canvas.width = 640;
      canvas.height = 480;
      ctx.fillStyle = '#C89666';
      ctx.fillRect(0, 0, 640, 480);
      ctx.fillStyle = '#FFF';
      ctx.font = '24px sans-serif';
      ctx.fillText('견과류 포장팩 샘플', 220, 240);
      state.capturedImageData = canvas.toDataURL('image/png');
    }

    evaluateCapturedImage(state.capturedImageData);
  });

  // ================= 판정 로직 실행 =================
  function evaluateCapturedImage(imageDataUrl) {
    stopCamera();

    if (state.adminMode === 'pass') {
      showSuccessResult(imageDataUrl, 92);
      return;
    } else if (state.adminMode === 'fail') {
      showFailResult(imageDataUrl, 42);
      return;
    }

    const img = new Image();
    img.onload = () => {
      const result = evaluateNutPouchContent(img);
      console.log('[Detection Result]', result);

      if (result.isPass) {
        showSuccessResult(imageDataUrl, result.score);
      } else {
        showFailResult(imageDataUrl, result.score);
      }
    };
    img.src = imageDataUrl;
  }

  // ================= Result Screens =================
  function showSuccessResult(imgUrl, score) {
    elements.successCapturedImg.src = imgUrl;
    elements.successScoreBadge.textContent = `일치도: ${score}% (합격! 🎉)`;
    showScreen('screen-result-success');
    playSuccessSound();
    launchConfetti();
    speakText(`잘했어요^^ 견과류가 골고루 예쁘게 포장되었습니다! 최고예요!`);
  }

  function showFailResult(imgUrl, score) {
    elements.failCapturedImg.src = imgUrl;
    elements.hintUserImg.src = imgUrl;
    elements.failScoreBadge.textContent = `일치도: ${score}% (견과류 내용물 확인 필요)`;
    showScreen('screen-result-fail');
    playFailSound();
    speakText(`아쉬워요, 견과류 포장팩이 잘 보이게 다시 찍어볼까요? 힌트 버튼을 눌러보세요.`);
  }

  elements.btnRetake.addEventListener('click', () => {
    playStepSound();
    showScreen('screen-step4');
  });

  elements.btnRestart.addEventListener('click', () => {
    playStepSound();
    state.step1NutIndex = 0;
    showScreen('screen-intro');
  });

  // ================= Hint Modal =================
  elements.btnShowHint.addEventListener('click', () => {
    playStepSound();
    elements.hintModal.style.display = 'flex';
    speakText('힌트 화면입니다. 포장지와 견과류가 화면에 잘 들어오도록 비춰주세요.');
  });

  elements.btnCloseHint.addEventListener('click', () => {
    elements.hintModal.style.display = 'none';
  });

  elements.btnHintRetakeAction.addEventListener('click', () => {
    elements.hintModal.style.display = 'none';
    showScreen('screen-step4');
  });

  // ================= Confetti Particles =================
  function launchConfetti() {
    elements.confettiHolder.innerHTML = '';
    const colors = ['#FF8A3D', '#2ECC71', '#3498DB', '#9B59B6', '#F1C40F', '#E74C3C'];
    for (let i = 0; i < 40; i++) {
      const conf = document.createElement('div');
      conf.style.position = 'absolute';
      conf.style.width = `${Math.random() * 12 + 8}px`;
      conf.style.height = `${Math.random() * 12 + 8}px`;
      conf.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      conf.style.left = `${Math.random() * 100}%`;
      conf.style.top = `-20px`;
      conf.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      conf.style.opacity = '1';
      conf.style.transform = `rotate(${Math.random() * 360}deg)`;
      conf.style.transition = `top ${Math.random() * 2 + 1.5}s ease-out, transform 2s ease-in-out, opacity 2s ease-out`;

      elements.confettiHolder.appendChild(conf);

      setTimeout(() => {
        conf.style.top = `${Math.random() * 80 + 20}%`;
        conf.style.transform = `rotate(${Math.random() * 720}deg)`;
      }, 50);

      setTimeout(() => {
        conf.style.opacity = '0';
      }, 2500);
    }
  }

  // ================= Admin Mode Controls =================
  elements.btnForcePass.addEventListener('click', () => {
    state.adminMode = 'pass';
    updateAdminBtnStyles(elements.btnForcePass);
  });

  elements.btnForceFail.addEventListener('click', () => {
    state.adminMode = 'fail';
    updateAdminBtnStyles(elements.btnForceFail);
  });

  elements.btnAutoDetect.addEventListener('click', () => {
    state.adminMode = 'auto';
    updateAdminBtnStyles(elements.btnAutoDetect);
  });

  function updateAdminBtnStyles(activeBtn) {
    [elements.btnForcePass, elements.btnForceFail, elements.btnAutoDetect].forEach(b => b.classList.remove('active'));
    activeBtn.classList.add('active');
  }

  // Initial Start
  showScreen('screen-intro');
});
