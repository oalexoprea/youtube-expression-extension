import {
  DEFAULT_SETTINGS,
  EXPRESSION_META,
  type ExpressionKey,
  type ExtensionSettings,
  type StatsSnapshot,
} from './shared';

const chkEnabled = document.getElementById('chk-enabled') as HTMLInputElement;
const chkCalm = document.getElementById('chk-calm') as HTMLInputElement;
const chkCalmCue = document.getElementById('chk-calm-cue') as HTMLInputElement;
const chkCalmVoice = document.getElementById('chk-calm-voice') as HTMLInputElement;
const chkBox = document.getElementById('chk-box') as HTMLInputElement;
const chkLandmarks = document.getElementById('chk-landmarks') as HTMLInputElement;
const chkAgeGender = document.getElementById('chk-age-gender') as HTMLInputElement;
const chkHud = document.getElementById('chk-hud') as HTMLInputElement;
const selInputSize = document.getElementById('sel-input-size') as HTMLSelectElement;
const rngThresh = document.getElementById('rng-thresh') as HTMLInputElement;
const valThresh = document.getElementById('val-thresh')!;
const selFps = document.getElementById('sel-fps') as HTMLSelectElement;
const selBackend = document.getElementById('sel-backend') as HTMLSelectElement;

const videoTitleEl = document.getElementById('video-title')!;
const dominantBoxEl = document.getElementById('dominant-box')!;
const barsEl = document.getElementById('bars')!;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
const btnExportJson = document.getElementById('btn-export-json') as HTMLButtonElement;
const btnExportCsv = document.getElementById('btn-export-csv') as HTMLButtonElement;

let currentStats: StatsSnapshot | null = null;

async function saveSettings(partial: Partial<ExtensionSettings>): Promise<void> {
  const res = await chrome.storage.local.get('ytExprSettings');
  const next: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(res.ytExprSettings || {}),
    ...partial,
  };
  await chrome.storage.local.set({ ytExprSettings: next });
}

function syncCalmUI(calm: boolean): void {
  chkCalmCue.disabled = !calm;
  chkCalmVoice.disabled = !calm;
  chkLandmarks.disabled = calm;
  chkAgeGender.disabled = calm;
}

async function initSettingsUI(): Promise<void> {
  const res = await chrome.storage.local.get('ytExprSettings');
  const s: ExtensionSettings = { ...DEFAULT_SETTINGS, ...(res.ytExprSettings || {}) };
  chkEnabled.checked = s.enabled;
  chkCalm.checked = s.calmMode;
  chkCalmCue.checked = s.calmShowCue;
  chkCalmVoice.checked = s.calmVoice;
  chkBox.checked = s.showBox;
  chkLandmarks.checked = s.showLandmarks;
  chkAgeGender.checked = s.showAgeGender;
  chkHud.checked = s.showHud;
  selInputSize.value = String(s.inputSize);
  rngThresh.value = String(s.scoreThreshold);
  valThresh.textContent = s.scoreThreshold.toFixed(2);
  selFps.value = String(s.fps);
  selBackend.value = s.backend;
  syncCalmUI(s.calmMode);
}

chkEnabled.addEventListener('change', () => void saveSettings({ enabled: chkEnabled.checked }));
chkCalm.addEventListener('change', () => {
  syncCalmUI(chkCalm.checked);
  void saveSettings({ calmMode: chkCalm.checked });
});
chkCalmCue.addEventListener(
  'change',
  () => void saveSettings({ calmShowCue: chkCalmCue.checked })
);
chkCalmVoice.addEventListener(
  'change',
  () => void saveSettings({ calmVoice: chkCalmVoice.checked })
);
chkBox.addEventListener('change', () => void saveSettings({ showBox: chkBox.checked }));
chkLandmarks.addEventListener(
  'change',
  () => void saveSettings({ showLandmarks: chkLandmarks.checked })
);
chkAgeGender.addEventListener(
  'change',
  () => void saveSettings({ showAgeGender: chkAgeGender.checked })
);
chkHud.addEventListener('change', () => void saveSettings({ showHud: chkHud.checked }));
selInputSize.addEventListener(
  'change',
  () => void saveSettings({ inputSize: Number(selInputSize.value) })
);
rngThresh.addEventListener('input', () => {
  const val = Number(rngThresh.value);
  valThresh.textContent = val.toFixed(2);
  void saveSettings({ scoreThreshold: val });
});
selFps.addEventListener('change', () => void saveSettings({ fps: Number(selFps.value) }));
selBackend.addEventListener(
  'change',
  () => void saveSettings({ backend: selBackend.value as 'webgl' | 'cpu' })
);

async function getActiveTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

function renderStats(stats: StatsSnapshot | null): void {
  currentStats = stats;
  if (!stats) {
    videoTitleEl.textContent = 'Deschide un video pe youtube.com pentru analiză.';
    dominantBoxEl.classList.add('hidden');
    barsEl.innerHTML = '';
    btnExportJson.disabled = true;
    btnExportCsv.disabled = true;
    return;
  }

  videoTitleEl.textContent = stats.videoTitle || stats.url;
  const hasData = stats.totalDetections > 0;
  btnExportJson.disabled = !hasData;
  btnExportCsv.disabled = !stats.timeline.length;

  if (!hasData) {
    dominantBoxEl.classList.add('hidden');
    barsEl.innerHTML = stats.lastError
      ? `<div class="muted" style="color:#fda4af;">Eroare: ${stats.lastError}</div>`
      : `<div class="muted">TF.js (${stats.backend.toUpperCase()}) • ${stats.framesAnalyzed} cadre analizate (${Math.round(stats.lastLatencyMs)}ms) — caut fețe...</div>`;
    return;
  }

  const sorted = (Object.entries(stats.counts) as Array<[ExpressionKey, number]>)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  if (sorted.length) {
    const [topKey, topCount] = sorted[0];
    const topMeta = EXPRESSION_META[topKey];
    const topPct = Math.round((topCount / stats.totalDetections) * 100);
    dominantBoxEl.textContent = `Dominantă: ${topMeta.emoji} ${topMeta.label} (${topPct}% din ${stats.totalDetections} detecții)`;
    dominantBoxEl.classList.remove('hidden');
  }

  barsEl.innerHTML = sorted
    .map(([key, count]) => {
      const pct = Math.round((count / stats.totalDetections) * 100);
      const meta = EXPRESSION_META[key];
      return `
        <div class="bar-item">
          <div class="bar-top">
            <span>${meta.emoji} ${meta.label}</span>
            <span>${pct}% (${count})</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%; background:${meta.color};"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

async function pollStats(): Promise<void> {
  const tabId = await getActiveTabId();
  if (!tabId) {
    renderStats(null);
    return;
  }
  try {
    const res = (await chrome.tabs.sendMessage(tabId, { type: 'GET_STATS' })) as StatsSnapshot;
    renderStats(res);
  } catch {
    renderStats(null);
  }
}

btnReset.addEventListener('click', async () => {
  const tabId = await getActiveTabId();
  if (!tabId) return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'RESET_STATS' });
    await pollStats();
  } catch {
    // Ignore if not on YouTube
  }
});

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

btnExportJson.addEventListener('click', () => {
  if (!currentStats) return;
  downloadBlob(
    JSON.stringify(currentStats, null, 2),
    `youtube-expresii-${Date.now()}.json`,
    'application/json'
  );
});

btnExportCsv.addEventListener('click', () => {
  if (!currentStats) return;
  const header = 'videoTimeSec,timestamp,expression,labelRo,confidence,facesCount\n';
  const rows = currentStats.timeline
    .map((t) => {
      const labelRo = EXPRESSION_META[t.expression]?.label || t.expression;
      return `${t.videoTimeSec},${new Date(t.timestamp).toISOString()},${t.expression},${labelRo},${t.confidence},${t.facesCount}`;
    })
    .join('\n');
  downloadBlob(header + rows, `youtube-expresii-${Date.now()}.csv`, 'text/csv;charset=utf-8');
});

void initSettingsUI().then(() => {
  void pollStats();
  window.setInterval(() => void pollStats(), 900);
});
