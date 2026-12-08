import { getStrings, normalizeLanguage, type LanguageCode } from './i18n';
import {
  DEFAULT_SETTINGS,
  getExpressionMeta,
  type ExpressionKey,
  type ExtensionSettings,
  type StatsSnapshot,
} from './shared';

const selLang = document.getElementById('sel-lang') as HTMLSelectElement;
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

let activeLanguage: LanguageCode = DEFAULT_SETTINGS.language;
let currentStats: StatsSnapshot | null = null;

function setText(id: string, text: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyLanguage(lang: LanguageCode): void {
  activeLanguage = lang;
  const t = getStrings(lang);

  document.documentElement.lang = lang;
  document.title = t.popupTitle;

  setText('txt-title', t.popupTitle);
  setText('txt-subtitle', t.popupSubtitle);
  const enableSwitch = document.getElementById('lbl-enable-switch');
  if (enableSwitch) enableSwitch.title = t.enableSwitchTitle;

  setText('txt-lang-label', t.languageLabel);
  selLang.setAttribute('aria-label', t.languageLabel);

  setText('txt-calm-heading', t.calmHeading);
  setText('txt-calm-desc', t.calmDesc);
  setText('txt-calm-cue', t.calmCueLabel);
  setText('txt-calm-voice', t.calmVoiceLabel);

  setText('txt-stats-heading', t.statsHeading);
  btnReset.textContent = t.resetBtn;
  btnExportJson.textContent = t.exportJson;
  btnExportCsv.textContent = t.exportCsv;

  setText('txt-settings-heading', t.settingsHeading);
  setText('txt-show-box', t.showBoxLabel);
  setText('txt-show-hud', t.showHudLabel);
  setText('txt-show-landmarks', t.showLandmarksLabel);
  setText('txt-show-age-gender', t.showAgeGenderLabel);
  setText('txt-input-size', t.inputSizeLabel);
  setText('opt-size-320', t.inputSize320);
  setText('opt-size-416', t.inputSize416);
  setText('opt-size-512', t.inputSize512);
  setText('txt-thresh-label', t.thresholdLabel);
  setText('txt-fps-label', t.fpsLabel);
  setText('opt-fps-4', t.fps4);
  setText('opt-fps-8', t.fps8);
  setText('opt-fps-12', t.fps12);
  setText('opt-fps-15', t.fps15);
  setText('txt-backend-label', t.backendLabel);
  setText('opt-backend-webgl', t.backendWebgl);
  setText('opt-backend-cpu', t.backendCpu);
}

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

function applySettingsToControls(raw: Partial<ExtensionSettings> | undefined): void {
  const s: ExtensionSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw || {}),
    language: normalizeLanguage(raw?.language ?? DEFAULT_SETTINGS.language),
  };
  selLang.value = s.language;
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
  applyLanguage(s.language);
}

async function initSettingsUI(): Promise<void> {
  const res = await chrome.storage.local.get('ytExprSettings');
  applySettingsToControls(res.ytExprSettings as Partial<ExtensionSettings> | undefined);
}

selLang.addEventListener('change', () => {
  const nextLang = normalizeLanguage(selLang.value);
  applyLanguage(nextLang);
  renderStats(currentStats);
  void saveSettings({ language: nextLang });
});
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

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.ytExprSettings?.newValue) {
    applySettingsToControls(changes.ytExprSettings.newValue as Partial<ExtensionSettings>);
    renderStats(currentStats);
  }
});

async function getActiveTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

function renderStats(stats: StatsSnapshot | null): void {
  currentStats = stats;
  const t = getStrings(activeLanguage);

  if (!stats) {
    videoTitleEl.textContent = t.openYoutubeAnalyze;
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
      ? `<div class="muted" style="color:#fda4af;">${t.errorPrefix}: ${escapeHtml(stats.lastError)}</div>`
      : `<div class="muted">${t.searchingPopup(stats.backend.toUpperCase(), stats.framesAnalyzed, Math.round(stats.lastLatencyMs))}</div>`;
    return;
  }

  const sorted = (Object.entries(stats.counts) as Array<[ExpressionKey, number]>)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  if (sorted.length) {
    const [topKey, topCount] = sorted[0];
    const topMeta = getExpressionMeta(topKey, activeLanguage);
    const topPct = Math.round((topCount / stats.totalDetections) * 100);
    dominantBoxEl.textContent = t.dominantSummary(
      topMeta.emoji,
      topMeta.label,
      topPct,
      stats.totalDetections
    );
    dominantBoxEl.classList.remove('hidden');
  }

  barsEl.innerHTML = sorted
    .map(([key, count]) => {
      const pct = Math.round((count / stats.totalDetections) * 100);
      const meta = getExpressionMeta(key, activeLanguage);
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
    `youtube-expressions-${Date.now()}.json`,
    'application/json'
  );
});

btnExportCsv.addEventListener('click', () => {
  if (!currentStats) return;
  const t = getStrings(activeLanguage);
  const header = `videoTimeSec,timestamp,expression,${t.csvLabelCol},confidence,facesCount\n`;
  const rows = currentStats.timeline
    .map((item) => {
      const label = getExpressionMeta(item.expression, activeLanguage).label;
      return `${item.videoTimeSec},${new Date(item.timestamp).toISOString()},${item.expression},${label},${item.confidence},${item.facesCount}`;
    })
    .join('\n');
  downloadBlob(header + rows, `youtube-expressions-${Date.now()}.csv`, 'text/csv;charset=utf-8');
});

void initSettingsUI().then(() => {
  void pollStats();
  window.setInterval(() => void pollStats(), 900);
});
