// iPhones and iPads play Web Audio as a ringer sound, so the silent switch mutes the whole game. Two ways to be treated like music or video instead:
// ask for the playback session (iOS 17 and later), and keep a silent looping <audio> going, which moves the page there on versions or frames that ignore the ask.
export interface Session { /** Call inside a tap. */ claim(): void; release(): void; state(): string }

/** iPads call themselves Macs, but no Mac has a touch screen. */
const isIos = () => typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
function silence(): string {
  const n = 4000, b = new DataView(new ArrayBuffer(44 + n)), s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); b.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); s(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}
export function createSession(): Session | null {
  if (!isIos() || typeof document === 'undefined') return null;
  const nav = navigator as Navigator & { audioSession?: { type: string } }; let el: HTMLAudioElement | null = null, note = 'not started';
  return {
    claim() {
      try { if (nav.audioSession) nav.audioSession.type = 'playback'; } catch { /* the frame may refuse */ }
      if (!el) { el = document.createElement('audio'); el.loop = true; el.setAttribute('playsinline', ''); el.disableRemotePlayback = true; el.src = silence(); }
      if (el.paused) el.play().then(() => { note = 'playing'; }).catch(e => { note = String((e as Error).name); });
    },
    release() { el?.pause(); },
    state: () => `${nav.audioSession?.type ?? 'no session'}, loop ${note}`,
  };
}
