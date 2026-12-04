(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const viewport = $('#viewport');
  const video = $('#camera');
  const backgroundCanvas = $('#backgroundCanvas');
  const liveCanvas = $('#liveCutout');
  const backgroundCtx = backgroundCanvas.getContext('2d', { alpha: false });
  const liveCtx = liveCanvas.getContext('2d');
  const layerRoot = $('#layerRoot');
  const welcome = $('#welcome');
  const loading = $('#loading');
  const cameraState = $('#cameraState');
  const layerCount = $('#layerCount');
  const panel = $('#panel');
  const togglePanel = $('#togglePanel');
  const layersEnabled = $('#layersEnabled');
  const anonymize = $('#anonymize');
  const interval = $('#interval');
  const speed = $('#speed');
  const threshold = $('#threshold');

  const state = {
    mode: 'idle',
    running: false,
    processing: false,
    segmenter: null,
    stream: null,
    width: 1280,
    height: 720,
    layers: [],
    nextLayerAt: 0,
    raf: 0,
    demoStart: 0,
    toastTimer: 0
  };

  function setCanvasSize(width, height) {
    if (!width || !height) return;
    state.width = width;
    state.height = height;
    for (const canvas of [backgroundCanvas, liveCanvas]) {
      canvas.width = width;
      canvas.height = height;
    }
    clearLayers();
  }

  function drawCover(ctx, source, width, height, mirror = true) {
    const sourceWidth = source.videoWidth || source.width;
    const sourceHeight = source.videoHeight || source.height;
    if (!sourceWidth || !sourceHeight) return;
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;
    const x = (width - drawWidth) / 2;
    const y = (height - drawHeight) / 2;
    ctx.save();
    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(source, x, y, drawWidth, drawHeight);
    } else {
      ctx.drawImage(source, x, y, drawWidth, drawHeight);
    }
    ctx.restore();
  }

  function drawMask(mask, image) {
    const { width, height } = state;
    backgroundCtx.setTransform(1, 0, 0, 1, 0, 0);
    backgroundCtx.clearRect(0, 0, width, height);
    drawCover(backgroundCtx, image, width, height, true);

    liveCtx.setTransform(1, 0, 0, 1, 0, 0);
    liveCtx.clearRect(0, 0, width, height);
    liveCtx.save();
    drawCover(liveCtx, mask, width, height, true);
    liveCtx.globalCompositeOperation = 'source-in';
    drawCover(liveCtx, image, width, height, true);
    liveCtx.restore();

    softenMaskEdge();
    if (anonymize.checked) drawMosaic();
  }

  function softenMaskEdge() {
    const cut = Number(threshold.value) / 100;
    liveCanvas.style.filter = `contrast(${0.82 + cut * 0.52}) drop-shadow(0 0 1px rgba(255,255,255,.18))`;
  }

  function drawMosaic() {
    const { width, height } = state;
    const regionWidth = width * .24;
    const regionHeight = height * .26;
    const x = (width - regionWidth) / 2;
    const y = height * .08;
    const pixelSize = Math.max(10, Math.round(width / 70));
    const temp = document.createElement('canvas');
    temp.width = Math.max(1, Math.round(regionWidth / pixelSize));
    temp.height = Math.max(1, Math.round(regionHeight / pixelSize));
    const tempCtx = temp.getContext('2d');
    tempCtx.imageSmoothingEnabled = false;
    tempCtx.drawImage(liveCanvas, x, y, regionWidth, regionHeight, 0, 0, temp.width, temp.height);
    liveCtx.save();
    liveCtx.imageSmoothingEnabled = false;
    liveCtx.drawImage(temp, 0, 0, temp.width, temp.height, x, y, regionWidth, regionHeight);
    liveCtx.restore();
  }

  function spawnLayer(now) {
    if (!layersEnabled.checked || state.layers.length >= 12) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'layer-canvas';
    canvas.width = state.width;
    canvas.height = state.height;
    canvas.setAttribute('aria-hidden', 'true');
    const snapshotCtx = canvas.getContext('2d');
    snapshotCtx.drawImage(liveCanvas, 0, 0);
    layerRoot.insertBefore(canvas, layerRoot.firstChild);
    state.layers.unshift({ canvas, bornAt: now });
    updateLayerCount();
  }

  function updateLayers(now) {
    const degreesPerSecond = Number(speed.value);
    const next = [];
    for (const layer of state.layers) {
      const age = (now - layer.bornAt) / 1000;
      const angle = age * degreesPerSecond;
      if (angle >= 180) {
        layer.canvas.remove();
        continue;
      }
      layer.canvas.style.transform = `rotateX(${-angle}deg)`;
      layer.canvas.style.opacity = angle > 165 ? String((180 - angle) / 15) : '1';
      next.push(layer);
    }
    if (next.length !== state.layers.length) updateLayerCount(next.length);
    state.layers = next;
  }

  function updateLayerCount(value = state.layers.length) {
    layerCount.textContent = String(value).padStart(2, '0');
  }

  function clearLayers() {
    state.layers.forEach((layer) => layer.canvas.remove());
    state.layers = [];
    state.nextLayerAt = performance.now();
    updateLayerCount();
  }

  function scheduleLayer(now) {
    if (!layersEnabled.checked) return;
    if (now >= state.nextLayerAt) {
      spawnLayer(now);
      state.nextLayerAt = now + Number(interval.value) * 1000;
    }
  }

  function renderDemo(now) {
    const { width, height } = state;
    const t = (now - state.demoStart) / 1000;
    const sway = Math.sin(t * 1.8);

    const gradient = backgroundCtx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#1d2930');
    gradient.addColorStop(.55, '#111820');
    gradient.addColorStop(1, '#24151a');
    backgroundCtx.fillStyle = gradient;
    backgroundCtx.fillRect(0, 0, width, height);
    backgroundCtx.fillStyle = '#2f3d43';
    backgroundCtx.fillRect(0, height * .72, width, height * .28);
    backgroundCtx.strokeStyle = 'rgba(255,255,255,.07)';
    backgroundCtx.lineWidth = 2;
    for (let x = -height; x < width; x += width / 8) {
      backgroundCtx.beginPath();
      backgroundCtx.moveTo(x, height);
      backgroundCtx.lineTo(x + height * .7, height * .72);
      backgroundCtx.stroke();
    }
    backgroundCtx.fillStyle = 'rgba(255,90,38,.5)';
    backgroundCtx.beginPath();
    backgroundCtx.arc(width * .2, height * .24, height * .06, 0, Math.PI * 2);
    backgroundCtx.fill();

    liveCtx.clearRect(0, 0, width, height);
    liveCtx.save();
    liveCtx.translate(width / 2 + sway * width * .018, height * .56);
    liveCtx.rotate(sway * .025);
    const unit = height / 720;
    liveCtx.fillStyle = '#f1b69a';
    liveCtx.beginPath();
    liveCtx.arc(0, -195 * unit, 58 * unit, 0, Math.PI * 2);
    liveCtx.fill();
    liveCtx.fillStyle = '#262226';
    liveCtx.beginPath();
    liveCtx.arc(0, -214 * unit, 58 * unit, Math.PI, Math.PI * 2);
    liveCtx.fill();
    liveCtx.fillStyle = '#ff5a26';
    liveCtx.beginPath();
    liveCtx.roundRect(-92 * unit, -142 * unit, 184 * unit, 260 * unit, 45 * unit);
    liveCtx.fill();
    liveCtx.strokeStyle = '#ff5a26';
    liveCtx.lineWidth = 38 * unit;
    liveCtx.lineCap = 'round';
    liveCtx.beginPath();
    liveCtx.moveTo(-70 * unit, -105 * unit);
    liveCtx.lineTo((-148 + sway * 18) * unit, 20 * unit);
    liveCtx.moveTo(70 * unit, -105 * unit);
    liveCtx.lineTo((148 - sway * 18) * unit, 20 * unit);
    liveCtx.stroke();
    liveCtx.strokeStyle = '#20232a';
    liveCtx.lineWidth = 46 * unit;
    liveCtx.beginPath();
    liveCtx.moveTo(-48 * unit, 90 * unit);
    liveCtx.lineTo(-64 * unit, 265 * unit);
    liveCtx.moveTo(48 * unit, 90 * unit);
    liveCtx.lineTo(64 * unit, 265 * unit);
    liveCtx.stroke();
    liveCtx.restore();
    if (anonymize.checked) drawMosaic();
  }

  function animationLoop(now) {
    if (!state.running) return;
    if (state.mode === 'demo') renderDemo(now);
    scheduleLayer(now);
    updateLayers(now);
    state.raf = requestAnimationFrame(animationLoop);
  }

  async function cameraLoop() {
    if (!state.running || state.mode !== 'camera') return;
    if (!state.processing && video.readyState >= 2) {
      state.processing = true;
      try {
        await state.segmenter.send({ image: video });
      } catch (error) {
        showToast('人物認識を再試行しています');
      } finally {
        state.processing = false;
      }
    }
    if (state.running && state.mode === 'camera') requestAnimationFrame(cameraLoop);
  }

  async function startCamera() {
    loading.hidden = false;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('このブラウザではカメラを利用できません');
      if (typeof SelfieSegmentation === 'undefined') throw new Error('人物認識モデルを読み込めませんでした');

      state.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      video.srcObject = state.stream;
      await video.play();
      setCanvasSize(video.videoWidth || 1280, video.videoHeight || 720);

      state.segmenter = new SelfieSegmentation({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
      });
      state.segmenter.setOptions({ modelSelection: 1, selfieMode: false });
      state.segmenter.onResults((results) => drawMask(results.segmentationMask, results.image));

      begin('camera');
      cameraLoop();
    } catch (error) {
      console.error(error);
      showToast(`${error.message || 'カメラを起動できませんでした'}。デモモードも利用できます。`, 5000);
    } finally {
      loading.hidden = true;
    }
  }

  function startDemo() {
    setCanvasSize(1280, 720);
    state.demoStart = performance.now();
    begin('demo');
  }

  function begin(mode) {
    cancelAnimationFrame(state.raf);
    state.mode = mode;
    state.running = true;
    state.nextLayerAt = performance.now();
    welcome.classList.add('is-hidden');
    cameraState.className = `camera-state ${mode === 'camera' ? 'live' : 'demo'}`;
    cameraState.querySelector('span').textContent = mode === 'camera' ? 'CAMERA LIVE' : 'DEMO MODE';
    state.raf = requestAnimationFrame(animationLoop);
  }

  function showToast(message, duration = 2800) {
    const toast = $('#toast');
    clearTimeout(state.toastTimer);
    toast.textContent = message;
    toast.classList.add('show');
    state.toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
  }

  function setPanel(open) {
    panel.classList.toggle('is-open', open);
    togglePanel.setAttribute('aria-expanded', String(open));
  }

  $('#startCamera').addEventListener('click', startCamera);
  $('#startDemo').addEventListener('click', startDemo);
  togglePanel.addEventListener('click', () => setPanel(!panel.classList.contains('is-open')));
  $('#closePanel').addEventListener('click', () => setPanel(false));
  $('#clearLayers').addEventListener('click', clearLayers);
  layersEnabled.addEventListener('change', () => {
    if (!layersEnabled.checked) clearLayers();
    else state.nextLayerAt = performance.now();
  });
  interval.addEventListener('input', () => {
    $('#intervalOut').value = `${Number(interval.value).toFixed(2).replace(/0$/, '')} 秒`;
  });
  speed.addEventListener('input', () => { $('#speedOut').value = `${speed.value}°/秒`; });
  threshold.addEventListener('input', () => { $('#thresholdOut').value = `${threshold.value}%`; });
  $('#fullscreen').addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await viewport.requestFullscreen();
      else await document.exitFullscreen();
    } catch { showToast('全画面表示を開始できませんでした'); }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() === 's') setPanel(!panel.classList.contains('is-open'));
    if (event.key === 'Escape') setPanel(false);
  });

  const previewParams = new URLSearchParams(window.location.search);
  if (previewParams.get('demo') === '1') {
    startDemo();
    if (previewParams.get('panel') === '1') setPanel(true);
  }

  window.addEventListener('beforeunload', () => {
    state.running = false;
    state.stream?.getTracks().forEach((track) => track.stop());
    state.segmenter?.close?.();
  });
})();
