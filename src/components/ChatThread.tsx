import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Copy, Minus, X } from "lucide-react";
import { APP_LOGO_URL, type ChatMessage } from "../types";
import { formatAuraDelta, formatAuraScore } from "../lib/storage";
import { CrownDoodle, LimeUnderline, SparkDoodle, StarDoodle } from "./Doodles";

interface ChatThreadProps {
  username: string;
  userId: string;
  rankTitle: string;
  dailyRank: number | null;
  messages: ChatMessage[];
  isJudging: boolean;
  showWelcomeIdCard: boolean;
  onDismissWelcomeIdCard: () => void;
  onSelectExample: (text: string) => void;
}

const EXAMPLE_CARDS = [
  {
    title: "SMOOTH WIN",
    subtitle: "Iced coffee save",
    accent: "bg-[#FFD23F] text-[#0C0C12]",
    text: "Caught a friend's slipping iced coffee mid-air without spilling a drop, handed it back, and kept walking.",
  },
  {
    title: "CRINGE FAIL",
    subtitle: "Wrong wave panic",
    accent: "bg-[#FF5C39] text-[#0C0C12]",
    text: "Confidently waved back at someone across the street who was actually waving at the person behind me.",
  },
  {
    title: "PLOT TWIST",
    subtitle: "PULL door struggle",
    accent: "bg-[#6F3BFF] text-white",
    text: "Waved my crush goodbye, pushed a door clearly labeled PULL twice, then tried to act like I was stretching.",
  },
];

function formatTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function ChatThread({
  username,
  userId,
  rankTitle,
  dailyRank,
  messages,
  isJudging,
  showWelcomeIdCard,
  onDismissWelcomeIdCard,
  onSelectExample,
}: ChatThreadProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isJudging]);

  async function copyUserId() {
    try {
      await navigator.clipboard.writeText(userId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      {/* Subtle floating doodle accents in background */}
      <StarDoodle
        className="pointer-events-none fixed right-[340px] top-24 z-0 hidden h-6 w-6 opacity-35 xl:block"
        color="#FFD23F"
      />
      <SparkDoodle
        className="pointer-events-none fixed left-6 top-28 z-0 hidden h-7 w-7 opacity-35 xl:block"
        color="#38B2FF"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col gap-5">
        {/* Mobile context strip */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs text-[#9BA0B8] md:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-bold text-[#F7F7FB]">{username}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={copyUserId}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-mono font-bold text-[#38B2FF]"
            >
              <span>{userId}</span>
              {copiedId ? (
                <Check className="h-3 w-3 text-[#C6F81A]" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3 opacity-75" aria-hidden="true" />
              )}
            </button>
          </div>
          <span className="shrink-0 truncate font-semibold text-[#C6F81A]">
            {dailyRank ? `#${dailyRank} · ` : ""}
            {rankTitle}
          </span>
        </div>

        {/* One-time Welcome Unique ID Banner for Newly Registered Users */}
        {showWelcomeIdCard && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#38B2FF]/45 bg-[#38B2FF]/12 px-4 py-3.5 animate-aura-message-in">
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#38B2FF]">
                Account Created — Save Your Unique ID
              </p>
              <p className="mt-1 text-sm text-[#E4E6F0]">
                Your ID is{" "}
                <span className="font-mono font-bold text-[#C6F81A]">
                  {userId}
                </span>
                . Sign back in anytime with your username or ID + 4-digit PIN.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={copyUserId}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#38B2FF] px-3 text-xs font-extrabold text-[#0C0C12] hover:bg-[#59C2FF]"
              >
                {copiedId ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onDismissWelcomeIdCard}
                aria-label="Dismiss welcome banner"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9BA0B8] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {messages.length === 0 && !isJudging && (
          <section className="my-auto flex flex-col items-center py-6 text-center sm:py-10">
            <CrownDoodle className="mb-1 h-7 w-10 -rotate-6" />
            <div className="mb-4 h-16 w-16 overflow-hidden rounded-2xl border-2 border-[#6F3BFF]/60 bg-[#15161F] shadow-[0_10px_30px_rgba(111,59,255,0.28)]">
              {avatarFailed ? (
                <div className="flex h-full w-full items-center justify-center bg-[#6F3BFF] font-display text-xl text-white">
                  AJ
                </div>
              ) : (
                <img
                  src={APP_LOGO_URL}
                  alt="Aura Judge"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <h2 className="font-display text-3xl tracking-wide text-[#F7F7FB] sm:text-4xl">
              STEP UP, <span className="text-[#C6F81A]">{username}</span>!
            </h2>
            <LimeUnderline className="mt-1 h-3 w-48 sm:w-64" />
            <p className="mt-3 max-w-md text-sm font-medium leading-relaxed text-[#C6C8D6] sm:text-[15px]">
              Drop a real moment or bold hypothetical. Every score adds up for
              today&apos;s daily rank before resetting after{" "}
              <span className="font-bold text-[#C6F81A]">11:59 AM BST</span>.
            </p>

            {/* Colorful Mini Starter Cards inspired by reference Featured Projects */}
            <div className="mt-8 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
              {EXAMPLE_CARDS.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => onSelectExample(card.text)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#15161F] text-left transition-transform duration-150 hover:-translate-y-1 hover:border-[#C6F81A]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F81A]"
                >
                  <div
                    className={`flex items-center justify-between px-3.5 py-2.5 ${card.accent}`}
                  >
                    <span className="font-display text-sm tracking-wide">
                      {card.title}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <p className="line-clamp-3 text-xs leading-relaxed text-[#C6C8D6]">
                      &ldquo;{card.text}&rdquo;
                    </p>
                    <span className="mt-2.5 text-[11px] font-bold text-[#7E849C] group-hover:text-[#C6F81A]">
                      {card.subtitle}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {messages.map((msg) => {
          if (msg.role === "user") {
            return (
              <div
                key={msg.id}
                className="flex flex-col items-end animate-aura-message-in"
              >
                <div className="mb-1.5 flex items-center gap-2 text-xs text-[#9BA0B8]">
                  <span className="font-bold text-[#E4E6F0]">{username}</span>
                  <span aria-hidden="true">·</span>
                  <time className="font-mono tabular-nums">
                    {formatTime(msg.timestamp)}
                  </time>
                </div>
                <div className="max-w-[86%] rounded-2xl rounded-tr-sm border border-[#6F3BFF]/45 bg-[#6F3BFF]/18 px-4 py-3 text-[15px] font-medium leading-relaxed text-[#F7F7FB] sm:max-w-[75%]">
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
              </div>
            );
          }

          const delta = msg.auraDelta ?? 0;
          const isPositive = delta > 0;
          const isNegative = delta < 0;

          return (
            <div
              key={msg.id}
              className="flex items-start gap-3 animate-aura-message-in"
            >
              <div className="mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#C6F81A]/35 bg-[#15161F]">
                {avatarFailed ? (
                  <div className="flex h-full w-full items-center justify-center bg-[#6F3BFF] font-display text-xs text-white">
                    AJ
                  </div>
                ) : (
                  <img
                    src={APP_LOGO_URL}
                    alt="Aura Judge"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9BA0B8]">
                  <span className="font-display text-sm tracking-wide text-[#F7F7FB]">
                    AURA JUDGE
                  </span>
                  <span aria-hidden="true">·</span>
                  <time className="font-mono tabular-nums">
                    {formatTime(msg.timestamp)}
                  </time>
                </div>

                <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-white/10 bg-[#15161F] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.35)] sm:max-w-[82%]">
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <div
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-sm font-extrabold tracking-tight tabular-nums ${
                        msg.animateIn ? "animate-aura-badge-pop" : ""
                      } ${
                        isPositive
                          ? "bg-[#C6F81A] text-[#0C0C12] shadow-[0_0_24px_rgba(198,248,26,0.35)]"
                          : isNegative
                            ? "bg-[#FF5C39] text-[#0C0C12] shadow-[0_0_24px_rgba(255,92,57,0.32)]"
                            : "bg-[#272A3A] text-[#F7F7FB]"
                      }`}
                    >
                      {isPositive ? (
                        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : isNegative ? (
                        <ArrowDownRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Minus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{formatAuraDelta(delta)}</span>
                    </div>

                    {msg.rankTitle && (
                      <span className="text-xs font-semibold text-[#9BA0B8]">
                        Rank:{" "}
                        <span className="font-bold text-[#38B2FF]">
                          {msg.rankTitle}
                        </span>
                      </span>
                    )}
                  </div>

                  <p className="text-[15px] font-medium leading-relaxed text-[#E9EAF2]">
                    {msg.text}
                  </p>

                  {typeof msg.totalAfter === "number" && (
                    <p className="mt-3 border-t border-white/8 pt-2.5 text-xs text-[#9BA0B8]">
                      Today&apos;s total:{" "}
                      <span className="font-mono font-bold tabular-nums text-[#F7F7FB]">
                        {formatAuraScore(msg.totalAfter)}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {isJudging && (
          <div className="flex items-start gap-3 animate-aura-message-in">
            <div className="mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#C6F81A]/35 bg-[#15161F]">
              {avatarFailed ? (
                <div className="flex h-full w-full items-center justify-center bg-[#6F3BFF] font-display text-xs text-white">
                  AJ
                </div>
              ) : (
                <img
                  src={APP_LOGO_URL}
                  alt="Aura Judge"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-[#15161F] px-4 py-3.5">
              <div
                className="flex items-center gap-2 text-sm font-semibold text-[#C6C8D6]"
                aria-live="polite"
              >
                <span>Weighing your aura</span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C6F81A] animate-thinking-1" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#38B2FF] animate-thinking-2" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#6F3BFF] animate-thinking-3" />
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
