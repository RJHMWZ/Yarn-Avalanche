export const Config = {
  // Force the test panel on a device build. Local previews already show it.
  debug: false,
  colors: ['#ff5971', '#ffca39', '#39dc9e', '#41c8ff', '#bc88ff', '#ff8837'],
  weights: [30, 40, 20, 10],
  seed: 0,
  // Reserves are budgeted per player move, not per line.
  advanced: true,
  reserve: true,
  reserveWaves: 1,
  reserveDepth: 2,
  reserveCap: 4,
  feedback: { pop: 900, celebrate: 1400, purr: 425, fastPurr: 190, fastKnit: 490, needle: 142 },
  score: { place: 5, cell: 10, lines: [1, 1.5, 2, 3, 4], chains: [1, 1.5, 2, 2.5, 3], empty: 500 },
  // Cumulative milestones for left ear, right ear, body and tail.
  knit: [31, 52, 89, 120],
  opening: ['...2..33', '..42.5..', '11.2.55.', '.44...22', '001..344', '00.255..', '..32..33', '11.1.11.'],
  first: [
    { shape: 'L4', color: 0 },
    { shape: 'box', color: 2 },
    { shape: 'T', color: 3 },
  ],
  target: { slot: 1, x: 3, y: 3 },
  anim: {
    pickup: 100,
    lift: 104,
    snap: 0.32,
    tilt: 4,
    place: 158,
    return: 285,
    hold: 105,
    tear: 208,
    step: 25,
    fly: 700,
    hover: 52,
    fall: 104,
    bounce: 148,
    slide: 172,
    feed: 215,
    knit: 670,
    zoom: [0, 0.022, 0.034, 0.044, 0.05],
    shake: [0, 0, 3, 5, 7],
    hint: 280,
  },
  quality: [
    { particles: 38, samples: 12, fps: 30 },
    { particles: 85, samples: 19, fps: 60 },
    { particles: 155, samples: 26, fps: 60 },
  ],
  audio: { music: 0.24, sound: 0.65, interval: 46 },
}
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(n, b))
export const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3)
export const back = (t: number) => 1 + 2.45 * Math.pow(clamp(t) - 1, 3) + 1.45 * Math.pow(clamp(t) - 1, 2)
export const wave = (t: number) => Math.sin(clamp(t) * Math.PI)
export class Random {
  constructor(public seed: number) {}
  next() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  pick<T>(items: T[]) {
    return items[Math.floor(this.next() * items.length)]
  }
}
