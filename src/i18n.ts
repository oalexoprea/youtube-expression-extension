import type { ExpressionKey } from './shared';

export type LanguageCode = 'en' | 'fr' | 'ro';

export const SUPPORTED_LANGUAGES: Array<{ code: LanguageCode; nativeName: string }> = [
  { code: 'en', nativeName: 'English' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'ro', nativeName: 'Română' },
];

export function normalizeLanguage(lang: unknown): LanguageCode {
  if (lang === 'fr' || lang === 'ro' || lang === 'en') return lang;
  return 'en';
}

export interface ExpressionTranslation {
  label: string;
  cue: string;
}

export interface LocaleStrings {
  speechLang: string;
  popupTitle: string;
  popupSubtitle: string;
  enableSwitchTitle: string;
  languageLabel: string;
  calmHeading: string;
  calmDesc: string;
  calmCueLabel: string;
  calmVoiceLabel: string;
  statsHeading: string;
  resetBtn: string;
  openYoutubeHint: string;
  openYoutubeAnalyze: string;
  exportJson: string;
  exportCsv: string;
  csvLabelCol: string;
  settingsHeading: string;
  showBoxLabel: string;
  showHudLabel: string;
  showLandmarksLabel: string;
  showAgeGenderLabel: string;
  inputSizeLabel: string;
  inputSize320: string;
  inputSize416: string;
  inputSize512: string;
  thresholdLabel: string;
  fpsLabel: string;
  fps4: string;
  fps8: string;
  fps12: string;
  fps15: string;
  backendLabel: string;
  backendWebgl: string;
  backendCpu: string;
  hudTitleCalm: string;
  hudTitleDetailed: string;
  hudToggleToDetailed: string;
  hudToggleToCalm: string;
  hudToggleTitle: string;
  hudResetTitle: string;
  hudCollapseTitle: string;
  hudInitializing: string;
  hudCalmError: string;
  hudCalmLoading: string;
  hudDetailedLoading: string;
  hudCalmWaitingTitle: string;
  hudCalmWaitingSub: string;
  genderMale: string;
  genderFemale: string;
  ageUnit: string;
  protectedFrameError: string;
  errorPrefix: string;
  searchingPopup: (backend: string, frames: number, latencyMs: number) => string;
  dominantSummary: (emoji: string, label: string, pct: number, total: number) => string;
  hudNow: (
    emoji: string,
    label: string,
    pct: number,
    facesCount: number,
    latencyMs: number
  ) => string;
  hudNoFaceWithDetections: (total: number) => string;
  hudSearching: (frames: number, latencyMs: number, backend: string) => string;
  expressions: Record<ExpressionKey, ExpressionTranslation>;
}

const TRANSLATIONS: Record<LanguageCode, LocaleStrings> = {
  en: {
    speechLang: 'en-US',
    popupTitle: 'YouTube Expressions AI',
    popupSubtitle: 'TensorFlow.js • Local face analysis',
    enableSwitchTitle: 'Enable/Disable on YouTube',
    languageLabel: 'Language',
    calmHeading: 'Calm / Simplified Mode (ASD)',
    calmDesc:
      'Large emoji, pastel colors, and smooth stabilization — no dots, percentages, or flickering numbers.',
    calmCueLabel: 'Show short cue ("Smiling...")',
    calmVoiceLabel: 'Gentle voice readout (English)',
    statsHeading: 'Detected expressions (current tab)',
    resetBtn: 'Reset',
    openYoutubeHint: 'Open a video on youtube.com',
    openYoutubeAnalyze: 'Open a video on youtube.com to analyze.',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    csvLabelCol: 'label',
    settingsHeading: 'Detection settings',
    showBoxLabel: 'Show box & emoji on video',
    showHudLabel: 'HUD panel on YouTube player',
    showLandmarksLabel: 'Show 68 landmarks (Detailed Mode)',
    showAgeGenderLabel: 'Estimate age & gender (Detailed Mode)',
    inputSizeLabel: 'Detector resolution',
    inputSize320: '320px (Fast)',
    inputSize416: '416px (Recommended)',
    inputSize512: '512px (Small faces)',
    thresholdLabel: 'Face threshold',
    fpsLabel: 'Analysis rate',
    fps4: '4 FPS (Battery saver)',
    fps8: '8 FPS (Balanced)',
    fps12: '12 FPS (Smooth)',
    fps15: '15 FPS (Max)',
    backendLabel: 'TensorFlow.js engine',
    backendWebgl: 'WebGL (GPU)',
    backendCpu: 'CPU (Safe fallback)',
    hudTitleCalm: 'Video emotion',
    hudTitleDetailed: 'Expressions AI (TF.js)',
    hudToggleToDetailed: 'Details',
    hudToggleToCalm: 'Calm',
    hudToggleTitle: 'Switch between Calm Mode and Detailed Mode',
    hudResetTitle: 'Reset statistics',
    hudCollapseTitle: 'Collapse/Expand',
    hudInitializing: 'Initializing...',
    hudCalmError: 'Short pause...',
    hudCalmLoading: 'Getting ready...',
    hudDetailedLoading: 'Loading TensorFlow.js models...',
    hudCalmWaitingTitle: 'Watching together',
    hudCalmWaitingSub: 'Waiting for a clear face',
    genderMale: 'Male',
    genderFemale: 'Female',
    ageUnit: 'yrs',
    protectedFrameError: 'Protected frame (ad/DRM)',
    errorPrefix: 'Error',
    searchingPopup: (backend, frames, latencyMs) =>
      `TF.js (${backend}) • ${frames} frames analyzed (${latencyMs}ms) — looking for faces...`,
    dominantSummary: (emoji, label, pct, total) =>
      `Dominant: ${emoji} ${label} (${pct}% of ${total} detections)`,
    hudNow: (emoji, label, pct, facesCount, latencyMs) =>
      `Now: ${emoji} ${label} (${pct}%)${facesCount > 1 ? ` • ${facesCount} faces` : ''} • ${latencyMs}ms`,
    hudNoFaceWithDetections: (total) => `No face in frame (${total} detections)`,
    hudSearching: (frames, latencyMs, backend) =>
      `Looking for faces • ${frames} frames (${latencyMs}ms • ${backend})`,
    expressions: {
      happy: { label: 'Happy', cue: 'Smiling — looks joyful' },
      neutral: { label: 'Calm', cue: 'Relaxed face' },
      sad: { label: 'Sad', cue: 'Mouth corners turned down' },
      surprised: { label: 'Surprised', cue: 'Wide eyes, raised eyebrows' },
      angry: { label: 'Angry', cue: 'Furrowed eyebrows' },
      fearful: { label: 'Fearful', cue: 'Eyes wide open' },
      disgusted: { label: 'Disgusted', cue: 'Wrinkled nose' },
    },
  },
  fr: {
    speechLang: 'fr-FR',
    popupTitle: 'YouTube Expressions IA',
    popupSubtitle: 'TensorFlow.js • Analyse faciale locale',
    enableSwitchTitle: 'Activer/Désactiver sur YouTube',
    languageLabel: 'Langue',
    calmHeading: 'Mode Calme / Simplifié (TSA)',
    calmDesc:
      'Grand emoji, couleurs pastel et stabilisation douce — sans points, pourcentages ni chiffres clignotants.',
    calmCueLabel: 'Afficher un indice court (« Sourit... »)',
    calmVoiceLabel: 'Lecture vocale douce (Français)',
    statsHeading: 'Expressions détectées (onglet actif)',
    resetBtn: 'Réinitialiser',
    openYoutubeHint: 'Ouvrez une vidéo sur youtube.com',
    openYoutubeAnalyze: 'Ouvrez une vidéo sur youtube.com pour analyser.',
    exportJson: 'Exporter JSON',
    exportCsv: 'Exporter CSV',
    csvLabelCol: 'labelFr',
    settingsHeading: 'Paramètres de détection',
    showBoxLabel: 'Afficher cadre et emoji sur la vidéo',
    showHudLabel: 'Panneau HUD sur le lecteur YouTube',
    showLandmarksLabel: 'Afficher 68 repères (Mode Détaillé)',
    showAgeGenderLabel: 'Estimer âge et genre (Mode Détaillé)',
    inputSizeLabel: 'Résolution du détecteur',
    inputSize320: '320px (Rapide)',
    inputSize416: '416px (Recommandé)',
    inputSize512: '512px (Petits visages)',
    thresholdLabel: 'Seuil visage',
    fpsLabel: "Fréquence d'analyse",
    fps4: '4 FPS (Économe)',
    fps8: '8 FPS (Équilibré)',
    fps12: '12 FPS (Fluide)',
    fps15: '15 FPS (Max)',
    backendLabel: 'Moteur TensorFlow.js',
    backendWebgl: 'WebGL (GPU)',
    backendCpu: 'CPU (Secours sûr)',
    hudTitleCalm: 'Émotion dans la vidéo',
    hudTitleDetailed: 'Expressions IA (TF.js)',
    hudToggleToDetailed: 'Détails',
    hudToggleToCalm: 'Calme',
    hudToggleTitle: 'Basculer entre Mode Calme et Mode Détaillé',
    hudResetTitle: 'Réinitialiser les statistiques',
    hudCollapseTitle: 'Réduire/Développer',
    hudInitializing: 'Initialisation...',
    hudCalmError: 'Courte pause...',
    hudCalmLoading: 'Préparation...',
    hudDetailedLoading: 'Chargement des modèles TensorFlow.js...',
    hudCalmWaitingTitle: 'Regardons ensemble',
    hudCalmWaitingSub: "En attente d'un visage net",
    genderMale: 'Homme',
    genderFemale: 'Femme',
    ageUnit: 'ans',
    protectedFrameError: 'Image protégée (pub/DRM)',
    errorPrefix: 'Erreur',
    searchingPopup: (backend, frames, latencyMs) =>
      `TF.js (${backend}) • ${frames} images analysées (${latencyMs}ms) — recherche de visages...`,
    dominantSummary: (emoji, label, pct, total) =>
      `Dominante : ${emoji} ${label} (${pct}% sur ${total} détections)`,
    hudNow: (emoji, label, pct, facesCount, latencyMs) =>
      `Maintenant : ${emoji} ${label} (${pct}%)${facesCount > 1 ? ` • ${facesCount} visages` : ''} • ${latencyMs}ms`,
    hudNoFaceWithDetections: (total) => `Aucun visage à l'image (${total} détections)`,
    hudSearching: (frames, latencyMs, backend) =>
      `Recherche de visages • ${frames} images (${latencyMs}ms • ${backend})`,
    expressions: {
      happy: { label: 'Joyeux', cue: 'Sourit — semble heureux' },
      neutral: { label: 'Calme', cue: 'Visage détendu' },
      sad: { label: 'Triste', cue: 'Coins de la bouche abaissés' },
      surprised: { label: 'Surpris', cue: 'Grands yeux, sourcils levés' },
      angry: { label: 'En colère', cue: 'Sourcils froncés' },
      fearful: { label: 'Effrayé', cue: 'Yeux grands ouverts' },
      disgusted: { label: 'Dégoûté', cue: 'Nez plissé' },
    },
  },
  ro: {
    speechLang: 'ro-RO',
    popupTitle: 'YouTube Expresii AI',
    popupSubtitle: 'TensorFlow.js • Analiză facială locală',
    enableSwitchTitle: 'Activează/Dezactivează pe YouTube',
    languageLabel: 'Limbă',
    calmHeading: 'Mod Calmant / Simplificat (TSA)',
    calmDesc:
      'Emoji mare, culori pastel și stabilizare lină — fără puncte, procente sau cifre care pâlpâie.',
    calmCueLabel: 'Arată indiciu scurt („Zâmbește...”)',
    calmVoiceLabel: 'Citire vocală blândă (Română)',
    statsHeading: 'Expresii detectate (tab curent)',
    resetBtn: 'Resetează',
    openYoutubeHint: 'Deschide un video pe youtube.com',
    openYoutubeAnalyze: 'Deschide un video pe youtube.com pentru analiză.',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    csvLabelCol: 'labelRo',
    settingsHeading: 'Setări detecție',
    showBoxLabel: 'Afișează chenar & emoji pe video',
    showHudLabel: 'Panou HUD pe playerul YouTube',
    showLandmarksLabel: 'Afișează 68 repere (Mod Detaliat)',
    showAgeGenderLabel: 'Estimează vârstă & gen (Mod Detaliat)',
    inputSizeLabel: 'Rezoluție detector',
    inputSize320: '320px (Rapid)',
    inputSize416: '416px (Recomandat)',
    inputSize512: '512px (Fețe mici)',
    thresholdLabel: 'Prag față',
    fpsLabel: 'Frecvență analiză',
    fps4: '4 FPS (Econom)',
    fps8: '8 FPS (Echilibrat)',
    fps12: '12 FPS (Fluid)',
    fps15: '15 FPS (Maxim)',
    backendLabel: 'Motor TensorFlow.js',
    backendWebgl: 'WebGL (GPU)',
    backendCpu: 'CPU (Fallback sigur)',
    hudTitleCalm: 'Emoție în video',
    hudTitleDetailed: 'Expresii AI (TF.js)',
    hudToggleToDetailed: 'Detalii',
    hudToggleToCalm: 'Calmant',
    hudToggleTitle: 'Comută între Mod Calmant și Mod Detaliat',
    hudResetTitle: 'Resetează statisticile',
    hudCollapseTitle: 'Restrânge/Extinde',
    hudInitializing: 'Se inițializează...',
    hudCalmError: 'Pauză scurtă...',
    hudCalmLoading: 'Se pregătește...',
    hudDetailedLoading: 'Se încarcă modelele TensorFlow.js...',
    hudCalmWaitingTitle: 'Privim împreună',
    hudCalmWaitingSub: 'Așteptăm o față clară',
    genderMale: 'Bărbat',
    genderFemale: 'Femeie',
    ageUnit: 'ani',
    protectedFrameError: 'Cadru protejat (reclamă/DRM)',
    errorPrefix: 'Eroare',
    searchingPopup: (backend, frames, latencyMs) =>
      `TF.js (${backend}) • ${frames} cadre analizate (${latencyMs}ms) — caut fețe...`,
    dominantSummary: (emoji, label, pct, total) =>
      `Dominantă: ${emoji} ${label} (${pct}% din ${total} detecții)`,
    hudNow: (emoji, label, pct, facesCount, latencyMs) =>
      `Acum: ${emoji} ${label} (${pct}%)${facesCount > 1 ? ` • ${facesCount} fețe` : ''} • ${latencyMs}ms`,
    hudNoFaceWithDetections: (total) => `Nicio față în cadru (${total} detecții)`,
    hudSearching: (frames, latencyMs, backend) =>
      `Caut fețe • ${frames} cadre (${latencyMs}ms • ${backend})`,
    expressions: {
      happy: { label: 'Fericit', cue: 'Zâmbește — pare bucuros' },
      neutral: { label: 'Liniștit', cue: 'Față relaxată' },
      sad: { label: 'Trist', cue: 'Colțurile gurii sunt jos' },
      surprised: { label: 'Surprins', cue: 'Ochi mari, sprâncene sus' },
      angry: { label: 'Supărat', cue: 'Sprâncene încruntate' },
      fearful: { label: 'Speriat', cue: 'Ochi larg deschiși' },
      disgusted: { label: 'Dezgustat', cue: 'Strâmbă din nas' },
    },
  },
};

export function getStrings(lang: LanguageCode | unknown): LocaleStrings {
  return TRANSLATIONS[normalizeLanguage(lang)];
}
