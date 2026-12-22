const fs = require('fs')
const vm = require('vm')
const loudness = require('./loudness.cjs')
const lame = vm.runInNewContext(fs.readFileSync(require.resolve('lamejs/lame.min.js'), 'utf8') + ';lamejs')
const rate = 32000
const tau = 2 * Math.PI
let track, seed, loop
function random() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

// Render each gesture independently. Only the score wraps its releases across the loop.
function make(name, seconds, render, { kbps = 64, target } = {}) {
  if (name === 'Music' && process.argv.includes('--effects')) return
  if (['Winding', 'Victory', 'Defeat'].includes(name)) throw Error('Reserved recording')
  loop = name === 'Music'
  seed = 83
  track = new Float32Array(Math.round(seconds * rate))
  render()
  const music = loop
  const dry = track.slice()
  // Short, dark room reflections, with a longer diffuse tail for the instruments.
  for (const [delay, gain] of [
    [0.019, 0.105],
    [0.031, -0.082],
    [0.047, 0.057],
    [0.071, 0.04],
    ...(music
      ? [
          [0.103, -0.05],
          [0.151, 0.044],
          [0.197, 0.033],
          [0.279, -0.024],
          [0.367, 0.016],
        ]
      : []),
  ]) {
    const lag = Math.round(delay * rate)
    let low = 0
    for (let i = music ? 0 : lag; i < track.length; i++) {
      low += 0.32 * (dry[(i + track.length - lag) % track.length] - low)
      track[i] += gain * low
    }
  }
  let max = 0
  for (const x of track) max = Math.max(max, Math.abs(x))
  if (!(max > 0)) throw Error(name)
  // Leave space for repeated ticks and simultaneous layers. Keep the music mix intact.
  const bed = /^(Snap|Bounce|Knit|Pull|Snip|Tension|Fall|Unravel|Bow|Spool|Deal|Rank)/.test(name)
  target ??= bed ? -22 : -20
  const gain = music ? 0.49 / max : Math.min(0.69 / max, 10 ** ((target - loudness(track, rate).level) / 20))
  const pcm = Int16Array.from(
    track,
    (x, i) => 32767 * gain * x * Math.min(1, i / (music ? 550 : 20), (track.length - i) / 550),
  )
  const enc = new lame.Mp3Encoder(1, rate, kbps)
  const bytes = []
  for (let i = 0; i < pcm.length; i += 1152)
    bytes.push(Buffer.from(enc.encodeBuffer(pcm.subarray(i, i + 1152))))
  bytes.push(Buffer.from(enc.flush()))
  const file = __dirname + '/../assets/resources/audio/' + name + '.mp3'
  fs.writeFileSync(file, Buffer.concat(bytes))
  if (!fs.existsSync(file + '.meta'))
    fs.writeFileSync(
      file + '.meta',
      JSON.stringify({ uuid: require('node:crypto').randomUUID() }, null, 2) + '\n',
    )
}

// Friction between fibres. Two bands of filtered noise follow the motion of the hand.
function rub(at, len, vol, cut = 1100, ribs = 0) {
  let slow = 0,
    fast = 0,
    smooth = 0,
    flutter = 0
  const start = Math.round(at * rate)
  for (let i = 0; i < len * rate && start + i < track.length; i++) {
    const p = i / (len * rate),
      raw = 2 * random() - 1
    const k = 1 - Math.exp((-tau * cut * (0.7 + 0.6 * p)) / rate)
    slow += k * 0.22 * (raw - slow)
    fast += k * (raw - fast)
    smooth += k * (fast - smooth)
    flutter += 0.004 * (raw - flutter)
    const grain = 1 + flutter * 3 + (ribs ? 0.32 * Math.sin(tau * ribs * (1.3 - 0.3 * p) * p) : 0)
    track[start + i] += vol * (smooth - slow) * grain * Math.sin(Math.PI * p) ** 1.25
  }
}

// Damped resonances of the wood, padded body and strings.
function mode(at, hz, life, vol, attack = 0.001, bend = 0) {
  const start = Math.round(at * rate),
    count = Math.ceil(life * 7 * rate)
  const decay = Math.exp(-1 / (rate * life)),
    relax = Math.exp(-1 / (rate * 0.014))
  let phase = 0,
    amp = vol,
    offset = bend
  for (let i = 0; i < count && (loop || start + i < track.length); i++) {
    phase += ((tau * hz) / rate) * (1 + offset)
    track[(start + i) % track.length] += Math.sin(phase) * amp * Math.min(1, i / (attack * rate))
    offset *= relax
    amp *= decay
  }
}
function needle(at, hz, v) {
  rub(at, 0.017, v * 0.85, 3850)
  mode(at, hz, 0.009, v, 0.00065, 0.04)
  mode(at, hz * 2.63, 0.005, v * 0.46)
  mode(at, hz * 4.32, 0.003, v * 0.19)
  mode(at, hz * 0.53, 0.016, v * 0.52)
}
function cushion(at, hz, v) {
  rub(at, 0.087, v * 1.5, 720)
  mode(at, hz, 0.033, v, 0.004, 0.54)
  mode(at, hz * 1.86, 0.021, v * 0.41, 0.003, 0.31)
}
function note(at, midi, v, kind = 'nylon', length = 1) {
  const hz = 440 * 2 ** ((midi - 69) / 12)
  const felt = kind === 'felt',
    bass = kind === 'bass'
  const life = length * (felt ? 0.39 : bass ? 0.23 : 0.21)
  const levels = felt
    ? [1, 0.45, 0.21, 0.068, 0.038]
    : bass
      ? [1, 0.61, 0.29, 0.11]
      : [1, 0.52, 0.23, 0.05, -0.065, -0.04]
  const attack = felt ? 0.014 : bass ? 0.009 : 0.004
  levels.forEach((gain, i) => {
    const f = hz * (i + 1) * (1 + 0.00013 * i * i)
    mode(at, f, life / (1 + i * 0.51), v * gain, attack / (1 + i * 0.24), felt ? 0 : 0.012)
    if (felt && i < 3) mode(at, f * 1.0018, (life * 0.85) / (1 + i * 0.5), v * gain * 0.45, attack)
  })
  rub(at, 0.034, v * (felt ? 0.21 : 0.47), felt ? 870 : 2300)
}
function chord(at, notes, gap, v, len = 1) {
  notes.forEach((n, i) => note(at + i * gap, n, v * (1 - 0.055 * i), 'nylon', len))
}

// Skin cues share the same room, gain staging and encoder as the classic effects.
require('./skin-sounds.cjs')({
  make, mode, rub, needle, cushion, squeak,
  wave(at, len, sample) {
    const start = Math.round(at * rate)
    for (let i = 0; i < len * rate && start + i < track.length; i++)
      track[start + i] += sample(i / rate, i / (rate * len), tau / rate)
  },
})
if (process.argv.includes('--skins')) return

make('Revive', 1.76, () => {
  needle(0, 815, 0.31)
  rub(0.025, 0.45, 0.48, 1600, 9)
  chord(0.19, [55, 60, 64, 67, 72], 0.084, 0.23, 0.62)
  for (const beat of [0.64, 0.87]) {
    cushion(beat, 124, 0.37)
    mode(beat + 0.077, 165, 0.049, 0.22, 0.006, 0.26)
  }
  chord(1.035, [64, 67, 72, 76, 79], 0.061, 0.19, 0.63)
  note(1.33, 84, 0.108, 'felt', 0.48)
})
// A little cloth creature. Glide through three pitches and open the mouth
// mid-syllable, then close down to a hum. A soft wobble goes on the tail.
function squeak(at, len, pitches, v, mouth = 0.5, wobble = 0.03) {
  const start = Math.round(at * rate)
  let phase = 0
  for (let i = 0; i < len * rate && start + i < track.length; i++) {
    const t = i / rate,
      p = t / len
    const j = p < 0.42 ? 0 : 1
    const u = j ? (p - 0.42) / 0.58 : p / 0.42
    const pitch = pitches[j] + (pitches[j + 1] - pitches[j]) * u * u * (3 - 2 * u)
    phase += (tau * pitch * (1 + wobble * Math.sin(13 * tau * t) * p)) / rate
    const open = Math.sin(Math.PI * p)
    const body =
      Math.sin(phase) +
      mouth * open * (0.62 * Math.sin(2 * phase) + 0.28 * Math.sin(3 * phase) + 0.13 * Math.sin(5 * phase))
    track[start + i] += v * body * open ** 0.72 * (1.12 - 0.5 * p)
  }
}
function takes(name, len, render) {
  for (const [i, ratio] of [1, 1.12, 0.9].entries())
    make(name + (i || ''), len, () => {
      seed += i * 61
      render(ratio, i)
    })
}
takes('Pickup', 0.25, (r, i) => {
  rub(0, 0.145, 1.1, 1450, 3)
  mode(0.01, 314 * r, 0.035, 0.31, 0.009, -0.32)
  squeak(0.024, 0.112 + i * 0.009, [260, 370 * r, 505 * r], 0.19)
})
takes('Snap', 0.115, (r) => {
  needle(0, 825 * r, 0.16)
  mode(0.005, 435 * r, 0.029, 0.24, 0.002, 0.27)
  rub(0, 0.057, 0.77, 1630)
})
takes('Place', 0.26, (r) => {
  cushion(0, 164 * r, 0.61)
  rub(0.012, 0.13, 1.05)
  needle(0.027, 657 * r, 0.2)
  squeak(0.008, 0.1, [505 * r, 261 * r, 202], 0.29, 0.3)
})
takes('Invalid', 0.35, (r, i) => {
  rub(0, 0.19, 0.72, 840, 4)
  squeak(0, 0.097, [348, 465 * r, 404 * r], 0.32)
  squeak(0.102, 0.17, [351 * r, 266, 150 + i * 22], 0.32, 0.85, 0.09)
  cushion(0.218, 163, 0.27)
})
make('Hello', 0.45, () => {
  rub(0, 0.24, 0.84, 1210, 3)
  squeak(0, 0.108, [280, 392, 350], 0.32)
  squeak(0.118, 0.21, [356, 587, 495], 0.33, 0.84)
  note(0.22, 76, 0.09, 'felt', 0.23)
})
make('Button', 0.16, () => {
  needle(0, 603, 0.22)
  squeak(0.008, 0.078, [410, 680, 540], 0.24, 0.18)
})
make('Flip', 0.55, () => {
  rub(0, 0.4, 1.1, 1130, 4)
  rub(0.123, 0.226, 0.55, 2350)
  squeak(0.035, 0.305, [183, 422, 133], 0.092, 0.18)
  cushion(0.376, 170, 0.21)
})
make('Deal', 0.38, () => {
  for (let i = 0; i < 3; i++) {
    const t = i * 0.08
    rub(t, 0.12, 0.69, 960, 2)
    mode(t, [262, 330, 392][i], 0.032, 0.25, 0.003, 0.56)
  }
})
make('Twins', 0.29, () => {
  cushion(0, 172, 0.34)
  for (const t of [0, 0.085]) {
    needle(t, 812, 0.14)
    squeak(t, 0.104, t ? [524, 690, 615] : [262, 345, 307], 0.21, 0.24)
  }
})
make('Bomb', 0.4, () => {
  cushion(0, 114, 0.66)
  rub(0, 0.155, 1.5, 2010, 5)
  for (let i = 0; i < 4; i++) {
    const t = 0.052 + i * 0.059
    squeak(t, 0.071, [532 + i * 105, 315 + i * 41, 190], 0.28 - 0.036 * i, 0.42)
  }
})
make('Bolt', 0.34, () => {
  for (let i = 0; i < 5; i++) {
    const t = i * 0.046
    rub(t, 0.037, 0.65, 3700)
    squeak(t, 0.057, [330, 860 - i * 58, 226], 0.28, 0.67)
  }
  needle(0.228, 745, 0.28)
})
make('Chomp', 0.405, () => {
  for (const t of [0, 0.135]) {
    rub(t, 0.075, 1.1, 1950, 5)
    needle(t + 0.018, 523, 0.26)
    cushion(t, 192, 0.26)
  }
  squeak(0.164, 0.18, [338, 186, 229], 0.32, 1, 0.08)
})
make('Tumble', 0.67, () => {
  rub(0, 0.517, 0.86, 1060, 14)
  for (let i = 0; i < 6; i++) {
    const at = 0.121 * i - 0.006 * i * i
    mode(at, 201 + 37 * i, 0.029, 0.24, 0.002, -0.34)
  }
  squeak(0.34, 0.195, [330, 465, 775], 0.15, 0.65)
  cushion(0.534, 118, 0.46)
})
make('Bow', 0.32, () => {
  rub(0, 0.13, 0.76, 1650, 6)
  needle(0.081, 841, 0.2)
  chord(0.05, [76, 79], 0.061, 0.19, 0.26)
})
make('Bonus', 0.57, () => {
  squeak(0, 0.21, [196, 360, 523], 0.23)
  chord(0.14, [67, 72, 76, 79], 0.065, 0.18, 0.33)
})
make('Giggle', 0.57, () => {
  for (let i = 0; i < 3; i++) {
    const hz = [520, 586, 440][i]
    const t = [0, 0.115, 0.251][i]
    rub(t, 0.07, 0.61, 1760)
    squeak(t, i === 2 ? 0.206 : 0.105, [hz * 0.75, hz, hz * 0.65], 0.25, 0.78, 0.06)
  }
})
make('Tension', 0.26, () => {
  rub(0, 0.187, 0.72, 1570, 6)
  mode(0.072, 392, 0.037, 0.18, 0.021, -0.34)
})
make('Unravel', 0.52, () => {
  rub(0, 0.404, 0.71, 1280, 11)
  for (let i = 0; i < 7; i++) needle(0.02 + 0.031 * i + 0.003 * i * i, 560 + 46 * i, 0.13 - 0.011 * i)
})
make('Spool', 0.42, () => {
  rub(0, 0.35, 0.64, 900, 8)
  for (let i = 0; i < 5; i++) needle(0.027 + i * 0.052, 590 - i * 31, 0.1)
})
make('Fall', 0.245, () => {
  rub(0, 0.18, 0.8, 950)
  rub(0.064, 0.135, 0.38, 1870)
})
takes('Bounce', 0.19, (r) => {
  cushion(0, 184 * r, 0.67)
  squeak(0.012, 0.091, [261, 315 * r, 171], 0.28, 0.17)
  rub(0.04, 0.078, 0.79, 1150)
})
takes('Knit', 0.15, (r, i) => {
  needle(0.005, 700 * r, 0.14)
  rub(0, 0.11, 0.65, 1030 + 150 * i, 2)
  mode(0.01, [330, 392, 294][i], 0.024, 0.16, 0.004)
})
make('Pull', 0.16, () => {
  rub(0, 0.119, 0.74, 925, 4)
  mode(0.018, 246, 0.032, 0.166, 0.01, -0.21)
})
for (const [i, hz] of [330, 392, 494, 587, 659].entries())
  make('Rank' + i, 0.17, () => {
    squeak(0, 0.073, [hz * 0.48, hz, hz * 1.05], 0.23, 0.14)
    mode(0.028, hz, 0.038, 0.08, 0.003)
  })
make('CatHappy', 0.55, () => {
  rub(0, 0.44, 0.6, 460, 12)
  chord(0.025, [64, 69], 0.105, 0.18, 0.44)
})
for (const [i, n] of [55, 57, 60, 62, 64].entries()) {
  make('Combo' + i, 0.87, () => {
    const scale = [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79]
    chord(
      0.005,
      [n, scale[i + 2], scale[i + 3], scale[i + 5], scale[i + 6]].slice(0, 2 + i),
      0.078,
      0.37,
      0.65,
    )
    if (i >= 2) note(0.251, scale[i + 3], 0.105, 'felt', 0.38)
  })
}
make('Complete', 1.39, () => {
  chord(0.01, [48, 55, 64, 67, 72], 0.077, 0.23, 1.18)
  note(0.36, 76, 0.13, 'felt', 0.75)
  note(0.57, 72, 0.17, 'felt', 0.67)
})
make('GameOver', 1.16, () => {
  chord(0.01, [64, 60, 57, 52], 0.151, 0.25, 0.92)
})
make('Snip', 0.25, () => {
  rub(0.005, 0.093, 0.69, 4700)
  rub(0.079, 0.066, 0.94, 5600)
  needle(0.093, 1370, 0.41)
  mode(0.096, 3620, 0.021, 0.11)
})
make('Shuffle', 0.45, () => {
  for (let i = 0; i < 4; i++) {
    rub(i * 0.077, 0.135, 0.81, 1200 + 300 * i, 3)
    needle(0.051 + i * 0.077, 680 + i * 83, 0.135)
  }
})
make('Undo', 0.51, () => {
  rub(0, 0.285, 0.52, 1410, 7)
  chord(0.04, [69, 64, 60], 0.088, 0.22, 0.46)
})
for (let i = 1; i <= 3; i++)
  make('Stars' + i, 1.46, () => {
    chord(0.075, [60, 64, 67].slice(0, i), 0.178, 0.24)
    note(0.17 * i, 72, 0.11, 'felt', 0.74)
  })

// 32 bars in 6/8, dotted quarter = 80. A dash in the melody leaves space for the guitar.
const voicings = {
  C: [36, 55, 60, 64],
  G: [35, 55, 59, 62],
  Am: [33, 52, 57, 60],
  Em: [40, 55, 59, 64],
  F: [41, 53, 57, 60],
  Dm: [38, 53, 57, 62],
  G7: [31, 53, 59, 62],
  C6: [36, 57, 60, 64],
}
const phrases = [
  [
    'C G Am Em F C Dm G7',
    [
      '64 - 67 69 - 67',
      '62 - - - - 64',
      '60 - 64 67 - 64',
      '59 - - - - -',
      '60 - 62 64 - 65',
      '64 - - 60 - -',
      '57 - 60 62 - 64',
      '62 - - - 55 59',
    ],
  ],
  [
    'C G Am Em F G7 C C6',
    [
      '64 - 67 72 - 69',
      '67 - - 62 - -',
      '64 - 60 57 - 60',
      '59 - - - - 55',
      '57 - 60 65 - 64',
      '62 - 59 55 - 59',
      '60 - - - - -',
      '- - - - 64 67',
    ],
  ],
  [
    'F C Dm Am F Em Dm G7',
    [
      '69 - - 72 - 69',
      '67 - 64 - - -',
      '65 - - 69 - 65',
      '64 - 60 - - -',
      '60 - 65 69 - -',
      '67 - 64 59 - -',
      '62 - 60 57 - 53',
      '55 - - - 59 62',
    ],
  ],
  [
    'C G Am Em F G7 C C6',
    [
      '64 - 67 69 - 67',
      '62 - - - - 64',
      '60 - 64 67 - 72',
      '71 - - 67 - -',
      '69 - 65 60 - -',
      '62 - 59 55 - 59',
      '60 - - 64 - 62',
      '60 - - - - -',
    ],
  ],
]
make('Music', 48, () => {
  phrases.forEach(([changes, melody], section) => {
    changes.split(' ').forEach((symbol, bar) => {
      const index = section * 8 + bar,
        t = index * 1.5
      const [root, low, mid, high] = voicings[symbol]
      const end = bar === 7 || (bar === 6 && section % 2)
      note(t, root, 0.47, 'bass', end ? 1.43 : 1)
      if (!end && bar % 2 === 0) note(t + 0.762, root + 7, 0.23, 'bass', 0.72)
      // Alternate the picking direction, leaving the second beat open at cadences.
      const pattern = bar % 2 ? [low, high, mid, low, high, mid] : [low, mid, high, mid, low, high]
      pattern.forEach((pitch, j) => {
        if ((end && j >= 3) || (j === 5 && bar % 3 === 0)) return
        note(
          t + 0.009 + j * 0.25 + random() * 0.014,
          pitch,
          [0.26, 0.155, 0.145, 0.21, 0.14, 0.12][j],
          'nylon',
          0.92,
        )
      })
      melody[bar].split(' ').forEach((pitch, j) => {
        if (pitch === '-') return
        const time = t + 0.017 + j * 0.25 + random() * 0.017
        note(time, Number(pitch), j % 3 === 0 ? 0.321 : 0.237, 'felt', end ? 1.2 : 0.86)
      })
      if (section !== 0 && !end) {
        rub(t + 0.675, 0.174, 0.085, 1940, 3)
        needle(t + 0.762, 728, 0.042)
        if (section === 2) rub(t + 1.165, 0.132, 0.071, 1620)
      }
    })
  })
})
