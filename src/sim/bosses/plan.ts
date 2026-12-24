// Which boss waits in which room. Imports nothing, so room generation can ask without pulling in the fights themselves.
/** Rooms per biome; the last one is the boss. */
export const STRETCH = 6;
// Mother Lustre is 'mother', because 'lustre' is a glaze and content lists are keyed by id.
const PLAN = ['kneader', 'mother', 'unbroken'], READY = ['kneader', 'mother', 'unbroken'];
/** Until a biome's own boss exists, the Kneader stands in, stronger each time. */
export function bossAt(index: number): string | null { if (index % STRETCH !== STRETCH - 1) return null; const id = PLAN[Math.floor(index / STRETCH) % PLAN.length]!; return READY.includes(id) ? id : 'kneader'; }
