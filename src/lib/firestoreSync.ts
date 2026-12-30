import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  type BattleRoomView,
  type ChatMessage,
  type LeaderboardRow,
  type UserAccount,
} from "../types";
import { clampAuraDelta } from "./storage";
import { OperationType, db, handleFirestoreError } from "./firebase";

const VALID_CYCLE_ID = /^\d{4}-\d{2}-\d{2}$/;
const VALID_PLAYER_CODE = /^BD-[A-Z0-9]+$/;

function sanitizeUsername(raw: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9 _.-]/g, "").slice(0, 20);
  return cleaned.length >= 2 ? cleaned : "Player";
}

function sanitizeRankTitle(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ").slice(0, 40);
  return cleaned.length > 0 ? cleaned : "Fresh Challenger";
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export async function syncPlayerAndDailyRank(
  uid: string,
  account: UserAccount,
  cycleId: string
): Promise<void> {
  if (!uid || !VALID_CYCLE_ID.test(cycleId) || !VALID_PLAYER_CODE.test(account.id)) {
    return;
  }

  const playerPath = `players/${uid}`;
  const rankPath = `daily_boards/${cycleId}/ranks/${uid}`;

  try {
    const playerRef = doc(db, "players", uid);
    const rankRef = doc(db, "daily_boards", cycleId, "ranks", uid);
    const existingSnap = await getDoc(playerRef);

    const safeUsername = sanitizeUsername(account.username);
    const safeRankTitle = sanitizeRankTitle(account.rankTitle);
    const safeDailyAura = clampInt(account.dailyAura, -1_000_000, 1_000_000);
    const safeRounds = clampInt(account.roundsToday, 0, 100_000);

    const batch = writeBatch(db);

    if (existingSnap.exists()) {
      batch.update(playerRef, {
        playerId: account.id,
        username: safeUsername,
        rankTitle: safeRankTitle,
        dailyAura: safeDailyAura,
        roundsToday: safeRounds,
        cycleId,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(playerRef, {
        ownerId: uid,
        playerId: account.id,
        username: safeUsername,
        rankTitle: safeRankTitle,
        dailyAura: safeDailyAura,
        roundsToday: safeRounds,
        cycleId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(rankRef, {
      ownerId: uid,
      cycleId,
      playerId: account.id,
      username: safeUsername,
      rankTitle: safeRankTitle,
      dailyAura: safeDailyAura,
      roundsToday: safeRounds,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${playerPath} + ${rankPath}`);
  }
}

export async function saveAiMessageToCloud(
  uid: string,
  cycleId: string,
  msg: ChatMessage
): Promise<void> {
  if (!uid || !VALID_CYCLE_ID.test(cycleId)) return;

  const docId = sanitizeDocId(msg.id);
  const path = `players/${uid}/ai_messages/${docId}`;

  const payload: Record<string, unknown> = {
    ownerId: uid,
    role: msg.role === "bot" ? "bot" : "user",
    text: msg.text.trim().slice(0, 600) || "...",
    cycleId,
    createdAt: serverTimestamp(),
  };

  if (typeof msg.auraDelta === "number" && Number.isFinite(msg.auraDelta)) {
    payload.auraDelta = clampAuraDelta(msg.auraDelta);
  }
  if (typeof msg.rankTitle === "string" && msg.rankTitle.trim().length > 0) {
    payload.rankTitle = sanitizeRankTitle(msg.rankTitle);
  }
  if (typeof msg.totalAfter === "number" && Number.isFinite(msg.totalAfter)) {
    payload.totalAfter = clampInt(msg.totalAfter, -1_000_000, 1_000_000);
  }

  try {
    await setDoc(doc(db, "players", uid, "ai_messages", docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveMatchResultToCloud(
  uid: string,
  cycleId: string,
  room: BattleRoomView
): Promise<void> {
  if (!uid || !VALID_CYCLE_ID.test(cycleId) || !room.p2 || room.status !== "FINISHED") {
    return;
  }

  const me = room.mySide === "p1" ? room.p1 : room.p2;
  const opp = room.mySide === "p1" ? room.p2 : room.p1;
  const outcome: "win" | "loss" | "draw" =
    room.matchWinner === "draw"
      ? "draw"
      : room.matchWinner === room.mySide
        ? "win"
        : "loss";

  const matchId = sanitizeDocId(`${room.code}_${room.updatedAt}`);
  const path = `players/${uid}/match_history/${matchId}`;

  try {
    await setDoc(doc(db, "players", uid, "match_history", matchId), {
      ownerId: uid,
      roomCode: room.code.replace(/[^A-Z0-9]/g, "").slice(0, 12) || "MATCH",
      opponentName: sanitizeUsername(opp.username),
      opponentId: VALID_PLAYER_CODE.test(opp.userId) ? opp.userId : "BD-0000",
      myAura: clampInt(me.matchAura, -100_000, 100_000),
      opponentAura: clampInt(opp.matchAura, -100_000, 100_000),
      outcome,
      bonusAwarded: outcome === "win" ? clampInt(room.bonusAwarded, 0, 500) : 0,
      cycleId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudDailyLeaderboard(
  cycleId: string
): Promise<LeaderboardRow[]> {
  if (!VALID_CYCLE_ID.test(cycleId)) return [];
  const path = `daily_boards/${cycleId}/ranks`;

  try {
    const q = query(
      collection(db, "daily_boards", cycleId, "ranks"),
      where("cycleId", "==", cycleId),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows: Omit<LeaderboardRow, "rank">[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      rows.push({
        userId: String(data.playerId ?? ""),
        username: String(data.username ?? ""),
        dailyAura: Number(data.dailyAura ?? 0),
        roundsToday: Number(data.roundsToday ?? 0),
        rankTitle: String(data.rankTitle ?? "Fresh Challenger"),
        updatedAt:
          data.updatedAt && typeof data.updatedAt.toMillis === "function"
            ? data.updatedAt.toMillis()
            : Date.now(),
      });
    });

    rows.sort((a, b) => {
      if (b.dailyAura !== a.dailyAura) return b.dailyAura - a.dailyAura;
      return b.roundsToday - a.roundsToday;
    });

    return rows.map((r, i) => ({ rank: i + 1, ...r }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCloudMatchCount(uid: string): Promise<number> {
  if (!uid) return 0;
  const path = `players/${uid}/match_history`;
  try {
    const q = query(
      collection(db, "players", uid, "match_history"),
      where("ownerId", "==", uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
