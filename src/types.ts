export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 20;
export const PIN_LENGTH = 4;
export const MAX_SCENARIO_LENGTH = 280;
export const COOLDOWN_SECONDS = 5;
export const AURA_MIN = -500;
export const AURA_MAX = 500;
export const PVP_WIN_BONUS = 100;

export const APP_LOGO_URL =
  "/assets/aistudio/Neon_Aura_Battle_BD_Gamer_Badge_a1f3e3be.png";

export const WIZARD_MARK_URL =
  "/assets/aistudio/653635810_122102446287125508_2589104255033954126_n_d714a39b.jpg";

export const DEFAULT_RANK_TITLE = "Fresh Challenger";

export type BattleMode = "ai" | "pvp";

export interface ChatMessage {
  id: string;
  role: "user" | "bot";
  text: string;
  timestamp: number;
  auraDelta?: number;
  rankTitle?: string;
  totalAfter?: number;
  animateIn?: boolean;
}

export interface UserAccount {
  id: string;
  username: string;
  dailyAura: number;
  rankTitle: string;
  roundsToday: number;
  dailyRank: number | null;
  createdAt: number;
}

export interface DailyCycleInfo {
  cycleId: string;
  nextResetAt: number;
  label: string;
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  dailyAura: number;
  roundsToday: number;
  rankTitle: string;
  updatedAt: number;
}

export interface ChampionSnapshot {
  cycleId: string;
  userId: string;
  username: string;
  dailyAura: number;
  rankTitle: string;
  roundsToday: number;
}

export interface AuthResponse {
  token: string;
  user: UserAccount;
  messages: ChatMessage[];
  cycle: DailyCycleInfo;
  leaderboard: LeaderboardRow[];
  totalPlayers: number;
  lastChampion: ChampionSnapshot | null;
}

export interface LeaderboardResponse {
  cycle: DailyCycleInfo;
  leaderboard: LeaderboardRow[];
  totalPlayers: number;
  lastChampion: ChampionSnapshot | null;
}

export interface JudgeApiSuccess {
  aura_delta: number;
  rank_title: string;
  judgment: string;
  dailyAura: number;
  roundsToday: number;
  dailyRank: number | null;
  cycleResetHappened: boolean;
  cycle: DailyCycleInfo;
  leaderboard: LeaderboardRow[];
  totalPlayers: number;
  lastChampion: ChampionSnapshot | null;
}

export interface JudgeApiError {
  error: string;
  code?: string;
}

export type BattleStatus =
  | "WAITING"
  | "ROUND_INPUT"
  | "JUDGING"
  | "ROUND_REVEAL"
  | "FINISHED";

export interface PublicBattleSlot {
  userId: string;
  username: string;
  matchAura: number;
  roundWins: number;
  submitted: boolean;
  myScenario: string | null;
  wantsRematch: boolean;
}

export interface BattleRoundResult {
  round: number;
  p1Scenario: string;
  p2Scenario: string;
  p1Delta: number;
  p2Delta: number;
  p1Roast: string;
  p2Roast: string;
  winner: "p1" | "p2" | "draw";
  verdictHeadline: string;
  judgedAt: number;
}

export interface BattleRoomView {
  code: string;
  status: BattleStatus;
  currentRound: number;
  maxRounds: number;
  mySide: "p1" | "p2";
  p1: PublicBattleSlot;
  p2: PublicBattleSlot | null;
  rounds: BattleRoundResult[];
  matchWinner: "p1" | "p2" | "draw" | null;
  bonusAwarded: number;
  lastError: string | null;
  opponentLeft: boolean;
  updatedAt: number;
}

export interface OpenBattleSummary {
  code: string;
  hostUsername: string;
  hostUserId: string;
  createdAt: number;
}
