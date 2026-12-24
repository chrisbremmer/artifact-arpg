import type { BoonOffer, SimEvent, WorldView } from '../sim/types.ts';
import type { Device } from '../core/input.ts';
import type { Quality } from '../view/contracts.ts';
/** src/ui/ui.ts exports createUi(root: HTMLElement, host: UiHost): Ui. DOM and CSS/SVG over the canvas. */
export interface Settings { quality: Quality | 'auto'; master: number; music: number; sfx: number; shake: number; damageNumbers: boolean; showFps: boolean; /** Phones only, and off until the player says yes: save speed and sound details of this device for whoever owns the artifact. */ shareSpeed: boolean }
export interface UiHost {
  start(): void;                              // leave the title screen (first user gesture)
  pickBoon(index: number): void;
  resume(): void; restart(): void;            // from pause / after death
  settings: Settings; applySettings(s: Settings): void;
  project(x: number, y: number, z: number, out: { x: number; y: number }): void;
  sound(name: 'hover' | 'select' | 'back' | 'open' | 'boon' | 'mend' | 'start'): void;
  fullscreen(): void;
  /** Whether the player has already done what a hint would teach, and noting that they have. */ knows(id: string): boolean; learn(id: string): void;
  benchmark(): void;                          // play the self-running performance test
}
export interface MetaView { deaths: number; bestRoom: number; line: { who: string; text: string } | null; /** What the run that just ended brought home. */ gains?: { leaf: number; news: string[]; won: boolean }; /** Room number of a run that can be picked up again. */ resume?: number }
export interface BenchView { status: string; left: number; rows?: { name: string; p50: number; p95: number; p99: number }[]; note?: string; copy?: string }
export interface Ui {
  show(screen: 'title' | 'play' | 'pause' | 'offer' | 'dead', data?: { offers?: BoonOffer[]; meta?: MetaView; world?: WorldView }): void;
  update(world: WorldView, dt: number): void;  // health, dashes, ember, boons, grog, enemy health, wave
  onEvent(ev: SimEvent, world: WorldView): void; // damage numbers, banners, denied feedback
  loading(progress: number, label: string): void;
  /** Gamepad and keyboard navigation of whatever screen is open. */
  nav(dir: 'left' | 'right' | 'up' | 'down' | 'confirm' | 'back'): void;
  setDevice(d: Device): void;  // switches the button prompts
  /** Progress and results of the performance test. null closes it. */
  bench(v: BenchView | null): void;
  stats(s: { fps: number; gpuMs: number; cpuMs: number; calls: number; tris: number }): void;
}
