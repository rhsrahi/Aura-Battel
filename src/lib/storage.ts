import {
  AURA_MAX,
  AURA_MIN,
  MAX_NAME_LENGTH,
  MIN_NAME_LENGTH,
  PIN_LENGTH,
} from "../types";

const USERNAME_PATTERN = /^[A-Za-z0-9 _.-]+$/;
const PIN_PATTERN = /^\d{4}$/;

export function clampAuraDelta(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(AURA_MIN, Math.min(AURA_MAX, Math.round(value)));
}

export function validateUsernameInput(raw: string): {
  valid: boolean;
  trimmed: string;
  error: string | null;
} {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (trimmed.length === 0) {
    return { valid: false, trimmed, error: null };
  }
  if (trimmed.length < MIN_NAME_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: `Use at least ${MIN_NAME_LENGTH} characters.`,
    };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      trimmed,
      error: `Max ${MAX_NAME_LENGTH} characters.`,
    };
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return {
      valid: false,
      trimmed,
      error: "Letters, numbers, spaces, dots, hyphens, or underscores only.",
    };
  }
  return { valid: true, trimmed, error: null };
}

export function isValidPin(raw: string): boolean {
  return PIN_PATTERN.test(raw.trim());
}

export function sanitizePinInput(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, PIN_LENGTH);
}

export function formatAuraScore(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function formatAuraDelta(delta: number): string {
  const clamped = clampAuraDelta(delta);
  if (clamped > 0) return `+${clamped} AURA`;
  if (clamped < 0) return `${clamped} AURA`;
  return `0 AURA`;
}

export function formatCountdown(targetMs: number, nowMs: number): string {
  const remainingSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hours = Math.floor(remainingSec / 3600);
  const minutes = Math.floor((remainingSec % 3600) / 60);
  const seconds = remainingSec % 60;
  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(seconds).padStart(2, "0"),
  ].join(":");
}
