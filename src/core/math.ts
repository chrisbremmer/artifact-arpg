export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent approach: fraction of the gap closed after dt at the given rate (1/s). */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const angDiff = (a: number, b: number) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const lerpAngle = (a: number, b: number, t: number) => a + angDiff(a, b) * t;
export const turnTo = (a: number, b: number, max: number) => a + clamp(angDiff(a, b), -max, max);
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
