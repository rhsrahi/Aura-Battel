import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  UserCheck,
  UserPlus,
} from "lucide-react";
import {
  APP_LOGO_URL,
  MAX_NAME_LENGTH,
  PIN_LENGTH,
  WIZARD_MARK_URL,
  type AuthResponse,
  type ChampionSnapshot,
  type DailyCycleInfo,
  type LeaderboardRow,
} from "../types";
import {
  formatAuraScore,
  formatCountdown,
  isValidPin,
  sanitizePinInput,
  validateUsernameInput,
} from "../lib/storage";
import {
  BoltDoodle,
  CrownDoodle,
  CyanCornerBlob,
  LimeUnderline,
  PurpleCornerBlob,
  SparkDoodle,
  SquiggleDoodle,
  StarDoodle,
} from "./Doodles";

interface EntryScreenProps {
  onAuthenticated: (data: AuthResponse, isNewAccount: boolean) => void;
  leaderboard: LeaderboardRow[];
  cycle: DailyCycleInfo | null;
  lastChampion: ChampionSnapshot | null;
}

type AuthMode = "register" | "login";

export function EntryScreen({
  onAuthenticated,
  leaderboard,
  cycle,
  lastChampion,
}: EntryScreenProps) {
  const [mode, setMode] = useState<AuthMode>("register");
  const [username, setUsername] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [availability, setAvailability] = useState<{
    checking: boolean;
    available: boolean | null;
    message: string | null;
  }>({ checking: false, available: null, message: null });

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Debounced live check for unique username availability.
  useEffect(() => {
    if (mode !== "register") return;
    const v = validateUsernameInput(username);
    if (!v.valid) {
      setAvailability({ checking: false, available: null, message: v.error });
      return;
    }

    let cancelled = false;
    setAvailability({ checking: true, available: null, message: null });
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/users/check?username=${encodeURIComponent(v.trimmed)}`
        );
        const data = (await res.json()) as {
          available?: boolean;
          error?: string | null;
        };
        if (cancelled) return;
        setAvailability({
          checking: false,
          available: Boolean(data.available),
          message: data.available
            ? "Username is available!"
            : data.error || "That username is already taken.",
        });
      } catch {
        if (cancelled) return;
        setAvailability({ checking: false, available: null, message: null });
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, mode]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setFormError(null);
    setPin("");
    setConfirmPin("");
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (mode === "register") {
      const v = validateUsernameInput(username);
      if (!v.valid) {
        setFormError(v.error || "Enter a valid unique username.");
        return;
      }
      if (availability.available === false) {
        setFormError("That username is already taken. Pick another or sign in.");
        return;
      }
      if (!isValidPin(pin)) {
        setFormError("PIN must be exactly 4 digits (0–9).");
        return;
      }
      if (pin !== confirmPin) {
        setFormError("Both 4-digit PIN fields must match.");
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: v.trimmed, pin }),
        });
        const data = (await res.json()) as AuthResponse & { error?: string };
        if (!res.ok) {
          setFormError(data.error || "Could not create account. Try again.");
          return;
        }
        onAuthenticated(data, true);
      } catch {
        setFormError("Network error. Please try again.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Sign in mode
    const cleanId = identifier.trim();
    if (!cleanId) {
      setFormError("Enter your username or unique ID (e.g. BD-XXXX).");
      return;
    }
    if (!isValidPin(pin)) {
      setFormError("PIN must be exactly 4 digits (0–9).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: cleanId, pin }),
      });
      const data = (await res.json()) as AuthResponse & { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Invalid username/ID or PIN.");
        return;
      }
      onAuthenticated(data, false);
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const countdown = cycle ? formatCountdown(cycle.nextResetAt, nowMs) : "--:--:--";

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-[#0C0C12] text-[#F7F7FB]">
      {/* Organic corner splashes inspired by the reference illustration */}
      <PurpleCornerBlob className="pointer-events-none fixed left-0 top-0 z-0 w-[240px] opacity-90 sm:w-[340px]" />
      <CyanCornerBlob className="pointer-events-none fixed bottom-0 left-0 z-0 w-[190px] opacity-75 sm:w-[270px]" />
      {/* Subtle MR Wizard 4-flame ambient glow wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_88%_18%,rgba(255,143,31,0.09),transparent_38%),radial-gradient(ellipse_at_78%_86%,rgba(240,56,56,0.08),transparent_40%),radial-gradient(ellipse_at_48%_52%,rgba(16,196,105,0.06),transparent_44%)]"
      />

      {/* Playful ambient floating doodles */}
      <StarDoodle
        className="pointer-events-none fixed right-6 top-16 z-0 hidden h-8 w-8 animate-float-gentle md:block"
        color="#FFD23F"
      />
      <BoltDoodle className="pointer-events-none fixed bottom-10 right-10 z-0 hidden h-12 w-9 rotate-12 opacity-90 lg:block" />
      <SparkDoodle
        className="pointer-events-none fixed left-[46%] top-10 z-0 hidden h-8 w-8 lg:block"
        color="#FF5C39"
      />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-5 py-10 sm:px-8 lg:py-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Hero Column */}
          <section className="flex flex-col items-start lg:col-span-7">
            {/* Playful Comic Speech Bubble */}
            <div className="relative mb-5 inline-flex items-center rounded-2xl bg-[#38B2FF] px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-[#0C0C12] shadow-[0_6px_0_rgba(12,12,18,0.65)] -rotate-2">
              <span>Daily Aura Showdown!</span>
              <span
                aria-hidden="true"
                className="absolute -bottom-2 left-6 h-4 w-4 rotate-45 bg-[#38B2FF]"
              />
            </div>

            {/* Expressive Logo + Brush Headline */}
            <div className="relative flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
              <img
                src={APP_LOGO_URL}
                alt="Aura Battle BD official logo"
                className="h-24 w-24 shrink-0 rounded-full object-cover shadow-[0_0_40px_rgba(111,59,255,0.5)] sm:h-28 sm:w-28"
              />
              <div>
                <CrownDoodle className="mb-1 ml-1 h-7 w-10 -rotate-6 sm:h-8 sm:w-11" />
                <h1 className="font-display text-[clamp(2.7rem,5.6vw,4.5rem)] leading-[0.95] tracking-wide text-[#F7F7FB] -rotate-1">
                  AURA
                  <br />
                  BATTLE <span className="text-[#C6F81A]">BD</span>
                </h1>
                <LimeUnderline className="mt-2 h-4 w-56 sm:w-72" />
              </div>
            </div>

            <p className="mt-5 max-w-lg text-[15px] font-medium leading-relaxed text-[#C6C8D6] sm:text-base">
              Pick <span className="font-bold text-[#C6F81A]">AI Battle</span>{" "}
              (solo vs judge) or{" "}
              <span className="font-bold text-[#38B2FF]">1v1 Battle</span>{" "}
              (two players head-to-head). Unique{" "}
              <span className="font-mono font-bold text-[#38B2FF]">BD-XXXX</span>{" "}
              ID, 4-digit PIN, and daily reset after{" "}
              <span className="font-bold text-[#C6F81A]">11:59 AM BST</span>.
            </p>

            {/* Unboxed feature line matching reference style */}
            <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#9BA0B8]">
              <span>Unique Username</span>
              <span className="text-[#C6F81A]" aria-hidden="true">
                •
              </span>
              <span>4-Digit PIN</span>
              <span className="text-[#C6F81A]" aria-hidden="true">
                •
              </span>
              <span>Daily Summed Aura</span>
              <span className="text-[#C6F81A]" aria-hidden="true">
                •
              </span>
              <span>Auto Reset 12:00 PM BST</span>
            </div>

            {/* Live Daily Top 3 Preview Card */}
            <div className="mt-8 w-full max-w-lg rounded-[26px] border border-white/10 bg-[#15161F]/95 p-5 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-sm">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Crown className="h-4 w-4 text-[#C6F81A]" aria-hidden="true" />
                  <h2 className="font-display text-lg tracking-wide text-[#F7F7FB]">
                    TODAY&apos;S TOP RANKS
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-[#C6F81A]">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Reset in {countdown}</span>
                </div>
              </div>

              {leaderboard.length === 0 ? (
                <p className="rounded-2xl bg-[#1E202C] px-4 py-3 text-sm text-[#9BA0B8]">
                  Today&apos;s board is fresh! Be the first player to drop a
                  scenario and take <span className="font-bold text-[#C6F81A]">#1</span>.
                </p>
              ) : (
                <ol className="space-y-2">
                  {leaderboard.slice(0, 3).map((row) => (
                    <li
                      key={row.userId}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[#1E202C] px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                            row.rank === 1
                              ? "bg-[#C6F81A] text-[#0C0C12]"
                              : row.rank === 2
                                ? "bg-[#38B2FF] text-[#0C0C12]"
                                : "bg-[#6F3BFF] text-white"
                          }`}
                        >
                          #{row.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[#F7F7FB]">
                            {row.username}
                          </div>
                          <div className="truncate font-mono text-[11px] text-[#9BA0B8]">
                            {row.userId} · {row.roundsToday}{" "}
                            {row.roundsToday === 1 ? "round" : "rounds"}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                          row.dailyAura > 0
                            ? "text-[#C6F81A]"
                            : row.dailyAura < 0
                              ? "text-[#FF5C39]"
                              : "text-[#9BA0B8]"
                        }`}
                      >
                        {formatAuraScore(row.dailyAura)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              {lastChampion && (
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/8 pt-3 text-xs text-[#9BA0B8]">
                  <span className="truncate">
                    Yesterday&apos;s Champ:{" "}
                    <span className="font-bold text-[#FFD23F]">
                      {lastChampion.username}
                    </span>{" "}
                    <span className="font-mono">({lastChampion.userId})</span>
                  </span>
                  <span className="shrink-0 font-mono font-bold tabular-nums text-[#FFD23F]">
                    {formatAuraScore(lastChampion.dailyAura)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Right Auth Card Column */}
          <section className="relative lg:col-span-5">
            <SquiggleDoodle
              className="pointer-events-none absolute -top-7 right-4 hidden h-6 w-24 lg:block"
              color="#6F3BFF"
            />
            <div className="overflow-hidden rounded-[30px] border-2 border-white/10 bg-[#15161F]/95 shadow-[0_26px_70px_rgba(0,0,0,0.65)] backdrop-blur-md">
              <div
                aria-hidden="true"
                className="wizard-flame-bar h-1 w-full opacity-90"
              />
              <div className="p-6 sm:p-7">
              {/* Segmented Auth Mode Toggle */}
              <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#0C0C12] p-1.5">
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className={`flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-xs font-bold transition-all sm:text-sm ${
                    mode === "register"
                      ? "bg-[#6F3BFF] text-white shadow-sm"
                      : "text-[#9BA0B8] hover:text-white"
                  }`}
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>New Player</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-xs font-bold transition-all sm:text-sm ${
                    mode === "login"
                      ? "bg-[#6F3BFF] text-white shadow-sm"
                      : "text-[#9BA0B8] hover:text-white"
                  }`}
                >
                  <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
              </div>

              <h2 className="font-display text-2xl tracking-wide text-[#F7F7FB]">
                {mode === "register" ? "CLAIM YOUR ID" : "WELCOME BACK"}
              </h2>
              <p className="mt-1 text-xs font-medium text-[#9BA0B8]">
                {mode === "register"
                  ? "Pick a unique username and a 4-digit PIN. We'll assign your BD player ID."
                  : "Sign in with your username or BD player ID and 4-digit PIN."}
              </p>

              <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                {mode === "register" ? (
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="reg-username"
                        className="text-xs font-bold text-[#E4E6F0]"
                      >
                        Unique username
                      </label>
                      <span className="font-mono text-[11px] tabular-nums text-[#7E849C]">
                        {username.trim().length}/{MAX_NAME_LENGTH}
                      </span>
                    </div>
                    <input
                      id="reg-username"
                      type="text"
                      autoFocus
                      autoComplete="username"
                      maxLength={MAX_NAME_LENGTH}
                      placeholder="e.g. RafiqBoss"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setFormError(null);
                      }}
                      className="h-12 w-full rounded-2xl border-2 border-white/10 bg-[#0C0C12] px-4 text-sm font-medium text-[#F7F7FB] placeholder:text-[#585E75] transition-colors focus:border-[#C6F81A] focus:outline-none"
                    />
                    <p
                      className={`mt-1.5 min-h-[16px] text-xs font-medium ${
                        availability.checking
                          ? "text-[#9BA0B8]"
                          : availability.available === true
                            ? "text-[#C6F81A]"
                            : availability.available === false || availability.message
                              ? "text-[#FF5C39]"
                              : "text-[#7E849C]"
                      }`}
                    >
                      {availability.checking
                        ? "Checking availability..."
                        : availability.message || "2–20 chars, unique across all players."}
                    </p>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#E4E6F0]"
                    >
                      <Hash className="h-3.5 w-3.5 text-[#38B2FF]" aria-hidden="true" />
                      <span>Username or Unique ID</span>
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      autoFocus
                      autoComplete="username"
                      placeholder="RafiqBoss or BD-XXXX"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setFormError(null);
                      }}
                      className="h-12 w-full rounded-2xl border-2 border-white/10 bg-[#0C0C12] px-4 text-sm font-medium text-[#F7F7FB] placeholder:text-[#585E75] transition-colors focus:border-[#38B2FF] focus:outline-none"
                    />
                  </div>
                )}

                {/* 4-Digit PIN field */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="pin-input"
                      className="flex items-center gap-1.5 text-xs font-bold text-[#E4E6F0]"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#C6F81A]" aria-hidden="true" />
                      <span>4-digit PIN</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#9BA0B8] hover:text-white"
                    >
                      {showPin ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    id="pin-input"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    maxLength={PIN_LENGTH}
                    pattern="[0-9]{4}"
                    placeholder="••••"
                    value={pin}
                    onChange={(e) => {
                      setPin(sanitizePinInput(e.target.value));
                      setFormError(null);
                    }}
                    className="h-12 w-full rounded-2xl border-2 border-white/10 bg-[#0C0C12] px-4 text-center font-mono text-xl font-bold tracking-[0.55em] text-[#C6F81A] placeholder:tracking-[0.4em] placeholder:text-[#4C5166] transition-colors focus:border-[#C6F81A] focus:outline-none"
                  />
                </div>

                {mode === "register" && (
                  <div>
                    <label
                      htmlFor="confirm-pin-input"
                      className="mb-1.5 block text-xs font-bold text-[#E4E6F0]"
                    >
                      Confirm 4-digit PIN
                    </label>
                    <input
                      id="confirm-pin-input"
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={PIN_LENGTH}
                      pattern="[0-9]{4}"
                      placeholder="••••"
                      value={confirmPin}
                      onChange={(e) => {
                        setConfirmPin(sanitizePinInput(e.target.value));
                        setFormError(null);
                      }}
                      className="h-12 w-full rounded-2xl border-2 border-white/10 bg-[#0C0C12] px-4 text-center font-mono text-xl font-bold tracking-[0.55em] text-[#C6F81A] placeholder:tracking-[0.4em] placeholder:text-[#4C5166] transition-colors focus:border-[#C6F81A] focus:outline-none"
                    />
                  </div>
                )}

                {formError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[#FF5C39]/40 bg-[#FF5C39]/12 px-3.5 py-2.5 text-xs font-semibold text-[#FFB5A4]"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#C6F81A] px-6 text-sm font-extrabold text-[#0C0C12] shadow-[0_6px_0_rgba(111,59,255,0.45)] transition-all duration-150 hover:bg-[#D5FF3E] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? "Loading..."
                      : mode === "register"
                        ? "Join the Battle"
                        : "Enter Arena"}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </form>
              </div>
            </div>

            {/* Subtle MR Wizard flame mark signature */}
            <div className="mt-4 flex items-center justify-center gap-2 text-[11px] font-semibold text-[#7E849C]">
              <span className="wizard-flame-ring inline-flex h-6 w-6 items-center justify-center rounded-full p-[1.5px]">
                <img
                  src={WIZARD_MARK_URL}
                  alt="MR Wizard elemental flame mark"
                  className="h-full w-full rounded-full bg-white object-cover"
                />
              </span>
              <span>Powered by MR Wizard flame energy</span>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
