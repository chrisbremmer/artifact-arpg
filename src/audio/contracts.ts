import type { SimEvent, WorldView } from '../sim/types.ts';
/** src/audio/audio.ts exports createAudio(): Audio. All sound is synthesised; no files. */
export interface Audio {
  unlock(): Promise<void>;                             // call from a click or key press
  onEvent(ev: SimEvent, world: WorldView): void;       // positioned relative to the hero, screen-right = (1,0,-1)/sqrt2
  update(world: WorldView | null, dt: number): void;   // music follows world.heat, hero hp and phase; null = title screen
  clink(speed: number, x: number, y: number, z: number, size: number): void;   // debris contacts, called often: rate-limit inside
  ui(name: 'hover' | 'select' | 'back' | 'open' | 'boon' | 'mend' | 'start'): void;
  volumes: { master: number; music: number; sfx: number };
  /** One line on how sound is doing, saved with performance results. */
  status(): string;
  suspend(): void; resume(): void;
}
