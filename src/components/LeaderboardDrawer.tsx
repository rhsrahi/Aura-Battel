import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Crown,
  LogOut,
  RefreshCw,
  X,
} from "lucide-react";
import {
  WIZARD_MARK_URL,
  type ChampionSnapshot,
  type DailyCycleInfo,
  type LeaderboardRow,
  type UserAccount,
} from "../types";
import { formatAuraScore, formatCountdown } from "../lib/storage";

interface LeaderboardDrawerProps {
  open: boolean;
  entries: LeaderboardRow[];
  user: UserAccount;
  cycle: DailyCycleInfo | null;
  lastChampion: ChampionSnapshot | null;
  refreshing: boolean;
  cloudConnected: boolean;
  cloudEmail: string | null;
  cloudBusy: boolean;
  cloudSavedMatches: number;
  cloudError: string | null;
  onConnectCloud: () => void;
  onDisconnectCloud: () => void;
  onRefresh: () => void;
  onClose: () => void;
  onLogout: () => void;
}

export function LeaderboardDrawer({
  open,
  entries,
  user,
  cycle,
  lastChampion,
  refreshing,
  cloudConnected,
  cloudEmail,
  cloudBusy,
  cloudSavedMatches,
  cloudError,
  onConnectCloud,
  onDisconnectCloud,
  onRefresh,
  onClose,
  onLogout,
}: LeaderboardDrawerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  async function copyMyId() {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  const countdown = cycle ? formatCountdown(cycle.nextResetAt, nowMs) : "--:--:--";

  return (
    <>
      {/* Mobile Backdrop */}
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        id="daily-leaderboard-panel"
        aria-label="Daily leaderboard"
        className={`fixed inset-y-0 right-0 z-40 flex w-[328px] max-w-[90vw] flex-col border-l border-white/10 bg-[#15161F] transition-transform duration-200 ease-out lg:static lg:z-auto lg:h-auto lg:w-[336px] lg:max-w-none lg:translate-x-0 lg:transition-none ${
          open ? "translate-x-0 lg:flex" : "translate-x-full lg:hidden"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <div className="min-w-0">
            <h2 className="font-display text-xl tracking-wide text-[#F7F7FB]">
              DAILY BOARD
            </h2>
            <p className="text-[11px] font-semibold text-[#9BA0B8]">
              Summed aura for today
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh daily rankings"
              aria-label="Refresh daily rankings"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#9BA0B8] transition-colors hover:bg-white/10 hover:text-[#C6F81A] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#9BA0B8] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Daily Reset Countdown Banner */}
        <div className="shrink-0 border-b border-white/10 bg-[#0C0C12]/60 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C6C8D6]">
              <Clock className="h-3.5 w-3.5 text-[#C6F81A]" aria-hidden="true" />
              <span>Resets after 11:59 AM BST</span>
            </div>
            <span className="font-mono text-xs font-extrabold tabular-nums text-[#C6F81A]">
              {countdown}
            </span>
          </div>
        </div>

        {/* Signed-in Player Profile Card */}
        <div className="shrink-0 border-b border-white/10 px-4 py-3.5">
          <div className="rounded-2xl border border-[#6F3BFF]/45 bg-[#6F3BFF]/14 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold text-[#F7F7FB]">
                  {user.username}
                </div>
                <button
                  type="button"
                  onClick={copyMyId}
                  className="mt-0.5 inline-flex cursor-pointer items-center gap-1 font-mono text-xs font-bold text-[#38B2FF] hover:text-[#66C7FF]"
                >
                  <span>ID: {user.id}</span>
                  {copied ? (
                    <Check className="h-3 w-3 text-[#C6F81A]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3 opacity-80" aria-hidden="true" />
                  )}
                </button>
              </div>
              <div className="text-right">
                <div className="font-mono text-sm font-extrabold tabular-nums text-[#C6F81A]">
                  {user.dailyRank ? `#${user.dailyRank}` : "Unranked"}
                </div>
                <div className="font-mono text-xs font-bold tabular-nums text-[#F7F7FB]">
                  {formatAuraScore(user.dailyAura)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Ranked Players List */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5">
          {lastChampion && (
            <div className="mb-3 rounded-2xl border border-[#FFD23F]/30 bg-[#FFD23F]/10 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-[#FFD23F]">
                  <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Prev. Winner: {lastChampion.username}
                  </span>
                </span>
                <span className="shrink-0 font-mono font-bold tabular-nums text-[#FFD23F]">
                  {formatAuraScore(lastChampion.dailyAura)}
                </span>
              </div>
            </div>
          )}

          {entries.length === 0 ? (
            <div className="px-3 py-10 text-center">
              <p className="text-sm font-semibold text-[#C6C8D6]">
                No scores yet today.
              </p>
              <p className="mt-1 text-xs text-[#7E849C]">
                Drop a scenario to lock in #1!
              </p>
            </div>
          ) : (
            <ol className="space-y-1.5">
              {entries.map((entry) => {
                const isMe = entry.userId === user.id;
                const badgeClass =
                  entry.rank === 1
                    ? "bg-[#C6F81A] text-[#0C0C12]"
                    : entry.rank === 2
                      ? "bg-[#1E88FF] text-white"
                      : entry.rank === 3
                        ? "bg-[#FF8F1F] text-[#0C0C12]"
                        : "bg-[#1E202C] text-[#9BA0B8]";

                return (
                  <li
                    key={entry.userId}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 transition-colors ${
                      isMe
                        ? "border border-[#C6F81A]/45 bg-[#C6F81A]/10"
                        : "border border-transparent bg-[#1E202C]/55 hover:bg-[#1E202C]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold tabular-nums ${badgeClass}`}
                      >
                        {entry.rank === 1 ? (
                          <Crown className="h-3.5 w-3.5" aria-label="First place" />
                        ) : (
                          `#${entry.rank}`
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#F7F7FB]">
                            {entry.username}
                          </span>
                          {isMe && (
                            <span className="shrink-0 text-[10px] font-extrabold text-[#C6F81A]">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="truncate font-mono text-[10px] text-[#9BA0B8]">
                          {entry.userId} · {entry.roundsToday}{" "}
                          {entry.roundsToday === 1 ? "rd" : "rds"}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                        entry.dailyAura > 0
                          ? "text-[#C6F81A]"
                          : entry.dailyAura < 0
                            ? "text-[#FF5C39]"
                            : "text-[#9BA0B8]"
                      }`}
                    >
                      {formatAuraScore(entry.dailyAura)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Footer Actions: Cloud Sync + Log Out */}
        <div className="shrink-0 space-y-2.5 border-t border-white/10 p-4">
          {cloudConnected ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#10C469]/35 bg-[#10C469]/10 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Cloud className="h-4 w-4 shrink-0 text-[#10C469]" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-bold text-[#10C469]">
                    Firebase Synced
                  </div>
                  <div className="truncate text-[10px] text-[#9BA0B8]">
                    {cloudEmail || "Cloud backup active"}
                    {cloudSavedMatches > 0 ? ` · ${cloudSavedMatches} duels` : ""}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onDisconnectCloud}
                disabled={cloudBusy}
                title="Disconnect cloud sync"
                aria-label="Disconnect cloud sync"
                className="shrink-0 cursor-pointer rounded-lg p-1.5 text-[#9BA0B8] hover:bg-white/10 hover:text-white"
              >
                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectCloud}
              disabled={cloudBusy}
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#1E88FF]/45 bg-[#1E88FF]/12 px-4 text-xs font-extrabold text-[#66B2FF] transition-colors hover:bg-[#1E88FF]/22 disabled:opacity-60"
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{cloudBusy ? "Connecting..." : "Sync Data with Firebase"}</span>
            </button>
          )}
          {cloudError && (
            <p className="text-center text-[11px] font-medium text-[#FF5C39]">
              {cloudError}
            </p>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-[#1E202C] px-4 text-sm font-bold text-[#F7F7FB] transition-colors hover:border-[#FF5C39]/60 hover:bg-[#FF5C39]/14 hover:text-[#FFB5A4]"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Switch Account / Log Out</span>
          </button>
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-[#6E748C]">
            <img
              src={WIZARD_MARK_URL}
              alt="MR Wizard mark"
              className="h-4 w-4 rounded-full bg-white object-cover"
            />
            <span>MR Wizard Edition</span>
          </div>
        </div>
      </aside>
    </>
  );
}
