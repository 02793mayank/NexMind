import { Card, CardContent } from '@/components/ui/card';

const prompts = [
  "How was your day? What made it special or challenging?",
  "What emotions have been most present for you recently?",
  "Tell me about something that's been on your mind lately.",
  "How are you feeling right now? Take your time — I'm here to listen.",
  "Is there something you've been avoiding thinking about?",
  "What small win did you have today, no matter how minor?",
  "What would make tomorrow a little better than today?",
];

export function CharacterPrompt() {
  const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

  return (
    <Card className="w-full border-primary/20 bg-primary/5">
      <CardContent className="flex items-start gap-4 p-5">
        <div className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-2xl select-none">
          🧠
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold text-primary uppercase tracking-wide">
            NexMind
          </p>
          <p className="text-base text-foreground leading-relaxed">
            {randomPrompt}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
