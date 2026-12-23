// Moving progress by hand. Someone outside the owner's organisation has no cloud copy, and a phone may forget its own. This short text is their copy.
import { readStory, type Story } from './state.ts';

const sum = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
/** Everything that counts, without the last run and the daily table, which are only decoration. */
export function toCode(s: Story): string {
  const { daily: _d, last: _l, ...keep } = s, bytes = new TextEncoder().encode(JSON.stringify(keep)); let b = ''; for (const c of bytes) b += String.fromCharCode(c);
  const t = btoa(b).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); return `KILN1.${t}.${sum(t)}`;
}
/** null when the text is not a whole code: a cut-off paste must not wipe anything. */
export function fromCode(text: string): Story | null {
  const m = /KILN1\.([\w-]+)\.([0-9a-z]+)/.exec(text.replace(/\s+/g, '')); if (!m || m[2] !== sum(m[1]!)) return null;
  try { const b = atob(m[1]!.replaceAll('-', '+').replaceAll('_', '/')), v: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)))); return v && typeof v === 'object' ? readStory(v) : null; } catch { return null; }
}
