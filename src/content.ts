import * as faceapi from '@vladmandic/face-api';
import type * as tfType from '@tensorflow/tfjs';
import { getStrings, normalizeLanguage } from './i18n';
import {
  createEmptyCounts,
  DEFAULT_SETTINGS,
  EXPRESSION_STYLE,
  getExpressionMeta,
  type ExpressionKey,
  type ExtensionSettings,
  type StatsSnapshot,
  type TimelineEntry,
} from './shared';

const tf = faceapi.tf as unknown as typeof tfType;

let settings: ExtensionSettings = { ...DEFAULT_SETTINGS };
let modelsReady = false;
let modelsLoading = false;
let ageGenderLoaded = false;
let activeBackend = 'webgl';

let currentVideo: HTMLVideoElement | null = null;
let overlayCanvas: HTMLCanvasElement | null = null;
let overlayCtx: CanvasRenderingContext2D | null = null;
let hudEl: HTMLDivElement | null = null;
let resizeObserver: ResizeObserver | null = null;
let loopTimer: number | null = null;
let busyFrame = false;

// Offscreen 2D canvas so TF.js reads reliable pixel data instead of raw <video> WebGL texture
const workCanvas = document.createElement('canvas');
const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

let lastVideoUrl = location.href;
let lastAnalyzedTime = -1;
let framesAnalyzed = 0;
let lastLatencyMs = 0;
let lastError = '';
let totalDetections = 0;
let counts = createEmptyCounts();
let currentFaces: StatsSnapshot['currentFaces'] = [];
let timeline: TimelineEntry[] = [];
let lastTimelinePush = 0;

// Temporal smoothing (anti-flicker) state for calm transitions
const SMOOTH_WINDOW = 6;
const expressionHistory: Array<Record<ExpressionKey, number>> = [];
let stabilizedEmotion: ExpressionKey | null = null;
let stabilizedConfidence = 0;
let stabilizedAt = 0;
let lastFaceSeenAt = 0;
let lastSpokenAt = 0;
let lastSpokenEmotion: ExpressionKey | null = null;

function stabilizeExpression(rawScores: Record<ExpressionKey, number>): {
  emotion: ExpressionKey;
  confidence: number;
} {
  expressionHistory.push(rawScores);
  if (expressionHistory.length > SMOOTH_WINDOW) {
    expressionHistory.shift();
  }

  const keys = Object.keys(EXPRESSION_STYLE) as ExpressionKey[];
  const avg = createEmptyCounts();
  for (const frameScores of expressionHistory) {
    for (const k of keys) {
      avg[k] += frameScores[k] || 0;
    }
  }
  const len = expressionHistory.length || 1;
  let bestKey: ExpressionKey = 'neutral';
  let bestVal = -1;
  for (const k of keys) {
    avg[k] /= len;
    if (avg[k] > bestVal) {
      bestVal = avg[k];
      bestKey = k;
    }
  }

  const now = Date.now();
  if (!stabilizedEmotion) {
    stabilizedEmotion = bestKey;
    stabilizedConfidence = bestVal;
    stabilizedAt = now;
  } else if (bestKey !== stabilizedEmotion) {
    const currentVal = avg[stabilizedEmotion] || 0;
    const heldLongEnough = now - stabilizedAt >= 1000;
    const clearMargin = bestVal - currentVal >= 0.08;
    if (heldLongEnough && (clearMargin || currentVal < 0.25)) {
      stabilizedEmotion = bestKey;
      stabilizedConfidence = bestVal;
      stabilizedAt = now;
    } else {
      stabilizedConfidence = currentVal;
    }
  } else {
    stabilizedConfidence = bestVal;
  }

  return { emotion: stabilizedEmotion, confidence: stabilizedConfidence };
}

function speakCalmEmotion(emotion: ExpressionKey): void {
  if (!settings.calmMode || !settings.calmVoice || !('speechSynthesis' in window)) return;
  const now = Date.now();
  if (emotion === lastSpokenEmotion && now - lastSpokenAt < 8000) return;
  if (now - lastSpokenAt < 3800) return;

  lastSpokenEmotion = emotion;
  lastSpokenAt = now;

  try {
    window.speechSynthesis.cancel();
    const t = getStrings(settings.language);
    const meta = getExpressionMeta(emotion, settings.language);
    const utter = new SpeechSynthesisUtterance(meta.label);
    utter.lang = t.speechLang;
    utter.rate = 0.88;
    utter.pitch = 1.0;
    utter.volume = 0.7;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

async function loadSettings(): Promise<void> {
  try {
    const res = await chrome.storage.local.get('ytExprSettings');
    const raw = res.ytExprSettings as Partial<ExtensionSettings> | undefined;
    if (raw) {
      settings = {
        ...DEFAULT_SETTINGS,
        ...raw,
        language: normalizeLanguage(raw.language ?? DEFAULT_SETTINGS.language),
      };
    }
  } catch {
    // Fallback to defaults
  }
}

async function applyBackend(preferred: 'webgl' | 'cpu'): Promise<void> {
  try {
    await tf.setBackend(preferred);
    await tf.ready();
  } catch {
    await tf.setBackend('cpu');
    await tf.ready();
  }
  activeBackend = tf.getBackend() || 'cpu';
}

async function initModels(): Promise<void> {
  if (modelsReady || modelsLoading) return;
  modelsLoading = true;
  lastError = '';
  try {
    await applyBackend(settings.backend);

    const modelBase = chrome.runtime.getURL('models');
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(modelBase),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(modelBase),
      faceapi.nets.faceExpressionNet.loadFromUri(modelBase),
    ]);

    if (settings.showAgeGender && !ageGenderLoaded) {
      await faceapi.nets.ageGenderNet.loadFromUri(modelBase);
      ageGenderLoaded = true;
    }

    modelsReady = true;
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    console.error('[YouTube Expressions AI] Failed to load models:', err);
  } finally {
    modelsLoading = false;
  }
}

async function ensureAgeGenderLoaded(): Promise<void> {
  if (ageGenderLoaded) return;
  const modelBase = chrome.runtime.getURL('models');
  await faceapi.nets.ageGenderNet.loadFromUri(modelBase);
  ageGenderLoaded = true;
}

function findPrimaryVideo(): HTMLVideoElement | null {
  const candidates = Array.from(
    document.querySelectorAll<HTMLVideoElement>(
      'video.html5-main-video, #movie_player video, ytd-reel-video-renderer[is-active] video, video'
    )
  );
  if (!candidates.length) return null;

  const scored = candidates
    .map((v) => {
      const r = v.getBoundingClientRect();
      const area = r.width * r.height;
      const inView = r.width > 120 && r.height > 120 && r.bottom > 0 && r.right > 0;
      const ready = v.readyState >= 2 && v.videoWidth > 0;
      const playing = !v.paused && !v.ended;
      const score =
        (playing ? 1_000_000 : 0) +
        (ready ? 100_000 : 0) +
        (inView ? 10_000 : 0) +
        area;
      return { v, score, inView, ready };
    })
    .filter((x) => x.inView && x.ready)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.v || null;
}

function syncCanvasPosition(): void {
  if (!currentVideo || !overlayCanvas) return;
  const video = currentVideo;
  const parent = video.parentElement;
  if (!parent) return;

  if (getComputedStyle(parent).position === 'static') {
    parent.style.position = 'relative';
  }

  overlayCanvas.style.left = video.style.left || `${video.offsetLeft}px`;
  overlayCanvas.style.top = video.style.top || `${video.offsetTop}px`;
  overlayCanvas.style.width = video.style.width || `${video.offsetWidth}px`;
  overlayCanvas.style.height = video.style.height || `${video.offsetHeight}px`;

  if (video.videoWidth > 0 && video.videoHeight > 0) {
    if (
      overlayCanvas.width !== video.videoWidth ||
      overlayCanvas.height !== video.videoHeight
    ) {
      overlayCanvas.width = video.videoWidth;
      overlayCanvas.height = video.videoHeight;
    }
  }
}

function applyHUDLabels(el: HTMLDivElement): void {
  const t = getStrings(settings.language);
  const titleEl = el.querySelector('#yt-expr-hud-title');
  if (titleEl) {
    titleEl.textContent = settings.calmMode ? t.hudTitleCalm : t.hudTitleDetailed;
  }
  const modeBtn = el.querySelector('[data-act="calm"]') as HTMLButtonElement | null;
  if (modeBtn) {
    modeBtn.textContent = settings.calmMode ? t.hudToggleToDetailed : t.hudToggleToCalm;
    modeBtn.title = t.hudToggleTitle;
  }
  const resetBtn = el.querySelector('[data-act="reset"]') as HTMLButtonElement | null;
  if (resetBtn) {
    resetBtn.textContent = t.resetBtn;
    resetBtn.title = t.hudResetTitle;
    resetBtn.style.display = settings.calmMode ? 'none' : 'inline-block';
  }
  const collapseBtn = el.querySelector('[data-act="collapse"]') as HTMLButtonElement | null;
  if (collapseBtn) {
    collapseBtn.title = t.hudCollapseTitle;
  }
}

function ensureHUD(video: HTMLVideoElement): void {
  const player =
    video.closest('#movie_player') ||
    video.closest('ytd-player') ||
    video.parentElement;
  if (!player) return;

  if (hudEl && hudEl.isConnected && hudEl.parentElement === player) {
    hudEl.classList.toggle('calm', settings.calmMode);
    hudEl.style.display = settings.showHud && settings.enabled ? 'block' : 'none';
    applyHUDLabels(hudEl);
    return;
  }

  const t = getStrings(settings.language);
  hudEl?.remove();
  hudEl = document.createElement('div');
  hudEl.className = settings.calmMode ? 'yt-expr-hud calm' : 'yt-expr-hud';
  hudEl.innerHTML = `
    <div class="yt-expr-hud-header">
      <span id="yt-expr-hud-title"></span>
      <div class="yt-expr-hud-actions">
        <button class="yt-expr-btn" data-act="calm"></button>
        <button class="yt-expr-btn" data-act="reset"></button>
        <button class="yt-expr-btn" data-act="collapse">–</button>
      </div>
    </div>
    <div class="yt-expr-hud-body">
      <div class="yt-expr-status" id="yt-expr-hud-status">${t.hudInitializing}</div>
      <div id="yt-expr-hud-bars"></div>
    </div>
  `;
  applyHUDLabels(hudEl);

  hudEl.querySelector('[data-act="calm"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    settings.calmMode = !settings.calmMode;
    void chrome.storage.local.set({ ytExprSettings: settings });
    if (currentVideo) ensureHUD(currentVideo);
    updateHUD();
  });
  hudEl.querySelector('[data-act="reset"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    resetStats();
  });
  hudEl.querySelector('[data-act="collapse"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    hudEl?.classList.toggle('collapsed');
  });

  if (getComputedStyle(player).position === 'static') {
    (player as HTMLElement).style.position = 'relative';
  }
  player.appendChild(hudEl);
  hudEl.style.display = settings.showHud && settings.enabled ? 'block' : 'none';
}

function updateHUD(): void {
  if (!hudEl || !settings.showHud || !settings.enabled) return;
  const statusEl = hudEl.querySelector('#yt-expr-hud-status') as HTMLElement | null;
  const barsEl = hudEl.querySelector('#yt-expr-hud-bars') as HTMLElement | null;
  if (!statusEl || !barsEl) return;

  const t = getStrings(settings.language);

  if (lastError) {
    statusEl.style.display = 'block';
    statusEl.textContent = settings.calmMode ? t.hudCalmError : `${t.errorPrefix}: ${lastError}`;
    barsEl.innerHTML = '';
    return;
  }

  if (!modelsReady) {
    statusEl.style.display = 'block';
    statusEl.textContent = settings.calmMode ? t.hudCalmLoading : t.hudDetailedLoading;
    barsEl.innerHTML = '';
    return;
  }

  if (settings.calmMode) {
    statusEl.style.display = 'none';
    if (currentFaces.length > 0) {
      const top = currentFaces[0];
      const meta = getExpressionMeta(top.expression, settings.language);
      barsEl.innerHTML = `
        <div class="yt-expr-calm-card">
          <span class="yt-expr-calm-emoji">${meta.emoji}</span>
          <div>
            <div class="yt-expr-calm-label" style="color:${meta.calmColor}">${meta.label}</div>
            ${settings.calmShowCue ? `<div class="yt-expr-calm-cue">${meta.cue}</div>` : ''}
          </div>
        </div>
      `;
    } else {
      barsEl.innerHTML = `
        <div class="yt-expr-calm-card">
          <span class="yt-expr-calm-emoji">👀</span>
          <div>
            <div class="yt-expr-calm-label" style="font-size:13px; color:#cbd5e1;">${t.hudCalmWaitingTitle}</div>
            <div class="yt-expr-calm-cue">${t.hudCalmWaitingSub}</div>
          </div>
        </div>
      `;
    }
    return;
  }

  statusEl.style.display = 'block';
  if (currentFaces.length > 0) {
    const top = currentFaces[0];
    const meta = getExpressionMeta(top.expression, settings.language);
    const pct = Math.round(top.confidence * 100);
    statusEl.textContent = t.hudNow(
      meta.emoji,
      meta.label,
      pct,
      currentFaces.length,
      Math.round(lastLatencyMs)
    );
  } else {
    statusEl.textContent = totalDetections
      ? t.hudNoFaceWithDetections(totalDetections)
      : t.hudSearching(framesAnalyzed, Math.round(lastLatencyMs), activeBackend.toUpperCase());
  }

  if (totalDetections === 0) {
    barsEl.innerHTML = '';
    return;
  }

  const sorted = (Object.entries(counts) as Array<[ExpressionKey, number]>)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  barsEl.innerHTML = sorted
    .map(([key, count]) => {
      const pct = Math.round((count / totalDetections) * 100);
      const meta = getExpressionMeta(key, settings.language);
      return `
        <div class="yt-expr-bar-row">
          <div class="yt-expr-bar-top">
            <span>${meta.emoji} ${meta.label}</span>
            <span>${pct}%</span>
          </div>
          <div class="yt-expr-bar-track">
            <div class="yt-expr-bar-fill" style="width:${pct}%; background:${meta.color};"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

function attachToVideo(video: HTMLVideoElement): void {
  if (currentVideo === video && overlayCanvas?.isConnected) {
    syncCanvasPosition();
    ensureHUD(video);
    return;
  }

  resizeObserver?.disconnect();
  overlayCanvas?.remove();

  currentVideo = video;
  lastAnalyzedTime = -1;
  overlayCanvas = document.createElement('canvas');
  overlayCanvas.className = 'yt-expr-canvas';
  overlayCtx = overlayCanvas.getContext('2d');

  video.parentElement?.appendChild(overlayCanvas);
  syncCanvasPosition();
  ensureHUD(video);

  resizeObserver = new ResizeObserver(() => syncCanvasPosition());
  resizeObserver.observe(video);
  if (video.parentElement) resizeObserver.observe(video.parentElement);
}

function resetSmoothing(): void {
  expressionHistory.length = 0;
  stabilizedEmotion = null;
  stabilizedConfidence = 0;
  stabilizedAt = 0;
}

function resetStats(): void {
  framesAnalyzed = 0;
  lastAnalyzedTime = -1;
  totalDetections = 0;
  counts = createEmptyCounts();
  currentFaces = [];
  timeline = [];
  lastError = '';
  resetSmoothing();
  updateHUD();
}

function getVideoTitle(): string {
  const h1 = document.querySelector<HTMLElement>(
    'h1.ytd-watch-metadata yt-formatted-string, #title h1'
  );
  return h1?.innerText?.trim() || document.title.replace(' - YouTube', '').trim();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

async function processTick(): Promise<void> {
  if (location.href !== lastVideoUrl) {
    lastVideoUrl = location.href;
    resetStats();
  }

  if (!settings.enabled) {
    overlayCtx?.clearRect(0, 0, overlayCanvas?.width || 0, overlayCanvas?.height || 0);
    if (hudEl) hudEl.style.display = 'none';
    return;
  }

  const video = findPrimaryVideo();
  if (!video) return;
  attachToVideo(video);

  if (!modelsReady) {
    await initModels();
    updateHUD();
    return;
  }

  if (!settings.calmMode && settings.showAgeGender && !ageGenderLoaded) {
    await ensureAgeGenderLoaded();
  }

  const samePausedFrame = video.paused && Math.abs(video.currentTime - lastAnalyzedTime) < 0.05;

  if (
    busyFrame ||
    samePausedFrame ||
    video.ended ||
    video.readyState < 2 ||
    video.videoWidth === 0 ||
    !overlayCanvas ||
    !overlayCtx ||
    !workCtx
  ) {
    updateHUD();
    return;
  }

  busyFrame = true;
  try {
    syncCanvasPosition();
    const t0 = performance.now();

    const maxW = 640;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const workW = Math.max(160, Math.round(video.videoWidth * scale));
    const workH = Math.max(90, Math.round(video.videoHeight * scale));
    if (workCanvas.width !== workW || workCanvas.height !== workH) {
      workCanvas.width = workW;
      workCanvas.height = workH;
    }
    workCtx.drawImage(video, 0, 0, workW, workH);

    const detectorOpts = new faceapi.TinyFaceDetectorOptions({
      inputSize: settings.inputSize,
      scoreThreshold: settings.scoreThreshold,
    });

    let detections;
    if (!settings.calmMode && settings.showAgeGender && ageGenderLoaded) {
      detections = await faceapi
        .detectAllFaces(workCanvas, detectorOpts)
        .withFaceLandmarks(true)
        .withFaceExpressions()
        .withAgeAndGender();
    } else {
      detections = await faceapi
        .detectAllFaces(workCanvas, detectorOpts)
        .withFaceLandmarks(true)
        .withFaceExpressions();
    }

    lastLatencyMs = performance.now() - t0;
    lastAnalyzedTime = video.currentTime;
    framesAnalyzed++;
    lastError = '';

    const scaleBackX = overlayCanvas.width / workW;
    const scaleBackY = overlayCanvas.height / workH;

    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    const t = getStrings(settings.language);
    const detectedFaces: StatsSnapshot['currentFaces'] = [];
    const now = Date.now();

    if (detections.length === 0 && now - lastFaceSeenAt > 1500) {
      resetSmoothing();
    }

    detections.forEach((det, idx) => {
      const sortedExp = det.expressions.asSortedArray();
      if (!sortedExp.length) return;

      lastFaceSeenAt = now;

      let chosenKey = sortedExp[0].expression as ExpressionKey;
      let confidence = sortedExp[0].probability;

      if (settings.calmMode && idx === 0) {
        const rawMap = createEmptyCounts();
        for (const item of sortedExp) {
          const k = item.expression as ExpressionKey;
          if (rawMap[k] !== undefined) rawMap[k] = item.probability;
        }
        const stabilized = stabilizeExpression(rawMap);
        chosenKey = stabilized.emotion;
        confidence = stabilized.confidence;
        speakCalmEmotion(chosenKey);
      }

      const meta = getExpressionMeta(chosenKey, settings.language);

      totalDetections++;
      if (counts[chosenKey] !== undefined) counts[chosenKey]++;

      const ageGenderItem = det as typeof det & { age?: number; gender?: string };
      const roundedAge =
        !settings.calmMode && typeof ageGenderItem.age === 'number'
          ? Math.round(ageGenderItem.age)
          : undefined;
      const localizedGender =
        !settings.calmMode
          ? ageGenderItem.gender === 'male'
            ? t.genderMale
            : ageGenderItem.gender === 'female'
              ? t.genderFemale
              : undefined
          : undefined;

      detectedFaces.push({
        expression: chosenKey,
        confidence,
        age: roundedAge,
        gender: localizedGender,
      });

      if (settings.showBox) {
        const box = det.detection.box;
        const bx = box.x * scaleBackX;
        const by = box.y * scaleBackY;
        const bw = box.width * scaleBackX;
        const bh = box.height * scaleBackY;

        overlayCtx!.save();

        if (settings.calmMode) {
          const strokeColor = meta.calmColor;
          overlayCtx!.strokeStyle = strokeColor;
          overlayCtx!.lineWidth = Math.max(2.5, overlayCanvas!.width / 380);
          drawRoundedRect(overlayCtx!, bx, by, bw, bh, 14);
          overlayCtx!.stroke();

          overlayCtx!.fillStyle = strokeColor;
          overlayCtx!.globalAlpha = 0.08;
          overlayCtx!.fill();
          overlayCtx!.globalAlpha = 1;

          const emojiSize = Math.max(20, Math.round(overlayCanvas!.width / 34));
          const labelSize = Math.max(15, Math.round(overlayCanvas!.width / 44));
          const cueSize = Math.max(12, Math.round(overlayCanvas!.width / 62));

          const titleText = `${meta.emoji}  ${meta.label}`;
          overlayCtx!.font = `700 ${labelSize}px system-ui, -apple-system, sans-serif`;
          const titleW = overlayCtx!.measureText(titleText).width;

          let cueW = 0;
          if (settings.calmShowCue) {
            overlayCtx!.font = `500 ${cueSize}px system-ui, -apple-system, sans-serif`;
            cueW = overlayCtx!.measureText(meta.cue).width;
          }

          const pillW = Math.max(titleW, cueW) + 26;
          const pillH = settings.calmShowCue
            ? Math.max(emojiSize + 10, labelSize + cueSize + 20)
            : Math.max(emojiSize + 10, labelSize + 14);
          const pillY = Math.max(6, by - pillH - 8);

          overlayCtx!.fillStyle = 'rgba(15, 23, 42, 0.86)';
          drawRoundedRect(overlayCtx!, bx, pillY, pillW, pillH, 12);
          overlayCtx!.fill();

          overlayCtx!.strokeStyle = strokeColor;
          overlayCtx!.lineWidth = 1.8;
          overlayCtx!.stroke();

          overlayCtx!.fillStyle = strokeColor;
          overlayCtx!.font = `700 ${labelSize}px system-ui, -apple-system, sans-serif`;
          overlayCtx!.fillText(titleText, bx + 13, pillY + labelSize + 7);

          if (settings.calmShowCue) {
            overlayCtx!.fillStyle = '#e2e8f0';
            overlayCtx!.font = `500 ${cueSize}px system-ui, -apple-system, sans-serif`;
            overlayCtx!.fillText(meta.cue, bx + 13, pillY + labelSize + cueSize + 13);
          }
        } else {
          overlayCtx!.strokeStyle = meta.color;
          overlayCtx!.lineWidth = Math.max(2, overlayCanvas!.width / 420);
          overlayCtx!.strokeRect(bx, by, bw, bh);

          const pct = Math.round(confidence * 100);
          const sub =
            settings.showAgeGender && roundedAge !== undefined
              ? ` • ${localizedGender || ''} ~${roundedAge} ${t.ageUnit}`
              : '';
          const text = `${meta.emoji} ${meta.label} (${pct}%)${sub}`;
          const fontSize = Math.max(13, Math.round(overlayCanvas!.width / 52));

          overlayCtx!.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
          const textWidth = overlayCtx!.measureText(text).width + 14;
          const tagHeight = fontSize + 10;
          const tagY = Math.max(0, by - tagHeight - 3);

          overlayCtx!.fillStyle = meta.color;
          overlayCtx!.fillRect(bx, tagY, textWidth, tagHeight);
          overlayCtx!.fillStyle = '#090d16';
          overlayCtx!.fillText(text, bx + 7, tagY + fontSize + 1);
        }

        overlayCtx!.restore();
      }

      if (!settings.calmMode && settings.showLandmarks && det.landmarks) {
        overlayCtx!.save();
        overlayCtx!.fillStyle = '#38bdf8';
        const r = Math.max(1.5, overlayCanvas!.width / 600);
        for (const pt of det.landmarks.positions) {
          overlayCtx!.beginPath();
          overlayCtx!.arc(pt.x * scaleBackX, pt.y * scaleBackY, r, 0, Math.PI * 2);
          overlayCtx!.fill();
        }
        overlayCtx!.restore();
      }
    });

    currentFaces = detectedFaces;

    if (detectedFaces.length > 0 && now - lastTimelinePush >= 1000) {
      lastTimelinePush = now;
      timeline.push({
        videoTimeSec: Number(video.currentTime.toFixed(1)),
        timestamp: now,
        expression: detectedFaces[0].expression,
        confidence: Number(detectedFaces[0].confidence.toFixed(3)),
        facesCount: detectedFaces.length,
      });
      if (timeline.length > 3600) timeline.shift();
    }

    updateHUD();
  } catch (err) {
    const t = getStrings(settings.language);
    const msg = err instanceof Error ? err.message : String(err);
    lastError =
      msg.includes('tainted') || msg.includes('SecurityError')
        ? t.protectedFrameError
        : msg.slice(0, 70);
    console.warn('[YouTube Expressions AI] frame error:', err);
    updateHUD();
  } finally {
    busyFrame = false;
  }
}

function restartLoop(): void {
  if (loopTimer !== null) window.clearInterval(loopTimer);
  const intervalMs = Math.max(60, Math.round(1000 / Math.max(1, settings.fps)));
  loopTimer = window.setInterval(() => {
    void processTick();
  }, intervalMs);
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.ytExprSettings?.newValue) {
    const prevBackend = settings.backend;
    const raw = changes.ytExprSettings.newValue as Partial<ExtensionSettings>;
    settings = {
      ...DEFAULT_SETTINGS,
      ...raw,
      language: normalizeLanguage(raw.language ?? DEFAULT_SETTINGS.language),
    };
    lastAnalyzedTime = -1;
    if (currentVideo) {
      ensureHUD(currentVideo);
    } else if (hudEl) {
      hudEl.style.display = settings.showHud && settings.enabled ? 'block' : 'none';
    }
    if (settings.backend !== prevBackend && modelsReady) {
      void applyBackend(settings.backend);
    }
    updateHUD();
    restartLoop();
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'GET_STATS') {
    const snap: StatsSnapshot = {
      videoTitle: getVideoTitle(),
      url: location.href,
      backend: activeBackend,
      framesAnalyzed,
      lastLatencyMs,
      lastError,
      totalDetections,
      counts,
      currentFaces,
      timeline,
    };
    sendResponse(snap);
    return true;
  }
  if (msg?.type === 'RESET_STATS') {
    resetStats();
    sendResponse({ ok: true });
    return true;
  }
  return false;
});

window.addEventListener('yt-navigate-finish', () => {
  lastVideoUrl = location.href;
  resetStats();
});

async function main(): Promise<void> {
  await loadSettings();
  if (settings.enabled) {
    void initModels();
  }
  restartLoop();
}

void main();
