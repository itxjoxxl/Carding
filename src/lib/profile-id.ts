import { nanoid } from 'nanoid';
import { loadProfile, saveProfile, type StoredProfile } from './storage';

/** Returns the existing profile ID or generates a new one (stored immediately). */
export function getOrCreateProfileId(): string {
  const existing = loadProfile();
  if (existing?.id) return existing.id;

  const id = nanoid(12);
  // Persist a minimal shell so the ID survives page reloads even before the
  // user finishes setup.
  saveProfile({
    id,
    name: '',
    avatar: '',
    createdAt: new Date().toISOString(),
  });
  return id;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

function fromBase64Url(code: string): Uint8Array {
  const padded = code.replace(/-/g, '+').replace(/_/g, '/');
  const padAmount = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padAmount));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Encode a profile as a URL-safe base64 restore code. UTF-8 safe for emoji/avatar data. */
export function encodeRestoreCode(profile: StoredProfile): string {
  const json = JSON.stringify(profile);
  const bytes = new TextEncoder().encode(json);
  return toBase64Url(bytes);
}

/** Decode a restore code back to a StoredProfile, or null on failure. */
export function decodeRestoreCode(code: string): StoredProfile | null {
  try {
    const bytes = fromBase64Url(code);

    // Preferred path: UTF-8 decoding for current restore codes.
    try {
      const decoded = new TextDecoder().decode(bytes);
      return JSON.parse(decoded) as StoredProfile;
    } catch {
      // Backward-compatible path for older ASCII-only restore codes.
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return JSON.parse(binary) as StoredProfile;
    }
  } catch {
    return null;
  }
}
