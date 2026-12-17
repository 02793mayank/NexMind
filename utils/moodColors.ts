/**
 * NexMind — Mood Color & Metadata Utilities
 * Defines consistent, accessible color palettes, emojis, and labels across
 * the Mood Calendar, Trends Analytics, and Journal History.
 */

export interface MoodMeta {
  label: string;
  emoji: string;
  hex: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeClass: string;
  description: string;
}

export const MOOD_DEFINITIONS: Record<string, MoodMeta> = {
  happy: {
    label: "Happy",
    emoji: "😊",
    hex: "#10B981", // Emerald 500
    bgClass: "bg-emerald-500/15",
    borderClass: "border-emerald-500/40",
    textClass: "text-emerald-700 dark:text-emerald-300",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800",
    description: "Positive, joyful, or uplifting feeling",
  },
  calm: {
    label: "Calm",
    emoji: "😌",
    hex: "#0EA5E9", // Sky 500
    bgClass: "bg-sky-500/15",
    borderClass: "border-sky-500/40",
    textClass: "text-sky-700 dark:text-sky-300",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-800",
    description: "Peaceful, relaxed, or centered state",
  },
  neutral: {
    label: "Neutral",
    emoji: "😐",
    hex: "#64748B", // Slate 500
    bgClass: "bg-slate-500/15",
    borderClass: "border-slate-500/40",
    textClass: "text-slate-700 dark:text-slate-300",
    badgeClass: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700",
    description: "Average, balanced, or everyday state",
  },
  anxious: {
    label: "Anxious",
    emoji: "😰",
    hex: "#8B5CF6", // Violet 500
    bgClass: "bg-violet-500/15",
    borderClass: "border-violet-500/40",
    textClass: "text-violet-700 dark:text-violet-300",
    badgeClass: "bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300 border-violet-300 dark:border-violet-800",
    description: "Stressed, overwhelmed, or nervous thoughts",
  },
  sad: {
    label: "Sad",
    emoji: "😢",
    hex: "#3B82F6", // Blue 500
    bgClass: "bg-blue-500/15",
    borderClass: "border-blue-500/40",
    textClass: "text-blue-700 dark:text-blue-300",
    badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300 dark:border-blue-800",
    description: "Low energy, sorrowful, or lonely state",
  },
  angry: {
    label: "Angry",
    emoji: "😠",
    hex: "#EF4444", // Red 500
    bgClass: "bg-rose-500/15",
    borderClass: "border-rose-500/40",
    textClass: "text-rose-700 dark:text-rose-300",
    badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-800",
    description: "Frustrated, irritated, or conflict feelings",
  },
  excited: {
    label: "Excited",
    emoji: "🎉",
    hex: "#F97316", // Orange 500
    bgClass: "bg-orange-500/15",
    borderClass: "border-orange-500/40",
    textClass: "text-orange-700 dark:text-orange-300",
    badgeClass: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-300 dark:border-orange-800",
    description: "High energy, enthusiastic, or celebratory",
  },
};

export const DEFAULT_MOOD_META: MoodMeta = {
  label: "Unspecified",
  emoji: "📝",
  hex: "#94A3B8",
  bgClass: "bg-slate-500/15",
  borderClass: "border-slate-500/40",
  textClass: "text-slate-600 dark:text-slate-300",
  badgeClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300",
  description: "General journal entry",
};

export function getMoodMeta(mood: string | null | undefined): MoodMeta {
  if (!mood) return DEFAULT_MOOD_META;
  const key = mood.toLowerCase().trim();
  return MOOD_DEFINITIONS[key] ?? DEFAULT_MOOD_META;
}

export function getMoodEmoji(mood: string | null | undefined): string {
  return getMoodMeta(mood).emoji;
}

export function getMoodHex(mood: string | null | undefined): string {
  return getMoodMeta(mood).hex;
}

export const KNOWN_MOOD_KEYS = Object.keys(MOOD_DEFINITIONS);

