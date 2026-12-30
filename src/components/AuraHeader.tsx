import { useEffect, useRef, useState } from "react";
import { Check, Copy, Trophy } from "lucide-react";
import { APP_LOGO_URL } from "../types";
import { formatAuraScore } from "../lib/storage";

interface AuraHeaderProps {
  username: string;
  userId: string;
  dailyAura: number;
  dailyRank: number | null;
  rankTitle: string;
  lastPulseDir: "pos" | "neg" | null;
  lastPulseSeq: number;
  leaderboardOpen: boolean;
  playerCount: number;
  onToggleLeaderboard: () => void;
}

export function AuraHeader({
  username,
  userId,
  dailyAura,
  dailyRank,
  rankTitle,
  lastPulseDir,
  lastPulseSeq,
  leaderboardOpen,
  playerCount,
  onToggleLeaderboard,
}: AuraHeaderProps) {
  const [displayedAura, setDisplayedAura] = useState(dailyAura);
  const [copied, setCopied] = useState(false);
  const prevAuraRef = useRef(dailyAura);

  useEffect(() => {
    const start = prevAuraRef.current;
    const end = dailyAura;
    if (start === end) {
      setDisplayedAura(end);
      return;
    }

    const duration = 420;
    const startTime = performance.now();
    let frameId = 0;

    function tick(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedAura(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        prevAuraRef.current = end;
      }
    }

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
      prevAuraRef.current = end;
    };
  }, [dailyAura]);

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  const pulseClass =
    lastPulseSeq > 0 && lastPulseDir === "pos"
      ? "animate-total-pos"
      : lastPulseSeq > 0 && lastPulseDir === "neg"
        ? "animate-total-neg"
        : "";

  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#0C0C12]/95 px-4 backdrop-blur-md sm:px-6">
      {/* Subtle MR Wizard 4-element flame accent hairline */}
      <div
        aria-hidden="true"
        className="wizard-flame-bar pointer-events-none absolute inset-x-0 bottom-0 h-[2px] opacity-80"
      />

      {/* Zone 1: Brand Logo + Wordmark */}
      <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
        <img
          src={APP_LOGO_URL}
          alt="Aura Battle BD"
          className="h-9 w-9 shrink-0 rounded-full object-cover shadow-[0_0_16px_rgba(111,59,255,0.45)]"
        />
        <span className="font-display text-lg tracking-wide text-[#F7F7FB] sm:text-xl">
          AURA <span className="text-[#C6F81A]">BD</span>
        </span>
        <button
          type="button"
          onClick={handleCopyId}
          title="Copy your unique player ID"
          className="hidden cursor-pointer items-center gap-1 rounded-lg bg-[#1E202C] px-2 py-1 font-mono text-[11px] font-bold text-[#38B2FF] transition-colors hover:bg-[#272A3A] sm:inline-flex"
        >
          <span>{userId}</span>
          {copied ? (
            <Check className="h-3 w-3 text-[#C6F81A]" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3 opacity-70" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Zone 2: Today's Summed Aura & Rank */}
      <div className="flex min-w-0 items-center gap-3 sm:gap-5">
        <div className="flex items-baseline gap-2 whitespace-nowrap">
          <span className="hidden text-xs font-semibold text-[#9BA0B8] sm:inline">
            Today
          </span>
          <span
            key={lastPulseSeq}
            className={`font-mono text-lg font-extrabold tabular-nums text-[#F7F7FB] sm:text-xl ${pulseClass}`}
          >
            {formatAuraScore(displayedAura)}
          </span>
          <span className="hidden font-mono text-[11px] font-bold text-[#C6F81A] md:inline">
            AURA
          </span>
        </div>

        <span
          aria-hidden="true"
          className="hidden h-4 w-px bg-white/15 md:inline-block"
        />

        <span className="hidden max-w-[180px] truncate text-xs font-bold text-[#C6C8D6] md:inline">
          {username} · {rankTitle}
        </span>
      </div>

      {/* Zone 3: Daily Leaderboard Toggle */}
      <button
        type="button"
        onClick={onToggleLeaderboard}
        aria-expanded={leaderboardOpen}
        aria-controls="daily-leaderboard-panel"
        className={`flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F81A]/60 sm:text-sm ${
          leaderboardOpen
            ? "bg-[#C6F81A] text-[#0C0C12]"
            : "border border-white/15 bg-[#15161F] text-[#F7F7FB] hover:border-[#C6F81A]/60 hover:bg-[#1E202C]"
        }`}
      >
        <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Daily Board</span>
        <span className="font-mono text-xs tabular-nums">
          {dailyRank ? `#${dailyRank}` : `${playerCount}`}
        </span>
      </button>
    </header>
  );
}
