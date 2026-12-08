import { getStrings, type LanguageCode } from './i18n';

export type ExpressionKey =
  | 'happy'
  | 'neutral'
  | 'sad'
  | 'surprised'
  | 'angry'
  | 'fearful'
  | 'disgusted';

export interface ExtensionSettings {
  language: LanguageCode;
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
  language: 'en',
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

export const EXPRESSION_STYLE: Record<
  ExpressionKey,
  { color: string; calmColor: string; emoji: string }
> = {
  happy: {
    color: '#10b981',
    calmColor: '#86efac',
    emoji: '😊',
  },
  neutral: {
    color: '#38bdf8',
    calmColor: '#bae6fd',
    emoji: '😌',
  },
  sad: {
    color: '#60a5fa',
    calmColor: '#c7d2fe',
    emoji: '😢',
  },
  surprised: {
    color: '#f59e0b',
    calmColor: '#fde68a',
    emoji: '😮',
  },
  angry: {
    color: '#ef4444',
    calmColor: '#fecaca',
    emoji: '😠',
  },
  fearful: {
    color: '#a855f7',
    calmColor: '#e9d5ff',
    emoji: '😨',
  },
  disgusted: {
    color: '#84cc16',
    calmColor: '#d9f99d',
    emoji: '🤢',
  },
};

export function getExpressionMeta(
  key: ExpressionKey,
  lang: LanguageCode | unknown
): { label: string; cue: string; color: string; calmColor: string; emoji: string } {
  const style = EXPRESSION_STYLE[key] || EXPRESSION_STYLE.neutral;
  const t = getStrings(lang);
  const tr = t.expressions[key] || t.expressions.neutral;
  return {
    ...style,
    label: tr.label,
    cue: tr.cue,
  };
}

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
