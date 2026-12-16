const fs = require('fs')
const vm = require('vm')
const lame = vm.runInNewContext(fs.readFileSync(require.resolve('lamejs/lame.min.js'), 'utf8') + ';lamejs')
const rate = 32000
const tau = 2 * Math.PI
let track, seed, loop
function random() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

// Render each gesture independently. Only the score wraps its releases across the loop.
function make(name, seconds, peak, render) {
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
  const pcm = Int16Array.from(
    track,
    (x, i) => ((32767 * peak * x) / max) * Math.min(1, i / (music ? 550 : 20), (track.length - i) / 550),
  )
  const enc = new lame.Mp3Encoder(1, rate, music ? 96 : 80)
  const bytes = []
  for (let i = 0; i < pcm.length; i += 1152)
    bytes.push(Buffer.from(enc.encodeBuffer(pcm.subarray(i, i + 1152))))
  bytes.push(Buffer.from(enc.flush()))
  fs.writeFileSync(__dirname + '/../assets/resources/audio/' + name + '.mp3', Buffer.concat(bytes))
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

make('Revive', 1.76, 0.43, () => {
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
make('Pickup', 0.26, 0.19, () => {
  rub(0, 0.145, 0.92, 1450, 3)
  mode(0.026, 314, 0.033, 0.35, 0.009, -0.32)
  needle(0.061, 803, 0.115)
})
make('Snap', 0.105, 0.085, () => {
  needle(0, 940, 0.34)
  rub(0, 0.052, 0.58, 1700)
})
make('Place', 0.28, 0.29, () => {
  cushion(0, 151, 0.74)
  rub(0.012, 0.13, 1.1)
  needle(0.027, 657, 0.26)
})
make('Invalid', 0.34, 0.2, () => {
  rub(0, 0.22, 0.64, 780, 4)
  cushion(0, 225, 0.43)
  cushion(0.111, 156, 0.38)
})
make('Tension', 0.26, 0.14, () => {
  rub(0, 0.187, 0.72, 1570, 6)
  mode(0.072, 392, 0.037, 0.18, 0.021, -0.34)
})
make('Unravel', 0.52, 0.22, () => {
  rub(0, 0.404, 0.71, 1280, 11)
  for (let i = 0; i < 7; i++) needle(0.02 + 0.031 * i + 0.003 * i * i, 560 + 46 * i, 0.13 - 0.011 * i)
})
make('Spool', 0.42, 0.16, () => {
  rub(0, 0.35, 0.64, 900, 8)
  for (let i = 0; i < 5; i++) needle(0.027 + i * 0.052, 590 - i * 31, 0.1)
})
make('Fall', 0.245, 0.12, () => {
  rub(0, 0.18, 0.8, 950)
  rub(0.064, 0.135, 0.38, 1870)
})
make('Bounce', 0.19, 0.15, () => {
  cushion(0, 184, 0.67)
  rub(0.04, 0.078, 0.79, 1150)
})
make('Knit', 0.15, 0.113, () => {
  needle(0, 895, 0.38)
  rub(0.008, 0.098, 0.55, 1540)
  needle(0.058, 1218, 0.21)
})
make('CatHappy', 0.55, 0.16, () => {
  rub(0, 0.44, 0.6, 460, 12)
  chord(0.025, [64, 69], 0.105, 0.18, 0.44)
})
for (const [i, n] of [55, 57, 60, 62, 64].entries()) {
  make('Combo' + i, 0.87, 0.21 + i * 0.019, () => {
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
make('Complete', 1.39, 0.26, () => {
  chord(0.01, [48, 55, 64, 67, 72], 0.077, 0.23, 1.18)
  note(0.36, 76, 0.13, 'felt', 0.75)
  note(0.57, 72, 0.17, 'felt', 0.67)
})
make('GameOver', 1.16, 0.22, () => {
  chord(0.01, [64, 60, 57, 52], 0.151, 0.25, 0.92)
})
make('Snip', 0.25, 0.22, () => {
  rub(0.005, 0.093, 0.69, 4700)
  rub(0.079, 0.066, 0.94, 5600)
  needle(0.093, 1370, 0.41)
  mode(0.096, 3620, 0.021, 0.11)
})
make('Shuffle', 0.45, 0.19, () => {
  for (let i = 0; i < 4; i++) {
    rub(i * 0.077, 0.135, 0.81, 1200 + 300 * i, 3)
    needle(0.051 + i * 0.077, 680 + i * 83, 0.135)
  }
})
make('Undo', 0.51, 0.2, () => {
  rub(0, 0.285, 0.52, 1410, 7)
  chord(0.04, [69, 64, 60], 0.088, 0.22, 0.46)
})
for (let i = 1; i <= 3; i++)
  make('Stars' + i, 1.46, 0.22, () => {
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
make('Music', 48, 0.49, () => {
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
