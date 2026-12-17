"use client";

import { useLayoutEffect, useState } from "react";
import Image from "next/image";
import { Button } from "./ui/button";
import { Moon, Sun, Brain, Calendar, BookOpen } from "lucide-react";
import { useRouter } from "next/navigation";

export const Nav = () => {
  const router = useRouter();
  const [isDarkMode, setIsDarkMode] = useState(false);

  useLayoutEffect(() => {
    const el = document.documentElement;
    setIsDarkMode(el.classList.contains("dark"));
  }, []);

  const toggleDark = () => {
    const el = document.documentElement;
    el.classList.toggle("dark");
    setIsDarkMode((prev) => !prev);
  };

  return (
    <nav className="px-4 py-2 flex items-center h-14 z-50 bg-card border-b border-border">
      {/* Logo & Brand */}
      <button
        onClick={() => router.push("/")}
        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
        aria-label="Go to NexMind home"
      >
        <Image
          src="/nexmind-logo.svg"
          alt="NexMind logo"
          width={36}
          height={36}
          className="rounded-lg"
          unoptimized
        />
        <span className="text-lg font-semibold tracking-tight text-foreground">
          NexMind
        </span>
      </button>

      {/* Right-side actions */}
      <div className="ml-auto flex items-center gap-1">
        <Button
          onClick={() => router.push("/")}
          variant="ghost"
          size="sm"
          className="flex items-center gap-1.5"
        >
          <BookOpen className="size-4" />
          <span className="hidden sm:inline">Journal</span>
        </Button>

        <Button
          onClick={() => router.push("/dashboard")}
          variant="ghost"
          size="sm"
          className="flex items-center gap-1.5"
        >
          <Calendar className="size-4" />
          <span>Mood & Trends</span>
        </Button>

        <Button
          onClick={toggleDark}
          variant="ghost"
          size="sm"
          className="flex items-center gap-1.5"
          aria-label="Toggle dark mode"
        >
          {isDarkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
          <span className="hidden sm:inline">
            {isDarkMode ? "Light" : "Dark"} Mode
          </span>
        </Button>
      </div>
    </nav>
  );
};
