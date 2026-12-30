import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Crown,
  LogOut,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Swords,
  Users,
} from "lucide-react";
import {
  APP_LOGO_URL,
  MAX_SCENARIO_LENGTH,
  type BattleRoomView,
  type OpenBattleSummary,
  type UserAccount,
} from "../types";
import { formatAuraDelta, formatAuraScore } from "../lib/storage";

interface PvpArenaProps {
  token: string;
  user: UserAccount;
  onLeaderboardDirty: () => void;
  onMatchFinished?: (room: BattleRoomView) => void;
}

export function PvpArena({
  token,
  user,
  onLeaderboardDirty,
  onMatchFinished,
}: PvpArenaProps) {
  const [openRooms, setOpenRooms] = useState<OpenBattleSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [room, setRoom] = useState<BattleRoomView | null>(null);
  const [scenario, setScenario] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const lastJudgedCountRef = useRef(0);
  const savedFinishedRef = useRef<string | null>(null);

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch("/api/battles/open");
      if (!res.ok) return;
      const data = (await res.json()) as { rooms?: OpenBattleSummary[] };
      setOpenRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch {
      // ignore transient error
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (room) return;
    void fetchOpenRooms();
    const id = window.setInterval(() => void fetchOpenRooms(), 5000);
    return () => window.clearInterval(id);
  }, [room, fetchOpenRooms]);

  // Subscribe to real-time SSE stream for the active battle room using fetch + Bearer header.
  useEffect(() => {
    const code = room?.code;
    if (!code) return;

    const controller = new AbortController();
    let reconnectTimer = 0;
    let active = true;

    async function connect() {
      try {
        const res = await fetch(`/api/battles/${encodeURIComponent(code!)}/events`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          if (res.status === 404 && active) {
            setRoom(null);
            setError("That battle room closed.");
          }
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (active) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const chunk of events) {
            const lines = chunk.split("\n");
            for (const line of lines) {
              if (!line.startsWith("data: ")) continue;
              try {
                const nextRoom = JSON.parse(line.slice(6)) as BattleRoomView;
                setRoom(nextRoom);
                if (nextRoom.lastError) setError(nextRoom.lastError);
                if (nextRoom.rounds.length > lastJudgedCountRef.current) {
                  lastJudgedCountRef.current = nextRoom.rounds.length;
                  onLeaderboardDirty();
                }
                if (
                  nextRoom.status === "FINISHED" &&
                  savedFinishedRef.current !== `${nextRoom.code}_${nextRoom.updatedAt}`
                ) {
                  savedFinishedRef.current = `${nextRoom.code}_${nextRoom.updatedAt}`;
                  onMatchFinished?.(nextRoom);
                }
              } catch {
                // ignore malformed frame
              }
            }
          }
        }
      } catch {
        // Reconnect gently on transient disconnect.
      }

      if (active && !controller.signal.aborted) {
        reconnectTimer = window.setTimeout(() => void connect(), 2000);
      }
    }

    void connect();

    return () => {
      active = false;
      window.clearTimeout(reconnectTimer);
      controller.abort();
    };
  }, [room?.code, token, onLeaderboardDirty, onMatchFinished]);

  async function handleCreateRoom() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/battles/create", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { room?: BattleRoomView; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || "Could not create room.");
        return;
      }
      lastJudgedCountRef.current = data.room.rounds.length;
      setRoom(data.room);
      setScenario("");
    } catch {
      setError("Network error while creating room.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinRoom(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setError("Enter a room code to join.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/battles/${encodeURIComponent(code)}/join`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { room?: BattleRoomView; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || "Could not join room.");
        return;
      }
      lastJudgedCountRef.current = data.room.rounds.length;
      setRoom(data.room);
      setJoinCode("");
      setScenario("");
    } catch {
      setError("Network error while joining room.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitScenario(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!room || submitting) return;
    const clean = scenario.trim();
    if (!clean || clean.length > MAX_SCENARIO_LENGTH) return;

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/battles/${encodeURIComponent(room.code)}/submit`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ scenario: clean }),
        }
      );
      const data = (await res.json()) as { room?: BattleRoomView; error?: string };
      if (!res.ok || !data.room) {
        setError(data.error || "Could not submit scenario.");
        return;
      }
      setRoom(data.room);
      setScenario("");
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleNextRound() {
    if (!room) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/battles/${encodeURIComponent(room.code)}/next`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = (await res.json()) as { room?: BattleRoomView };
      if (res.ok && data.room) setRoom(data.room);
    } catch {
      setError("Could not start next round.");
    }
  }

  async function handleRematch() {
    if (!room) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/battles/${encodeURIComponent(room.code)}/rematch`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = (await res.json()) as { room?: BattleRoomView };
      if (res.ok && data.room) {
        if (data.room.rounds.length === 0) lastJudgedCountRef.current = 0;
        setRoom(data.room);
        setScenario("");
      }
    } catch {
      setError("Could not request rematch.");
    }
  }

  async function handleLeaveRoom() {
    if (!room) return;
    const code = room.code;
    setRoom(null);
    setScenario("");
    setError(null);
    lastJudgedCountRef.current = 0;
    try {
      await fetch(`/api/battles/${encodeURIComponent(code)}/leave`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // ignore
    }
    void fetchOpenRooms();
  }

  async function copyRoomCode() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  }

  // --- LOBBY VIEW ---
  if (!room) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-7 flex flex-col items-center text-center">
            <img
              src={APP_LOGO_URL}
              alt="Aura Battle BD"
              className="mb-3 h-20 w-20 rounded-full object-cover shadow-[0_0_32px_rgba(111,59,255,0.45)]"
            />
            <h2 className="font-display text-3xl tracking-wide text-[#F7F7FB] sm:text-4xl">
              1v1 <span className="text-[#38B2FF]">AURA</span>{" "}
              <span className="text-[#FF5C39]">DUEL</span>
            </h2>
            <p className="mt-2 max-w-md text-sm font-medium text-[#C6C8D6]">
              Two players face off across 3 blind rounds. Aura Judge reveals
              both scenarios at once, updates the Daily Board, and crowns the
              winner with <span className="font-mono font-bold text-[#C6F81A]">+100</span>{" "}
              bonus aura!
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center gap-2 rounded-2xl border border-[#FF5C39]/45 bg-[#FF5C39]/12 px-4 py-3 text-sm font-semibold text-[#FFB5A4]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#FF5C39]" />
              <span>{error}</span>
            </div>
          )}

          {/* Create / Join Split Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-[24px] border-2 border-[#C6F81A]/35 bg-[#15161F] p-5">
              <div>
                <div className="mb-2 flex items-center gap-2 text-[#C6F81A]">
                  <Swords className="h-5 w-5" aria-hidden="true" />
                  <h3 className="font-display text-xl tracking-wide">
                    CREATE ROOM
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-[#9BA0B8]">
                  Start a private or open 3-round battle room and share your
                  5-character code with a friend.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCreateRoom()}
                className="mt-5 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#C6F81A] px-5 text-sm font-extrabold text-[#0C0C12] transition-colors hover:bg-[#D5FF3E] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create 1v1 Room</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleJoinRoom(joinCode);
              }}
              className="flex flex-col justify-between rounded-[24px] border-2 border-[#38B2FF]/35 bg-[#15161F] p-5"
            >
              <div>
                <div className="mb-2 flex items-center gap-2 text-[#38B2FF]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                  <h3 className="font-display text-xl tracking-wide">
                    JOIN BY CODE
                  </h3>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Enter code (e.g. K7M2Q)"
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                  }
                  className="mt-2 h-11 w-full rounded-xl border-2 border-white/10 bg-[#0C0C12] px-3.5 text-center font-mono text-base font-bold tracking-[0.2em] text-[#38B2FF] placeholder:text-xs placeholder:tracking-normal placeholder:text-[#585E75] focus:border-[#38B2FF] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || joinCode.trim().length < 3}
                className="mt-4 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#38B2FF] px-5 text-sm font-extrabold text-[#0C0C12] transition-colors hover:bg-[#5BC2FF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Join Battle</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          {/* Open Live Lobbies */}
          <div className="mt-6 rounded-[24px] border border-white/10 bg-[#15161F] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg tracking-wide text-[#F7F7FB]">
                OPEN LOBBIES
              </h3>
              <button
                type="button"
                onClick={() => void fetchOpenRooms()}
                disabled={loadingRooms}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#9BA0B8] hover:text-[#C6F81A]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingRooms ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            {openRooms.length === 0 ? (
              <p className="rounded-xl bg-[#0C0C12]/70 px-4 py-5 text-center text-sm text-[#7E849C]">
                No open rooms right now. Create one above and invite a friend!
              </p>
            ) : (
              <ul className="space-y-2">
                {openRooms.map((r) => {
                  const isMine = r.hostUserId === user.id;
                  return (
                    <li
                      key={r.code}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-[#1E202C] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#F7F7FB]">
                          {r.hostUsername}{" "}
                          {isMine && (
                            <span className="text-xs font-bold text-[#C6F81A]">
                              (your room)
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-[#9BA0B8]">
                          Code: {r.code} · {r.hostUserId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleJoinRoom(r.code)}
                        className="shrink-0 cursor-pointer rounded-full bg-[#C6F81A] px-4 py-2 text-xs font-extrabold text-[#0C0C12] hover:bg-[#D5FF3E]"
                      >
                        {isMine ? "Re-enter" : "Battle"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- ACTIVE ROOM ---
  const mySlot = room.mySide === "p1" ? room.p1 : room.p2;
  const oppSlot = room.mySide === "p1" ? room.p2 : room.p1;
  const latestRound =
    room.rounds.length > 0 ? room.rounds[room.rounds.length - 1] : null;
  const myLabel = mySlot?.username ?? user.username;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Top VS Scoreboard Bar */}
      <div className="relative shrink-0 border-b border-white/10 bg-[#15161F]/90 px-4 py-3 sm:px-6">
        <div
          aria-hidden="true"
          className="wizard-flame-bar pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-85"
        />
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
          {/* Player 1 (Blue Flame Side) */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#38B2FF] font-display text-sm text-[#0C0C12]">
              P1
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-[#F7F7FB]">
                {room.p1.username}
                {room.mySide === "p1" && (
                  <span className="ml-1.5 text-[10px] text-[#38B2FF]">YOU</span>
                )}
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-[#38B2FF]">
                {formatAuraScore(room.p1.matchAura)} · {room.p1.roundWins}W
              </div>
            </div>
          </div>

          {/* Center VS & Round Status */}
          <div className="flex shrink-0 flex-col items-center px-2">
            <span className="font-display text-base tracking-wide text-[#C6F81A] sm:text-lg">
              VS
            </span>
            <span className="font-mono text-[10px] font-bold text-[#9BA0B8]">
              RD {room.currentRound}/{room.maxRounds} · {room.code}
            </span>
          </div>

          {/* Player 2 (Coral/Red Flame Side) */}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5 text-right">
            {room.p2 ? (
              <>
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-[#F7F7FB]">
                    {room.mySide === "p2" && (
                      <span className="mr-1.5 text-[10px] text-[#FF5C39]">
                        YOU
                      </span>
                    )}
                    {room.p2.username}
                  </div>
                  <div className="font-mono text-xs font-bold tabular-nums text-[#FF5C39]">
                    {room.p2.roundWins}W · {formatAuraScore(room.p2.matchAura)}
                  </div>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF5C39] font-display text-sm text-[#0C0C12]">
                  P2
                </div>
              </>
            ) : (
              <span className="text-xs font-semibold text-[#7E849C]">
                Waiting...
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleLeaveRoom()}
            title="Leave battle room"
            aria-label="Leave battle room"
            className="ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/10 text-[#9BA0B8] hover:border-[#FF5C39]/50 hover:text-[#FF5C39]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Battle Stage */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-2xl border border-[#FF5C39]/45 bg-[#FF5C39]/12 px-4 py-3 text-sm font-semibold text-[#FFB5A4]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-[#FF5C39]" />
              <span>{error}</span>
            </div>
          )}

          {room.opponentLeft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FFD23F]/40 bg-[#FFD23F]/10 px-4 py-3 text-sm text-[#FFD23F]">
              <span className="font-bold">Your opponent left the room.</span>
              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                className="cursor-pointer rounded-full bg-[#FFD23F] px-4 py-1.5 text-xs font-extrabold text-[#0C0C12]"
              >
                Back to Lobby
              </button>
            </div>
          )}

          {/* WAITING FOR OPPONENT */}
          {room.status === "WAITING" && (
            <div className="my-auto flex flex-col items-center rounded-[28px] border border-white/10 bg-[#15161F] px-6 py-10 text-center">
              <img
                src={APP_LOGO_URL}
                alt="Aura Battle BD"
                className="mb-4 h-24 w-24 animate-float-gentle rounded-full object-cover shadow-[0_0_38px_rgba(56,178,255,0.45)]"
              />
              <h3 className="font-display text-2xl tracking-wide text-[#F7F7FB] sm:text-3xl">
                WAITING FOR CHALLENGER
              </h3>
              <p className="mt-2 max-w-sm text-sm text-[#9BA0B8]">
                Share this room code with a friend (or wait for someone to join
                from Open Lobbies):
              </p>
              <div className="mt-5 flex items-center gap-3 rounded-2xl border-2 border-[#C6F81A]/50 bg-[#0C0C12] px-5 py-3">
                <span className="font-mono text-3xl font-extrabold tracking-[0.22em] text-[#C6F81A]">
                  {room.code}
                </span>
                <button
                  type="button"
                  onClick={() => void copyRoomCode()}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#C6F81A] px-3.5 text-xs font-extrabold text-[#0C0C12] hover:bg-[#D5FF3E]"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ROUND INPUT (BLIND SUBMISSION) */}
          {room.status === "ROUND_INPUT" && oppSlot && (
            <div className="rounded-[26px] border border-white/10 bg-[#15161F] p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-2xl tracking-wide text-[#F7F7FB]">
                    ROUND {room.currentRound} — SECRET DROP
                  </h3>
                  <p className="text-xs text-[#9BA0B8]">
                    Both scenarios stay hidden until both players lock in!
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                    oppSlot.submitted
                      ? "bg-[#C6F81A]/18 text-[#C6F81A]"
                      : "bg-[#1E202C] text-[#9BA0B8]"
                  }`}
                >
                  {oppSlot.submitted
                    ? `${oppSlot.username} locked in!`
                    : `${oppSlot.username} is writing...`}
                </span>
              </div>

              {mySlot?.submitted ? (
                <div className="rounded-2xl border border-[#38B2FF]/40 bg-[#38B2FF]/10 p-5 text-center">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#38B2FF]">
                    Your Scenario Is Locked In
                  </p>
                  <p className="mt-2 text-sm font-medium text-[#F7F7FB]">
                    &ldquo;{mySlot.myScenario}&rdquo;
                  </p>
                  <p className="mt-3 text-xs text-[#9BA0B8]">
                    Waiting for {oppSlot.username} to lock in so Aura Judge can
                    crown Round {room.currentRound}...
                  </p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmitScenario(e)}>
                  <textarea
                    rows={3}
                    maxLength={MAX_SCENARIO_LENGTH}
                    value={scenario}
                    onChange={(e) => setScenario(e.target.value)}
                    placeholder={`Drop your best flex or funniest moment to beat ${oppSlot.username}...`}
                    className="w-full resize-none rounded-2xl border-2 border-white/10 bg-[#0C0C12] p-4 text-[15px] font-medium leading-relaxed text-[#F7F7FB] placeholder:text-[#585E75] focus:border-[#C6F81A] focus:outline-none"
                  />
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-bold tabular-nums text-[#9BA0B8]">
                      {scenario.length} / {MAX_SCENARIO_LENGTH}
                    </span>
                    <button
                      type="submit"
                      disabled={submitting || scenario.trim().length === 0}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#C6F81A] px-6 text-sm font-extrabold text-[#0C0C12] hover:bg-[#D5FF3E] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Swords className="h-4 w-4" />
                      <span>{submitting ? "Locking in..." : "Lock In Scenario"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* JUDGING */}
          {room.status === "JUDGING" && (
            <div className="flex flex-col items-center rounded-[26px] border border-[#6F3BFF]/45 bg-[#15161F] px-6 py-12 text-center">
              <img
                src={APP_LOGO_URL}
                alt="Aura Judge"
                className="mb-4 h-20 w-20 animate-float-gentle rounded-full object-cover shadow-[0_0_32px_rgba(198,248,26,0.4)]"
              />
              <h3 className="font-display text-2xl tracking-wide text-[#C6F81A]">
                CLASHING SCENARIOS...
              </h3>
              <p className="mt-2 text-sm text-[#C6C8D6]">
                Aura Judge is weighing both {room.p1.username} and{" "}
                {room.p2?.username}&apos;s drops side-by-side!
              </p>
            </div>
          )}

          {/* ROUND REVEAL */}
          {room.status === "ROUND_REVEAL" && latestRound && (
            <RoundClashCard
              round={latestRound}
              p1Name={room.p1.username}
              p2Name={room.p2?.username ?? "Player 2"}
              action={
                <button
                  type="button"
                  onClick={() => void handleNextRound()}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#C6F81A] px-6 text-sm font-extrabold text-[#0C0C12] hover:bg-[#D5FF3E]"
                >
                  <span>Start Round {room.currentRound + 1}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              }
            />
          )}

          {/* MATCH FINISHED */}
          {room.status === "FINISHED" && (
            <div className="space-y-4">
              <div className="flex flex-col items-center rounded-[28px] border-2 border-[#C6F81A]/50 bg-[#15161F] px-6 py-8 text-center shadow-[0_0_40px_rgba(198,248,26,0.16)]">
                <Crown className="mb-2 h-10 w-10 text-[#FFD23F]" />
                <h3 className="font-display text-3xl tracking-wide text-[#F7F7FB] sm:text-4xl">
                  {room.matchWinner === "draw"
                    ? "EPIC DRAW!"
                    : `${
                        room.matchWinner === "p1"
                          ? room.p1.username
                          : room.p2?.username
                      } WINS!`}
                </h3>
                <p className="mt-2 text-sm font-semibold text-[#C6C8D6]">
                  Final Aura:{" "}
                  <span className="font-mono font-bold text-[#38B2FF]">
                    {room.p1.username} {formatAuraScore(room.p1.matchAura)}
                  </span>{" "}
                  vs{" "}
                  <span className="font-mono font-bold text-[#FF5C39]">
                    {room.p2?.username}{" "}
                    {formatAuraScore(room.p2?.matchAura ?? 0)}
                  </span>
                </p>
                {room.bonusAwarded > 0 && (
                  <p className="mt-1.5 font-mono text-xs font-extrabold text-[#C6F81A]">
                    +{room.bonusAwarded} BONUS AURA added to Daily Board!
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleRematch()}
                    disabled={Boolean(mySlot?.wantsRematch)}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#C6F81A] px-6 text-sm font-extrabold text-[#0C0C12] hover:bg-[#D5FF3E] disabled:opacity-65"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>
                      {mySlot?.wantsRematch
                        ? `Waiting for ${oppSlot?.username ?? "opponent"}...`
                        : "Rematch"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLeaveRoom()}
                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#1E202C] px-5 text-sm font-bold text-[#F7F7FB] hover:bg-[#272A3A]"
                  >
                    <span>Back to Lobby</span>
                  </button>
                </div>
              </div>

              {latestRound && (
                <RoundClashCard
                  round={latestRound}
                  p1Name={room.p1.username}
                  p2Name={room.p2?.username ?? "Player 2"}
                />
              )}
            </div>
          )}

          {/* Previous Rounds Recap */}
          {room.rounds.length > 0 && room.status !== "WAITING" && (
            <div className="mt-2 space-y-3">
              <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#7E849C]">
                Battle History ({myLabel})
              </h4>
              {[...room.rounds]
                .reverse()
                .filter((r) => !(room.status === "ROUND_REVEAL" && r.round === latestRound?.round) && !(room.status === "FINISHED" && r.round === latestRound?.round))
                .map((r) => (
                  <RoundClashCard
                    key={r.round}
                    round={r}
                    p1Name={room.p1.username}
                    p2Name={room.p2?.username ?? "Player 2"}
                    compact
                  />
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DeltaStamp({ delta }: { delta: number }) {
  const isPos = delta > 0;
  const isNeg = delta < 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums animate-aura-badge-pop ${
        isPos
          ? "bg-[#C6F81A] text-[#0C0C12]"
          : isNeg
            ? "bg-[#FF5C39] text-[#0C0C12]"
            : "bg-[#272A3A] text-[#F7F7FB]"
      }`}
    >
      {isPos ? (
        <ArrowUpRight className="h-3.5 w-3.5" />
      ) : isNeg ? (
        <ArrowDownRight className="h-3.5 w-3.5" />
      ) : (
        <Minus className="h-3.5 w-3.5" />
      )}
      <span>{formatAuraDelta(delta)}</span>
    </span>
  );
}

function RoundClashCard({
  round,
  p1Name,
  p2Name,
  action,
  compact = false,
}: {
  round: BattleRoomView["rounds"][number];
  p1Name: string;
  p2Name: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-[24px] border border-white/10 bg-[#15161F] ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] font-bold text-[#9BA0B8]">
            ROUND {round.round}
          </span>
          <h4 className="font-display text-lg tracking-wide text-[#F7F7FB] sm:text-xl">
            {round.verdictHeadline}
          </h4>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-extrabold ${
            round.winner === "p1"
              ? "bg-[#38B2FF]/20 text-[#38B2FF]"
              : round.winner === "p2"
                ? "bg-[#FF5C39]/20 text-[#FF5C39]"
                : "bg-white/10 text-[#E4E6F0]"
          }`}
        >
          {round.winner === "draw"
            ? "Draw"
            : `${round.winner === "p1" ? p1Name : p2Name} won`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div
          className={`rounded-2xl border p-3.5 ${
            round.winner === "p1"
              ? "border-[#38B2FF]/55 bg-[#38B2FF]/10"
              : "border-white/8 bg-[#0C0C12]/70"
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-extrabold text-[#38B2FF]">
              {p1Name}
            </span>
            <DeltaStamp delta={round.p1Delta} />
          </div>
          <p className="text-sm font-medium text-[#F7F7FB]">
            &ldquo;{round.p1Scenario}&rdquo;
          </p>
          <p className="mt-2 border-t border-white/8 pt-2 text-xs text-[#C6C8D6]">
            {round.p1Roast}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-3.5 ${
            round.winner === "p2"
              ? "border-[#FF5C39]/55 bg-[#FF5C39]/10"
              : "border-white/8 bg-[#0C0C12]/70"
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-extrabold text-[#FF5C39]">
              {p2Name}
            </span>
            <DeltaStamp delta={round.p2Delta} />
          </div>
          <p className="text-sm font-medium text-[#F7F7FB]">
            &ldquo;{round.p2Scenario}&rdquo;
          </p>
          <p className="mt-2 border-t border-white/8 pt-2 text-xs text-[#C6C8D6]">
            {round.p2Roast}
          </p>
        </div>
      </div>

      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
