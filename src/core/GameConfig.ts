// Display names and legacy sound keys share stable numeric save IDs.
export const skinNames = [
  'Classic', 'Wrap', 'Basket', 'Cable', 'Ribbed', 'Quilt', 'Fleece', 'Shell', 'Denim', 'Zigzag', 'Velvet',
]
export const skinSounds = [
  'Classic', 'Mochi', 'Arcade', 'Buttons', 'Starlit', 'Retro', 'Kitty', 'Neon', 'Ink', 'Cyclops', 'Pop',
]

export const Config = {
  // Force the test panel on a device build. Local previews already show it.
  debug: false,
  menu: { transitions: true },
  colors: ['#ff5971', '#ffca39', '#39dc9e', '#41c8ff', '#bc88ff', '#ff8837'],
  weights: [30, 40, 20, 10],
  seed: 0,
  advanced: true,
  feedback: { pop: 900, celebrate: 1400, purr: 425, fastPurr: 190, fastKnit: 490, needle: 142 },
  winPoints: { normal: 3000, special: 6000, daily: 3000 },
  score: { cell: 10, lines: [1, 1.5, 2, 3, 4], chains: [1, 1.5, 2, 2.5, 3], empty: 500 },
  // Cumulative milestones for left ear, right ear, body and tail.
  knit: [31, 52, 89, 120],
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
    knit: 670,
    zoom: [0, 0.009, 0.014, 0.019, 0.025],
    shake: [0, 0, 0.8, 1.4, 2],
  },
  quality: [
    { particles: 38, samples: 12, fps: 30 },
    { particles: 85, samples: 19, fps: 60 },
    { particles: 155, samples: 26, fps: 60 },
  ],
  audio: { music: 0.24, sound: 0.78, interval: 46 },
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
