import { useState, useEffect } from "react";

type Theme = "light" | "dark";
type Listener = (theme: Theme) => void;

// ─── Module-level singleton ───────────────────────────────────────────────────
// All hook instances share this state. Toggling in any component notifies all.

function readStored(): Theme {
  try {
    const saved = localStorage.getItem("theme");
    return saved === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

function applyToDOM(theme: Theme) {
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

let currentTheme: Theme = readStored();
// Apply on module load to avoid flash before first render
applyToDOM(currentTheme);

const listeners = new Set<Listener>();

function setGlobalTheme(next: Theme) {
  currentTheme = next;
  // DOM and storage update synchronously — before any React re-render
  applyToDOM(next);
  try {
    localStorage.setItem("theme", next);
  } catch {
    // ignore storage errors
  }
  listeners.forEach((l) => l(next));
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
// Uses the same useState + useEffect shape as the original, so hook counts
// inside every consumer component remain identical across module replacements.

export function useTheme() {
  const [theme, setLocalTheme] = useState<Theme>(currentTheme);

  useEffect(() => {
    // Sync in case the global changed between render and effect
    setLocalTheme(currentTheme);

    listeners.add(setLocalTheme);
    return () => {
      listeners.delete(setLocalTheme);
    };
  }, []);

  const toggleTheme = () => {
    setGlobalTheme(currentTheme === "dark" ? "light" : "dark");
  };

  return { theme, isDark: theme === "dark", toggleTheme };
}
