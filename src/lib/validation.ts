import { BLUEPRINT_LIMITS } from '../types/models';

export function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function isValidNonEmptyString(val: string, maxLen: number): boolean {
  const trimmed = val.trim();
  return trimmed.length >= 1 && trimmed.length <= maxLen;
}

export function parseSafeNonNegNumber(raw: string | number): number | null {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > BLUEPRINT_LIMITS.MAX_NUMERIC) {
    return null;
  }
  return Math.round(num * 100) / 100;
}

export function parseSafePositiveInt(raw: string | number): number | null {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 1 || num > 1_000_000) {
    return null;
  }
  return Math.floor(num);
}

export function isValidIdString(id: string): boolean {
  return id.length >= 1 && id.length <= BLUEPRINT_LIMITS.ID_MAX_LEN && BLUEPRINT_LIMITS.ID_PATTERN.test(id);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return trimmed.length >= 3 && trimmed.length <= BLUEPRINT_LIMITS.EMAIL_MAX_LEN && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function todayIsoDate(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function nowIsoDateTime(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}
