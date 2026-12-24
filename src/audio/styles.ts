// The music of each place and each boss, as data. score.ts arranges it.
// Every place keeps D as home, so rewards and glazes (tuned to D) always fit. What changes is the scale, the meter, the band and how the theme is bent:
//   the Breakage    D A Bb F E     dark five-note scale, 6/8, bows and struck pots
//   the Glazeworks  D A B F# G#    a scale too bright to trust, 7/8, blown bottles, glass and copper pipe
//   the Long Kiln   D A Bb F Eb    the last step crushed flat, 4/4, anvil, bellows and reeds
export type Mood = 'off' | 'title' | 'explore' | 'tension' | 'combat' | 'resolve' | 'dead';
export interface Style {
  id: string;
  /** Sixteenths in a bar, and in one beat of the tempo. */ bar: number; beat: number;
  chords: Record<string, Chord>; chapters: Record<string, Chapter>; form: Partial<Record<Mood, string>>; tempo: Record<Mood, number>;
  /** Who plays the tune, phrase by phrase. */ tunes: Partial<Record<Mood, readonly string[]>>;
  low: string; pad: string; /** Struck notes when it is quiet: usual, and now and then. */ arp: readonly [string, string]; pluckBy: string; murmur: string;
  beats: readonly Kit[]; fill: Kit; tense: readonly Kit[]; ost: readonly string[]; ostTense: string; pluck: readonly string[]; cells: readonly string[];
  /** Now and then a passage in five-four. */ five?: { beats: readonly Kit[]; ost: readonly string[] } | undefined;
  /** The theme's five notes as this place bends them, and the last chords of a chapter over which they may sound alone. */ motif: readonly number[]; head: readonly string[];
  /** Boss music: chapters for each phase, and the drums that join in the second and third. */ phases?: readonly string[] | undefined; more?: readonly Kit[];
}
export interface Chord { bass: number; pad: readonly number[]; pool: readonly number[] /* pitch classes for melody and patterns, strongest first */ }
const C: Record<string, Chord> = {
  Dm: { bass: 38, pad: [53, 57, 64, 69], pool: [2, 9, 5, 4, 10] }, DmF: { bass: 41, pad: [57, 62, 64, 69], pool: [5, 9, 2, 4, 0] },
  Bb: { bass: 46, pad: [53, 57, 62, 64], pool: [10, 5, 2, 4, 9] }, Gm: { bass: 43, pad: [53, 58, 62, 69], pool: [7, 2, 10, 9, 5] },
  C6: { bass: 48, pad: [55, 57, 62, 64], pool: [0, 7, 4, 2, 9] }, F: { bass: 41, pad: [52, 57, 60, 67], pool: [5, 0, 9, 4, 7] },
  As: { bass: 45, pad: [52, 57, 58, 62], pool: [9, 4, 2, 10, 5] }, A7: { bass: 45, pad: [55, 58, 61, 64], pool: [9, 1, 4, 10, 7] },
  Eb: { bass: 39, pad: [55, 58, 62, 69], pool: [3, 10, 7, 2, 9] }, D: { bass: 38, pad: [54, 57, 64, 69], pool: [2, 9, 6, 4, 11] },
};
/** Melody notes: bar, step (12 to the bar), length in steps, MIDI. */
export type Tune = readonly (readonly [number, number, number, number])[];
export interface Chapter { ch: readonly string[] /* one per two bars */; tune: Tune }
const CH: Record<string, Chapter> = {
  A: { ch: ['Dm', 'Dm', 'Bb', 'Gm'], tune: [[0, 0, 6, 62], [0, 6, 4, 69], [0, 10, 2, 70], [1, 0, 6, 65], [1, 6, 16, 64], [4, 0, 6, 69], [4, 6, 6, 65], [5, 0, 12, 64], [6, 0, 8, 62], [6, 8, 4, 65], [7, 0, 11, 64]] },
  B: { ch: ['Dm', 'Bb', 'Gm', 'As'], tune: [[0, 0, 9, 69], [0, 9, 3, 70], [1, 0, 6, 69], [1, 6, 6, 64], [2, 0, 6, 65], [2, 6, 3, 64], [2, 9, 3, 62], [3, 0, 11, 69], [4, 0, 6, 70], [4, 6, 6, 74], [5, 0, 3, 72], [5, 3, 3, 70], [5, 6, 6, 69], [6, 0, 6, 64], [6, 6, 6, 70], [7, 0, 11, 69]] },
  C: { ch: ['Gm', 'C6', 'F', 'Bb'], tune: [[0, 0, 6, 74], [0, 6, 3, 72], [0, 9, 3, 70], [1, 0, 11, 69], [2, 0, 6, 67], [2, 6, 6, 76], [3, 0, 11, 74], [4, 0, 6, 72], [4, 6, 6, 69], [5, 0, 9, 76], [5, 9, 3, 77], [6, 0, 6, 74], [6, 6, 6, 81], [7, 0, 6, 77], [7, 6, 5, 76]] },
  D: { ch: ['Bb', 'F', 'Gm', 'A7'], tune: [[0, 0, 6, 74], [0, 6, 4, 81], [0, 10, 2, 82], [1, 0, 6, 77], [1, 6, 5, 76], [2, 0, 6, 72], [2, 6, 4, 79], [2, 10, 2, 81], [3, 0, 6, 76], [3, 6, 5, 72], [4, 0, 6, 70], [4, 6, 4, 77], [4, 10, 2, 79], [5, 0, 11, 74], [6, 0, 6, 73], [6, 6, 6, 76], [7, 0, 6, 70], [7, 6, 5, 69]] },
  E: { ch: ['Eb', 'Eb', 'Dm', 'Dm'], tune: [[1, 0, 6, 67], [1, 6, 6, 74], [2, 0, 12, 69], [3, 0, 9, 70], [3, 9, 3, 69], [4, 0, 11, 69], [5, 0, 6, 65], [5, 6, 6, 64], [6, 0, 20, 62]] },
  F: { ch: ['DmF', 'Gm', 'Eb', 'A7'], tune: [[0, 0, 6, 69], [0, 6, 6, 74], [1, 0, 11, 77], [2, 0, 6, 70], [2, 6, 6, 74], [3, 0, 11, 79], [4, 0, 6, 79], [4, 6, 4, 74], [4, 10, 2, 75], [5, 0, 11, 70], [6, 0, 6, 73], [6, 6, 6, 76], [7, 0, 6, 79], [7, 6, 5, 76]] },
};
// Each mood walks its own order through the chapters. Different lengths, so arrangements and harmony drift apart.
const FORM: Style['form'] = { title: 'ABCDAEFB', explore: 'ABECADBFCE', tension: 'EBAFDEBC', combat: 'ADBFCEAFDB' };
const TEMPO: Record<Mood, number> = { off: 60, title: 54, explore: 58, tension: 72, combat: 94, resolve: 60, dead: 46 };   // dotted quarters per minute

// Percussion, one character per sixteenth, 0-9 = strength.
export type Kit = Record<string, string>;
const BEATS: Kit[] = [
  { dum: '9..5..7..5..', tak: '......8....4', ghost: '.33.33.33.3.', shake: '6.3.5.3.6.3.', boom: '8...........' },
  { dum: '9..6...7..6.', tak: '......8.....', ghost: '.4.3.4.3.4.3', shake: '5.5.5.5.5.5.', clack: '7...5...5...', boom: '8.....5.....' },
  { dum: '9.6...8.6...', tom: '....6.....76', tak: '......8..5..', ghost: '.3.3.3.3.3..', shake: '6.3.5.3.6.3.', boom: '9...........' },
  { dum: '9..5..8.....', tom: '...6..6..7.7', tak: '......7....5', ghost: '.33.3..33.3.', clack: '6..4..6..4..', boom: '9.....6.....' },
];
// Five-four as 3+3+2+2 eighths: the floor tilts.
const BEATS5: Kit[] = [
  { dum: '9..5..8..5..8...8...', tak: '......8.....6...7.6.', ghost: '.33.33.33.3..3.3.3.3', shake: '6.3.5.3.6.3.6.3.6.3.', boom: '9...........7.......' },
  { dum: '9.6...8.....8..68...', tom: '....6....6.7..6...77', tak: '......8.......7.....', ghost: '.3.3.3.3.3.3.3.3.3..', clack: '7.....6.....6...6...', boom: '9.....6.....7...7...' },
];
const FILL: Kit = { dum: '9..7..8.7.8.', tom: '..6.77.6.8.9', tak: '......7..7.8', ghost: '.3.3.3......', boom: '9..........7' };
const TENSE: Kit[] = [{ dum: '6.....4.....', ghost: '...3....3..3', shake: '3...2...3...' }, { dum: '6.......4...', ghost: '...3.3....3.', udu: '......5.....' }, { dum: '6.....4..3..', ghost: '....3....3.3', shake: '3...2...3...', udu: '...........4' }];
const OST = ['0.0102010201', '010201020102', '0.02.01.0312', '001002001003'], OST5 = ['0.01020102010.0201.2', '001001002001012.0123'];
const PLUCK = ['0.2.1.3.2.1.', '0..2..1..3.2', '2.0.3.1.2.3.', '0.1.2.3.4.3.'];
const CELLS = ['0.....1.....', '0...1.....2.', '...0.....1..', '0.1...2.....', '......0.1.2.', '0.....', '............'];
const breakage: Style = {
  id: 'breakage', bar: 12, beat: 6, chords: C, chapters: CH, form: FORM, tempo: TEMPO,
  tunes: { title: ['flute', 'glass', 'flute', 'horn'], explore: ['flute', 'none', 'glass', 'none', 'flute'], tension: ['none', 'glass', 'none', 'bowl'], combat: ['horn', 'none', 'flute', 'horn', 'glass'] },
  low: 'bow', pad: 'choir', arp: ['bowl', 'glass'], pluckBy: 'pluck', murmur: 'udu', beats: BEATS, fill: FILL, tense: TENSE, ost: OST, ostTense: '0.....0...0.', pluck: PLUCK, cells: CELLS, five: { beats: BEATS5, ost: OST5 },
  motif: [74, 81, 82, 77, 76], head: ['Dm', 'Bb', 'Gm'],
};

// ---------- The Glazeworks: seven eighths, counted 2+2+3. Pretty, and slightly sick.
const G: Record<string, Chord> = {
  Dl: { bass: 38, pad: [54, 57, 61, 64], pool: [2, 9, 6, 4, 1] }, E: { bass: 38, pad: [52, 56, 59, 66], pool: [4, 8, 11, 2, 6] }, Fsm: { bass: 42, pad: [57, 61, 64, 68], pool: [6, 1, 9, 4, 8] },
  Bm: { bass: 47, pad: [54, 57, 62, 66], pool: [11, 6, 2, 9, 1] }, Csm: { bass: 37, pad: [56, 59, 64, 68], pool: [1, 8, 4, 11, 6] },
  Bbl: { bass: 46, pad: [53, 58, 62, 67], pool: [10, 5, 2, 4, 9] }, Fl: { bass: 41, pad: [57, 60, 64, 67], pool: [5, 0, 9, 4, 11] },   // the two that do not belong: colour going off
};
const glazeworks: Style = {
  id: 'glazeworks', bar: 14, beat: 4, chords: G,
  chapters: {
    A: { ch: ['Dl', 'E', 'Bm', 'Fsm'], tune: [[0, 0, 8, 62], [0, 8, 6, 69], [1, 0, 4, 71], [1, 4, 10, 66], [2, 0, 14, 68], [3, 0, 8, 64], [3, 8, 6, 66], [4, 0, 8, 74], [4, 8, 6, 69], [5, 0, 14, 66], [6, 0, 8, 69], [6, 8, 6, 73], [7, 0, 13, 68]] },
    B: { ch: ['Bbl', 'Dl', 'Bbl', 'Csm'], tune: [[0, 0, 8, 74], [0, 8, 6, 77], [1, 0, 14, 76], [2, 0, 8, 73], [2, 8, 6, 69], [3, 0, 14, 66], [4, 0, 8, 70], [4, 8, 6, 74], [5, 0, 8, 77], [5, 8, 6, 81], [6, 0, 8, 80], [6, 8, 6, 76], [7, 0, 13, 73]] },
    C: { ch: ['Fsm', 'Bm', 'E', 'Dl'], tune: [[0, 0, 4, 69], [0, 4, 4, 73], [0, 8, 6, 76], [1, 0, 14, 73], [2, 0, 4, 71], [2, 4, 4, 74], [2, 8, 6, 78], [3, 0, 14, 74], [4, 0, 8, 80], [4, 8, 6, 76], [5, 0, 14, 71], [6, 0, 8, 69], [6, 8, 6, 66], [7, 0, 13, 64]] },
    D: { ch: ['Dl', 'Fl', 'Bbl', 'E'], tune: [[0, 0, 8, 74], [0, 8, 6, 81], [1, 0, 4, 83], [1, 4, 10, 78], [2, 0, 8, 76], [2, 8, 6, 84], [3, 0, 14, 81], [4, 0, 8, 82], [4, 8, 6, 77], [5, 0, 14, 74], [6, 0, 8, 80], [6, 8, 6, 83], [7, 0, 13, 76]] },
    E: { ch: ['Csm', 'Csm', 'Bbl', 'Dl'], tune: [[1, 0, 8, 68], [1, 8, 6, 76], [2, 0, 14, 73], [3, 8, 6, 71], [4, 0, 14, 70], [5, 0, 8, 74], [5, 8, 6, 69], [6, 0, 20, 66]] },
  },
  form: { explore: 'ACEBACD', tension: 'EBCEA', combat: 'DCABDEC' }, tempo: { off: 60, title: 66, explore: 72, tension: 92, combat: 126, resolve: 60, dead: 54 },
  tunes: { explore: ['bottle', 'none', 'glass', 'bottle', 'none'], tension: ['none', 'pipe', 'none', 'glass'], combat: ['bottle', 'horn', 'none', 'glass', 'horn'] },
  low: 'bow', pad: 'harm', arp: ['drop', 'pipe'], pluckBy: 'drop', murmur: 'glug',
  beats: [
    { dum: '9...7...8.....', copper: '....7.......6.', ghost: '..3.3.3.3.3.3.', shake: '6.3.6.3.6.3.3.', boom: '8.............' },
    { dum: '9.....7.8...6.', copper: '....8.....7...', glug: '......5......6', ghost: '.3.3.3.3.3.3.3', boom: '9.......6.....' },
    { dum: '9...8.....7...', tom: '......6.6...77', copper: '....7...7.....', shake: '5.5.5.5.5.5.5.', boom: '8.............' },
    { dum: '9.7.....8...7.', copper: '......8.....5.', glug: '....6.....6...', clack: '6...5...6..5..', boom: '9.......7.....' },
  ],
  fill: { dum: '9...8...7.8.8.', tom: '..6...7.6.7.89', copper: '....7...7...78', boom: '9............7' },
  tense: [{ dum: '6.......4.....', glug: '......4......5', shake: '3...3...3.....' }, { dum: '6...........4.', copper: '........4.....', ghost: '...3...3..3..3' }, { dum: '6.....4.......', glug: '..........5...', copper: '....3.........' }],
  ost: ['0.0.1.0.2.0.1.', '0.1.2.1.0.1.3.', '0...1.0.2.1.0.', '0.0.2.0.1.0.12'], ostTense: '0.......0...1.', pluck: ['0.2.1.3.4.3.1.', '2...1.3...4.2.', '0.1.3.1.4.1.3.', '4.3.2.1.0...2.'], cells: ['0.......1.....', '0.1.....2...3.', '....0...1.....', '3.2.1.0.......', '..............', '0...2.........'],
  motif: [74, 81, 83, 78, 80], head: ['Fsm', 'Dl', 'E'],
};

// ---------- The Long Kiln: square, hammered, everything a half step from home.
const K: Record<string, Chord> = {
  Dm: { bass: 38, pad: [57, 62, 65, 69], pool: [2, 9, 5, 0, 7] }, Eb: { bass: 39, pad: [55, 58, 63, 67], pool: [3, 10, 7, 2, 5] }, Cm: { bass: 48, pad: [55, 60, 63, 67], pool: [0, 7, 3, 2, 10] }, Gm: { bass: 43, pad: [58, 62, 67, 70], pool: [7, 2, 10, 5, 9] },
  Bb: { bass: 46, pad: [53, 58, 62, 65], pool: [10, 5, 2, 0, 9] }, Fm: { bass: 41, pad: [56, 60, 65, 68], pool: [5, 0, 8, 3, 10] }, Ad: { bass: 45, pad: [55, 60, 63, 69], pool: [9, 3, 0, 7, 5] },
};
const longkiln: Style = {
  id: 'longkiln', bar: 16, beat: 4, chords: K,
  chapters: {
    A: { ch: ['Dm', 'Dm', 'Eb', 'Cm'], tune: [[0, 0, 8, 62], [0, 8, 6, 69], [0, 14, 2, 70], [1, 0, 6, 65], [1, 6, 10, 63], [2, 0, 8, 62], [2, 8, 8, 60], [3, 0, 15, 62], [4, 0, 8, 67], [4, 8, 6, 70], [4, 14, 2, 72], [5, 0, 15, 70], [6, 0, 6, 67], [6, 6, 10, 63], [7, 0, 15, 60]] },
    B: { ch: ['Gm', 'Eb', 'Fm', 'Ad'], tune: [[0, 0, 12, 74], [0, 12, 4, 72], [1, 0, 15, 70], [2, 0, 12, 67], [2, 12, 4, 70], [3, 0, 15, 75], [4, 0, 12, 72], [4, 12, 4, 75], [5, 0, 15, 68], [6, 0, 8, 69], [6, 8, 8, 72], [7, 0, 15, 75]] },
    C: { ch: ['Bb', 'Cm', 'Dm', 'Eb'], tune: [[0, 0, 6, 70], [0, 6, 6, 74], [0, 12, 4, 77], [1, 0, 15, 74], [2, 0, 6, 72], [2, 6, 6, 75], [2, 12, 4, 79], [3, 0, 15, 75], [4, 0, 8, 74], [4, 8, 8, 81], [5, 0, 6, 82], [5, 6, 9, 77], [6, 0, 8, 75], [6, 8, 8, 79], [7, 0, 15, 74]] },
    D: { ch: ['Dm', 'Eb', 'Dm', 'Cm'], tune: [[0, 0, 3, 62], [0, 3, 3, 63], [0, 6, 10, 62], [1, 0, 3, 65], [1, 3, 3, 63], [1, 6, 9, 62], [2, 0, 3, 67], [2, 3, 3, 70], [2, 6, 10, 67], [3, 0, 15, 63], [4, 0, 3, 69], [4, 3, 3, 70], [4, 6, 10, 69], [5, 0, 3, 72], [5, 3, 3, 70], [5, 6, 9, 69], [6, 0, 8, 67], [6, 8, 8, 63], [7, 0, 15, 60]] },
    E: { ch: ['Fm', 'Eb', 'Dm', 'Dm'], tune: [[0, 0, 16, 72], [1, 0, 8, 68], [1, 8, 8, 65], [2, 0, 16, 67], [3, 8, 8, 63], [4, 0, 16, 65], [5, 0, 6, 63], [5, 6, 9, 62], [6, 0, 28, 57]] },
  },
  form: { explore: 'EABECA', tension: 'DEADB', combat: 'DCBADCEB' }, tempo: { off: 60, title: 60, explore: 62, tension: 84, combat: 112, resolve: 60, dead: 46 },
  tunes: { explore: ['reed', 'none', 'reed', 'none', 'bowl'], tension: ['none', 'horn', 'none', 'reed'], combat: ['horn', 'reed', 'none', 'horn', 'reed'] },
  low: 'bow', pad: 'throat', arp: ['bowl', 'rod'], pluckBy: 'pluck', murmur: 'bellows',
  beats: [
    { dum: '9.....7...8.....', anvil: '....8.......8...', bellows: '7.......6.......', ghost: '..3..3.3..3..3.3', boom: '9...............' },
    { dum: '9..7..8...7.8...', anvil: '....8.......8..5', brick: '6.5.5.6.5.5.6.5.', boom: '9.......6.......' },
    { dum: '9...8..7..8.....', tom: '......6......677', anvil: '....8.......8...', bellows: '6...5...6...5...', boom: '8.........7.....' },
    { dum: '9.7...9.7...9.7.', anvil: '....7..7....8...', brick: '..5...5...5...5.', shake: '5.5.5.5.5.5.5.5.', boom: '9.......8.......' },
  ],
  fill: { dum: '9.7.8.7.8.8.8888', tom: '....7...7.7.7.89', anvil: '....8.......8.8.', boom: '9.............8.' },
  tense: [{ dum: '6...........4...', bellows: '5.......4.......', brick: '....3.......3..3' }, { dum: '6.....4.........', anvil: '............4...', bellows: '4.......4.......' }, { dum: '6.........4.....', brick: '..3...3...3...3.', bellows: '........5.......' }],
  ost: ['0.00..0.1.00..2.', '0010001000102010', '0..0..0.1..1..2.', '00.000.010.010.2'], ostTense: '0.......0.0.....', pluck: ['0...2...1...3...', '0..1..2..1..3...', '..2...1...3...4.', '0.1.0.2.0.1.0.3.'], cells: ['0...............', '0.......1.......', '......0.....1...', '0..1............', '................', '............0.1.'],
  motif: [74, 81, 82, 77, 75], head: ['Cm', 'Dm', 'Eb'],
};

// ---------- Bosses. Only 'combat' is ever asked of them; phases choose the chapters.
const BOSS_FORM = { explore: 'A', tension: 'A' };
/** The Kneader: hands that never stop. Two notes pressed down and let up, over and over. */
const kneader: Style = {
  ...breakage, five: undefined, id: 'kneader', chords: { ...C, Ebl: { bass: 39, pad: [55, 58, 62, 67], pool: [3, 10, 7, 2, 9] } },
  chapters: {
    A: { ch: ['Dm', 'Ebl', 'Dm', 'As'], tune: [[0, 0, 3, 62], [0, 3, 3, 61], [0, 6, 6, 62], [1, 0, 11, 57], [2, 0, 3, 63], [2, 3, 3, 62], [2, 6, 6, 63], [3, 0, 11, 58], [4, 0, 3, 65], [4, 3, 3, 64], [4, 6, 6, 65], [5, 0, 6, 69], [5, 6, 5, 65], [6, 0, 6, 64], [6, 6, 6, 58], [7, 0, 11, 57]] },
    B: { ch: ['Gm', 'Ebl', 'Bb', 'A7'], tune: [[0, 0, 6, 67], [0, 6, 6, 70], [1, 0, 11, 74], [2, 0, 6, 75], [2, 6, 6, 70], [3, 0, 11, 67], [4, 0, 6, 77], [4, 6, 6, 74], [5, 0, 11, 70], [6, 0, 6, 73], [6, 6, 6, 70], [7, 0, 6, 67], [7, 6, 5, 61]] },
    C: { ch: ['Dm', 'Bb', 'Ebl', 'A7'], tune: [[0, 0, 6, 74], [0, 6, 4, 81], [0, 10, 2, 82], [1, 0, 6, 77], [1, 6, 5, 76], [2, 0, 3, 77], [2, 3, 3, 76], [2, 6, 6, 77], [3, 0, 11, 74], [4, 0, 3, 79], [4, 3, 3, 78], [4, 6, 6, 79], [5, 0, 11, 75], [6, 0, 6, 73], [6, 6, 6, 76], [7, 0, 11, 79]] },
  },
  form: { ...BOSS_FORM, combat: 'A' }, phases: ['AABA', 'ABCB', 'CBC'], tempo: { ...TEMPO, combat: 88 }, tunes: { combat: ['horn', 'none', 'horn', 'horn'] },
  beats: [{ dum: '9.....8.....', boom: '9.....7.....', udu: '...6.....6.7', clack: '..4..4..4..4' }, { dum: '9..7..8..7..', boom: '9.....8.....', udu: '....5.....6.', tak: '......8.....' }],
  more: [{ tom: '...6..6...67', shake: '6.3.5.3.6.3.', tak: '......7.....' }, { tom: '..66..6..667', shake: '656365636563', tak: '......8..6.8', clack: '7..5..7..5..' }],
  ost: ['0.10.10.10.1', '010010010012', '0.1.0.1.0.12'],
};
/** Mother Lustre: a waltz with a limp. She would like you to stay. */
const lustre: Style = {
  ...glazeworks, id: 'lustre',
  chapters: {
    A: { ch: ['Dl', 'Bbl', 'Dl', 'Fl'], tune: [[0, 0, 8, 78], [0, 8, 6, 76], [1, 0, 14, 73], [2, 0, 8, 77], [2, 8, 6, 76], [3, 0, 14, 74], [4, 0, 4, 78], [4, 4, 4, 80], [4, 8, 6, 81], [5, 0, 14, 85], [6, 0, 8, 84], [6, 8, 6, 81], [7, 0, 13, 77]] },
    B: { ch: ['Bm', 'Csm', 'Fsm', 'E'], tune: [[0, 0, 8, 71], [0, 8, 6, 78], [1, 0, 14, 74], [2, 0, 8, 76], [2, 8, 6, 80], [3, 0, 14, 73], [4, 0, 8, 81], [4, 8, 6, 80], [5, 0, 14, 78], [6, 0, 8, 76], [6, 8, 6, 71], [7, 0, 13, 68]] },
    C: { ch: ['Bbl', 'Fl', 'Csm', 'Dl'], tune: [[0, 0, 8, 74], [0, 8, 6, 82], [1, 0, 14, 81], [2, 0, 8, 72], [2, 8, 6, 81], [3, 0, 14, 79], [4, 0, 8, 80], [4, 8, 6, 85], [5, 0, 14, 83], [6, 0, 4, 81], [6, 4, 4, 83], [6, 8, 6, 78], [7, 0, 13, 80]] },
  },
  form: { ...BOSS_FORM, combat: 'A' }, phases: ['AABA', 'BABC', 'CBAC'], tempo: { ...glazeworks.tempo, combat: 120 }, tunes: { combat: ['glass', 'bottle', 'none', 'bottle'] },
  beats: [{ dum: '9.......7.....', glug: '....6.......6.', copper: '....5...5...5.', shake: '4...4...4.4.4.' }, { dum: '9...6...8.....', copper: '....7.......7.', glug: '......5...5...', boom: '8.............' }],
  more: [{ boom: '9.......7.....', tom: '......6...6.77', shake: '6.3.6.3.6.3.3.' }, { boom: '9...7...8...7.', tom: '..6...6...6.77', clack: '7.5.7.5.7.5.7.', ghost: '.4.4.4.4.4.4.4' }],
};
/** What is left of her: the same tune, slowly, on one glass, over almost nothing. */
const bare: Style = { ...lustre, id: 'mother.bare', phases: undefined, form: { explore: 'A', tension: 'A', combat: 'A' }, tempo: { ...glazeworks.tempo, explore: 58 }, tunes: { explore: ['glass'] }, cells: ['..............', '0.............'], head: [] };
/** The Unbroken: the theme as it was before anything cracked, in clean D major. As it takes damage the player's own dark version pushes in. */
const U: Record<string, Chord> = {
  ...K, D: { bass: 38, pad: [54, 57, 62, 69], pool: [2, 9, 6, 4, 11] }, A: { bass: 45, pad: [52, 57, 61, 64], pool: [9, 4, 1, 11, 2] }, Bm: { bass: 47, pad: [54, 59, 62, 66], pool: [11, 6, 2, 1, 9] }, G: { bass: 43, pad: [55, 59, 62, 66], pool: [7, 2, 11, 6, 9] }, A7: C.A7!,
};
const unbroken: Style = {
  ...longkiln, id: 'unbroken', chords: U,
  chapters: {
    A: { ch: ['D', 'A', 'Bm', 'G'], tune: [[0, 0, 8, 74], [0, 8, 8, 81], [1, 0, 8, 83], [1, 8, 8, 78], [2, 0, 15, 76], [3, 0, 8, 73], [3, 8, 8, 76], [4, 0, 8, 78], [4, 8, 8, 74], [5, 0, 15, 83], [6, 0, 8, 81], [6, 8, 8, 79], [7, 0, 15, 78]] },
    B: { ch: ['Bm', 'G', 'D', 'A'], tune: [[0, 0, 4, 78], [0, 4, 4, 76], [0, 8, 8, 74], [1, 0, 15, 71], [2, 0, 4, 79], [2, 4, 4, 78], [2, 8, 8, 76], [3, 0, 15, 74], [4, 0, 4, 81], [4, 4, 4, 79], [4, 8, 8, 78], [5, 0, 15, 86], [6, 0, 8, 85], [6, 8, 8, 81], [7, 0, 15, 76]] },
    C: { ch: ['Dm', 'Bb', 'Gm', 'A7'], tune: [[0, 0, 8, 74], [0, 8, 6, 81], [0, 14, 2, 82], [1, 0, 8, 77], [1, 8, 7, 76], [2, 0, 8, 74], [2, 8, 8, 77], [3, 0, 15, 82], [4, 0, 8, 79], [4, 8, 6, 74], [4, 14, 2, 75], [5, 0, 15, 70], [6, 0, 8, 73], [6, 8, 8, 76], [7, 0, 8, 79], [7, 8, 7, 81]] },
  },
  form: { ...BOSS_FORM, combat: 'A' }, phases: ['AB', 'ACB', 'CAC'], tempo: { ...longkiln.tempo, combat: 104 }, tunes: { combat: ['glass', 'flute', 'horn', 'flute'] }, pad: 'choir', arp: ['bowl', 'glass'], pluckBy: 'bowl',
  beats: [{ dum: '9.......7.......', clack: '....6.......6...', shake: '4...4...4...4.4.', boom: '8...............' }, { dum: '9.....6...8.....', clack: '....7.......7...', shake: '4.4.4.4.4.4.4.4.', boom: '8...............' }],
  more: [{ anvil: '....8.......8...', dum: '...6......7...6.', brick: '5.5.5.5.5.5.5.5.' }, { anvil: '....9..6....9.6.', tom: '..6..6....6..678', brick: '6555655565556555', boom: '........8.....7.' }],
};
export const STYLES: Record<string, Style> = { breakage, glazeworks, longkiln, kneader, mother: lustre, 'mother.bare': bare, lustre, unbroken };
