export type ExpressionKey =
  | 'happy'
  | 'neutral'
  | 'sad'
  | 'surprised'
  | 'angry'
  | 'fearful'
  | 'disgusted';

export interface ExtensionSettings {
  enabled: boolean;
  calmMode: boolean;
  calmShowCue: boolean;
  calmVoice: boolean;
  showBox: boolean;
  showLandmarks: boolean;
  showAgeGender: boolean;
  showHud: boolean;
  fps: number;
  inputSize: number;
  scoreThreshold: number;
  backend: 'webgl' | 'cpu';
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  enabled: true,
  calmMode: true,
  calmShowCue: true,
  calmVoice: false,
  showBox: true,
  showLandmarks: true,
  showAgeGender: false,
  showHud: true,
  fps: 8,
  inputSize: 416,
  scoreThreshold: 0.28,
  backend: 'webgl',
};

export const EXPRESSION_META: Record<
  ExpressionKey,
  { label: string; color: string; calmColor: string; emoji: string; cue: string }
> = {
  happy: {
    label: 'Fericit',
    color: '#10b981',
    calmColor: '#86efac',
    emoji: '😊',
    cue: 'Zâmbește — pare bucuros',
  },
  neutral: {
    label: 'Liniștit',
    color: '#38bdf8',
    calmColor: '#bae6fd',
    emoji: '😌',
    cue: 'Față relaxată',
  },
  sad: {
    label: 'Trist',
    color: '#60a5fa',
    calmColor: '#c7d2fe',
    emoji: '😢',
    cue: 'Colțurile gurii sunt jos',
  },
  surprised: {
    label: 'Surprins',
    color: '#f59e0b',
    calmColor: '#fde68a',
    emoji: '😮',
    cue: 'Ochi mari, sprâncene sus',
  },
  angry: {
    label: 'Supărat',
    color: '#ef4444',
    calmColor: '#fecaca',
    emoji: '😠',
    cue: 'Sprâncene încruntate',
  },
  fearful: {
    label: 'Speriat',
    color: '#a855f7',
    calmColor: '#e9d5ff',
    emoji: '😨',
    cue: 'Ochi larg deschiși',
  },
  disgusted: {
    label: 'Dezgustat',
    color: '#84cc16',
    calmColor: '#d9f99d',
    emoji: '🤢',
    cue: 'Strâmbă din nas',
  },
};

export interface TimelineEntry {
  videoTimeSec: number;
  timestamp: number;
  expression: ExpressionKey;
  confidence: number;
  facesCount: number;
}

export interface StatsSnapshot {
  videoTitle: string;
  url: string;
  backend: string;
  framesAnalyzed: number;
  lastLatencyMs: number;
  lastError: string;
  totalDetections: number;
  counts: Record<ExpressionKey, number>;
  currentFaces: Array<{
    expression: ExpressionKey;
    confidence: number;
    age?: number;
    gender?: string;
  }>;
  timeline: TimelineEntry[];
}

export function createEmptyCounts(): Record<ExpressionKey, number> {
  return {
    happy: 0,
    neutral: 0,
    sad: 0,
    surprised: 0,
    angry: 0,
    fearful: 0,
    disgusted: 0,
  };
}
