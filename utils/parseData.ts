export interface EmotionData {
  id: number;
  date: string;
  mood: string;
  intensity: number;
  summary: string;
}

export const emotionEmojis: Record<string, string> = {
  happy: "😊",
  excited: "🎉",
  calm: "😌",
  sad: "😢",
  angry: "😠",
  anxious: "😰",
  loved: "🥰",
  surprised: "😲",
  silly: "🤪",
  sleepy: "😴",
  grateful: "🙏",
  hopeful: "🌱",
  overwhelmed: "😤",
  lonely: "🌧️",
};

export function parseCSVData(csvData: string): EmotionData[] {
  const lines = csvData.trim().split('\n');
  if (lines.length < 2) return [];

  // Skip header
  return lines.slice(1)
    .map((line) => {
      // Handle quoted fields (summaries can contain commas)
      const fields: string[] = [];
      let current = '';
      let inQuotes = false;
      for (const char of line) {
        if (char === '"') { inQuotes = !inQuotes; }
        else if (char === ',' && !inQuotes) { fields.push(current.trim()); current = ''; }
        else { current += char; }
      }
      fields.push(current.trim());

      const [id, date, mood, intensity, ...summaryParts] = fields;
      const summary = summaryParts.join(',').trim();

      if (!id || !date || !mood) return null;

      return {
        id: parseInt(id, 10),
        date: date.trim(),
        mood: mood.trim(),
        intensity: parseInt(intensity ?? '5', 10),
        summary: summary || '',
      };
    })
    .filter((r): r is EmotionData => r !== null && !isNaN(r.id));
}

