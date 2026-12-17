'use client';

import { CharacterPrompt } from '@/components/character-prompt';
import { JournalInput } from '@/components/Journal-input';

export default function HomePage() {
  return (
    <div className="grow flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-start px-4 pt-10 pb-20 gap-8 max-w-2xl mx-auto w-full">
        {/* Hero */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome to NexMind
          </h1>
          <p className="text-muted-foreground text-base max-w-md mx-auto">
            Your private mental wellness journal. Share what&rsquo;s on your
            mind and receive thoughtful, AI-powered guidance.
          </p>
        </div>

        {/* Prompt card */}
        <CharacterPrompt />

        {/* Journal input */}
        <JournalInput />
      </main>

      <footer className="py-4 text-center text-xs text-muted-foreground border-t border-border">
        NexMind &mdash; maintained by Kuldeep &middot;{' '}
        <span className="italic">
          Not a substitute for professional mental health care.
        </span>
      </footer>
    </div>
  );
}
