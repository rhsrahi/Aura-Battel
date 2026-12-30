import { useCallback, useEffect, useState } from "react";
import { Bot, Swords } from "lucide-react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  COOLDOWN_SECONDS,
  DEFAULT_RANK_TITLE,
  MAX_SCENARIO_LENGTH,
  type AuthResponse,
  type BattleMode,
  type BattleRoomView,
  type ChampionSnapshot,
  type ChatMessage,
  type DailyCycleInfo,
  type JudgeApiError,
  type JudgeApiSuccess,
  type LeaderboardResponse,
  type LeaderboardRow,
  type UserAccount,
} from "./types";
import { clampAuraDelta } from "./lib/storage";
import { auth, googleProvider } from "./lib/firebase";
import {
  loadCloudMatchCount,
  saveAiMessageToCloud,
  saveMatchResultToCloud,
  syncPlayerAndDailyRank,
} from "./lib/firestoreSync";
import { EntryScreen } from "./components/EntryScreen";
import { AuraHeader } from "./components/AuraHeader";
import { ChatThread } from "./components/ChatThread";
import { ScenarioComposer } from "./components/ScenarioComposer";
import { LeaderboardDrawer } from "./components/LeaderboardDrawer";
import { PvpArena } from "./components/PvpArena";

const RATE_LIMIT_MSG = "Bot is cooling down—try again in a moment.";
const BROKEN_METER_MSG = "That scenario broke the aura meter—try rephrasing it.";

function createTempId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  // Keep auth Bearer token strictly in React memory (never localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showWelcomeIdCard, setShowWelcomeIdCard] = useState(false);

  const [cycle, setCycle] = useState<DailyCycleInfo | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [lastChampion, setLastChampion] = useState<ChampionSnapshot | null>(null);
  const [refreshingBoard, setRefreshingBoard] = useState(false);

  const [mode, setMode] = useState<BattleMode>("ai");
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );

  // Firebase Auth / Firestore Cloud Sync state
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudSavedMatches, setCloudSavedMatches] = useState(0);

  const [scenarioInput, setScenarioInput] = useState("");
  const [isJudging, setIsJudging] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pulseState, setPulseState] = useState<{
    dir: "pos" | "neg" | null;
    seq: number;
  }>({ dir: null, seq: 0 });

  const fetchLeaderboard = useCallback(async () => {
    setRefreshingBoard(true);
    try {
      const res = await fetch("/api/leaderboard");
      if (!res.ok) return;
      const data = (await res.json()) as LeaderboardResponse;
      setCycle(data.cycle);
      setLeaderboard(data.leaderboard);
      setLastChampion(data.lastChampion);
      // Sync current user's daily rank / reset state if logged in
      setUser((prev) => {
        if (!prev) return prev;
        const row = data.leaderboard.find((r) => r.userId === prev.id);
        if (!row) {
          return {
            ...prev,
            dailyAura: 0,
            dailyRank: null,
            roundsToday: 0,
            rankTitle: DEFAULT_RANK_TITLE,
          };
        }
        return {
          ...prev,
          dailyAura: row.dailyAura,
          dailyRank: row.rank,
          roundsToday: row.roundsToday,
          rankTitle: row.rankTitle,
        };
      });
    } catch {
      // Keep last known leaderboard on transient network hiccups.
    } finally {
      setRefreshingBoard(false);
    }
  }, []);

  // Load live public daily leaderboard on mount and refresh every 30s.
  useEffect(() => {
    void fetchLeaderboard();
    const id = window.setInterval(() => {
      void fetchLeaderboard();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [fetchLeaderboard]);

  // Trigger an automatic refresh right when the 11:59 AM BST reset timestamp passes.
  useEffect(() => {
    if (!cycle) return;
    const msUntilReset = cycle.nextResetAt - Date.now();
    if (msUntilReset <= 0) return;
    const safeDelay = Math.min(msUntilReset + 1200, 2_147_483_000);
    const id = window.setTimeout(() => {
      setMessages([]);
      void fetchLeaderboard();
    }, safeDelay);
    return () => window.clearTimeout(id);
  }, [cycle, fetchLeaderboard]);

  // Track Firebase Auth readiness & current signed-in Google user.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      if (!nextUser) {
        setCloudSavedMatches(0);
      }
    });
    return unsubscribe;
  }, []);

  // Load saved match count once Firebase Auth is ready.
  useEffect(() => {
    if (!firebaseUser?.uid) return;
    let cancelled = false;
    void loadCloudMatchCount(firebaseUser.uid)
      .then((count) => {
        if (!cancelled) setCloudSavedMatches(count);
      })
      .catch(() => {
        // Error already logged by handleFirestoreError
      });
    return () => {
      cancelled = true;
    };
  }, [firebaseUser?.uid]);

  // 1-second tick for the 5-second send cooldown timer.
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timerId = window.setTimeout(() => {
      setCooldownRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timerId);
  }, [cooldownRemaining]);

  function handleAuthenticated(data: AuthResponse, isNewAccount: boolean) {
    setToken(data.token);
    setUser(data.user);
    setMessages(
      data.messages.map((m) => ({
        ...m,
        animateIn: false,
      }))
    );
    setCycle(data.cycle);
    setLeaderboard(data.leaderboard);
    setLastChampion(data.lastChampion);
    setShowWelcomeIdCard(isNewAccount);
    setScenarioInput("");
    setErrorMessage(null);
    setCooldownRemaining(0);
    setPulseState({ dir: null, seq: 0 });
    if (firebaseUser?.uid && firebaseUser.emailVerified && data.cycle?.cycleId) {
      void syncPlayerAndDailyRank(
        firebaseUser.uid,
        data.user,
        data.cycle.cycleId
      ).catch(() => setCloudError("Cloud sync paused. Try reconnecting."));
    }
  }

  async function handleConnectCloud() {
    setCloudError(null);
    setCloudBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user && user && cycle?.cycleId) {
        await syncPlayerAndDailyRank(cred.user.uid, user, cycle.cycleId);
        const count = await loadCloudMatchCount(cred.user.uid);
        setCloudSavedMatches(count);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sign-in cancelled.";
      if (!msg.includes("popup-closed-by-user")) {
        setCloudError("Could not connect Firebase Cloud. Try again.");
      }
    } finally {
      setCloudBusy(false);
    }
  }

  async function handleDisconnectCloud() {
    setCloudBusy(true);
    setCloudError(null);
    try {
      await signOut(auth);
    } catch {
      // ignore
    } finally {
      setCloudBusy(false);
    }
  }

  const handleMatchFinished = useCallback(
    (room: BattleRoomView) => {
      if (!firebaseUser?.uid || !firebaseUser.emailVerified || !cycle?.cycleId) {
        return;
      }
      void saveMatchResultToCloud(firebaseUser.uid, cycle.cycleId, room)
        .then(() => setCloudSavedMatches((c) => c + 1))
        .catch(() => setCloudError("Could not save match to Firebase."));
    },
    [firebaseUser?.uid, firebaseUser?.emailVerified, cycle?.cycleId]
  );

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors on logout
    }
    setToken(null);
    setUser(null);
    setMessages([]);
    setShowWelcomeIdCard(false);
    setScenarioInput("");
    setErrorMessage(null);
    setCooldownRemaining(0);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setLeaderboardOpen(false);
    }
    void fetchLeaderboard();
  }

  async function handleSubmitScenario() {
    if (!token || !user || isJudging || cooldownRemaining > 0) return;

    const cleanScenario = scenarioInput.trim();
    if (cleanScenario.length === 0 || cleanScenario.length > MAX_SCENARIO_LENGTH) {
      return;
    }

    setErrorMessage(null);
    setIsJudging(true);
    setCooldownRemaining(COOLDOWN_SECONDS);

    const tempUserMsg: ChatMessage = {
      id: createTempId(),
      role: "user",
      text: cleanScenario,
      timestamp: Date.now(),
    };

    setScenarioInput("");
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const response = await fetch("/api/judge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ scenario: cleanScenario }),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const apiError = payload as Partial<JudgeApiError> | null;
        if (response.status === 401) {
          setErrorMessage("Session expired. Sign in again with your 4-digit PIN.");
          setToken(null);
          setUser(null);
          return;
        }
        if (response.status === 429) {
          setErrorMessage(RATE_LIMIT_MSG);
        } else if (response.status === 422) {
          setErrorMessage(BROKEN_METER_MSG);
        } else if (apiError?.error && typeof apiError.error === "string") {
          setErrorMessage(apiError.error);
        } else {
          setErrorMessage(BROKEN_METER_MSG);
        }
        return;
      }

      const data = payload as Partial<JudgeApiSuccess> | null;
      const rawDelta =
        typeof data?.aura_delta === "number" ? data.aura_delta : Number.NaN;
      const rankTitle =
        typeof data?.rank_title === "string" ? data.rank_title.trim() : "";
      const judgment =
        typeof data?.judgment === "string" ? data.judgment.trim() : "";
      const nextDailyAura =
        typeof data?.dailyAura === "number" && Number.isFinite(data.dailyAura)
          ? Math.round(data.dailyAura)
          : user.dailyAura + clampAuraDelta(rawDelta);

      if (!Number.isFinite(rawDelta) || !rankTitle || !judgment) {
        setErrorMessage(BROKEN_METER_MSG);
        return;
      }

      const clampedDelta = clampAuraDelta(rawDelta);
      const botMsg: ChatMessage = {
        id: createTempId(),
        role: "bot",
        text: judgment,
        timestamp: Date.now(),
        auraDelta: clampedDelta,
        rankTitle,
        totalAfter: nextDailyAura,
        animateIn: true,
      };

      setMessages((prev) =>
        data?.cycleResetHappened ? [tempUserMsg, botMsg] : [...prev, botMsg]
      );
      setUser((prev) =>
        prev
          ? {
              ...prev,
              dailyAura: nextDailyAura,
              rankTitle,
              roundsToday:
                typeof data?.roundsToday === "number"
                  ? data.roundsToday
                  : prev.roundsToday + 1,
              dailyRank:
                typeof data?.dailyRank === "number"
                  ? data.dailyRank
                  : prev.dailyRank,
            }
          : prev
      );

      if (data?.cycle) setCycle(data.cycle);
      if (Array.isArray(data?.leaderboard)) setLeaderboard(data.leaderboard);
      if (data?.lastChampion !== undefined) setLastChampion(data.lastChampion);

      setPulseState((prev) => ({
        dir: clampedDelta > 0 ? "pos" : clampedDelta < 0 ? "neg" : null,
        seq: prev.seq + 1,
      }));

      // Mirror AI verdict and updated daily rank to Firestore if Cloud Sync is connected.
      const activeCycleId = data?.cycle?.cycleId ?? cycle?.cycleId;
      if (firebaseUser?.uid && firebaseUser.emailVerified && activeCycleId) {
        const syncedAccount: UserAccount = {
          ...user,
          dailyAura: nextDailyAura,
          rankTitle,
          roundsToday:
            typeof data?.roundsToday === "number"
              ? data.roundsToday
              : user.roundsToday + 1,
          dailyRank:
            typeof data?.dailyRank === "number"
              ? data.dailyRank
              : user.dailyRank,
        };
        void Promise.all([
          syncPlayerAndDailyRank(firebaseUser.uid, syncedAccount, activeCycleId),
          saveAiMessageToCloud(firebaseUser.uid, activeCycleId, tempUserMsg),
          saveAiMessageToCloud(firebaseUser.uid, activeCycleId, botMsg),
        ]).catch(() => {
          setCloudError("Latest round could not sync to Firebase.");
        });
      }
    } catch {
      setErrorMessage(BROKEN_METER_MSG);
    } finally {
      setIsJudging(false);
    }
  }

  if (!token || !user) {
    return (
      <EntryScreen
        onAuthenticated={handleAuthenticated}
        leaderboard={leaderboard}
        cycle={cycle}
        lastChampion={lastChampion}
      />
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0C0C12] text-[#F7F7FB]">
      <div className="flex min-w-0 flex-1 flex-col">
        <AuraHeader
          username={user.username}
          userId={user.id}
          dailyAura={user.dailyAura}
          dailyRank={user.dailyRank}
          rankTitle={user.rankTitle}
          lastPulseDir={pulseState.dir}
          lastPulseSeq={pulseState.seq}
          leaderboardOpen={leaderboardOpen}
          playerCount={leaderboard.length}
          onToggleLeaderboard={() => setLeaderboardOpen((open) => !open)}
        />

        {/* 2-Mode Switcher Bar: AI Battle vs 1v1 Player Battle */}
        <div className="shrink-0 border-b border-white/10 bg-[#0C0C12] px-4 py-2 sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setMode("ai")}
              className={`flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full text-xs font-extrabold transition-all sm:max-w-[220px] sm:text-sm ${
                mode === "ai"
                  ? "bg-[#C6F81A] text-[#0C0C12] shadow-[0_0_20px_rgba(198,248,26,0.28)]"
                  : "border border-white/10 bg-[#15161F] text-[#9BA0B8] hover:text-white"
              }`}
            >
              <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>AI Battle</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("pvp")}
              className={`flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full text-xs font-extrabold transition-all sm:max-w-[220px] sm:text-sm ${
                mode === "pvp"
                  ? "bg-[#6F3BFF] text-white shadow-[0_0_22px_rgba(111,59,255,0.45)]"
                  : "border border-white/10 bg-[#15161F] text-[#9BA0B8] hover:text-white"
              }`}
            >
              <Swords className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>1v1 Player Battle</span>
            </button>
          </div>
        </div>

        {mode === "ai" ? (
          <>
            <ChatThread
              username={user.username}
              userId={user.id}
              rankTitle={user.rankTitle}
              dailyRank={user.dailyRank}
              messages={messages}
              isJudging={isJudging}
              showWelcomeIdCard={showWelcomeIdCard}
              onDismissWelcomeIdCard={() => setShowWelcomeIdCard(false)}
              onSelectExample={(example) => {
                setScenarioInput(example);
                setErrorMessage(null);
              }}
            />

            <ScenarioComposer
              value={scenarioInput}
              onChange={setScenarioInput}
              onSubmit={handleSubmitScenario}
              isJudging={isJudging}
              cooldownRemaining={cooldownRemaining}
              errorMessage={errorMessage}
              onDismissError={() => setErrorMessage(null)}
            />
          </>
        ) : (
          <PvpArena
            token={token}
            user={user}
            onLeaderboardDirty={() => void fetchLeaderboard()}
            onMatchFinished={handleMatchFinished}
          />
        )}
      </div>

      <LeaderboardDrawer
        open={leaderboardOpen}
        entries={leaderboard}
        user={user}
        cycle={cycle}
        lastChampion={lastChampion}
        refreshing={refreshingBoard}
        cloudConnected={Boolean(firebaseUser)}
        cloudEmail={firebaseUser?.email ?? null}
        cloudBusy={cloudBusy}
        cloudSavedMatches={cloudSavedMatches}
        cloudError={cloudError}
        onConnectCloud={() => void handleConnectCloud()}
        onDisconnectCloud={() => void handleDisconnectCloud()}
        onRefresh={() => void fetchLeaderboard()}
        onClose={() => setLeaderboardOpen(false)}
        onLogout={() => void handleLogout()}
      />
    </div>
  );
}
