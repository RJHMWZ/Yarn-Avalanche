const fs = require('fs'),
  vm = require('vm'),
  lame = vm.runInNewContext(fs.readFileSync(require.resolve('lamejs/lame.min.js'), 'utf8') + ';lamejs')
const rate = 24000,
  pi = Math.PI * 2
let seed = 1
function make(name, dur, notes = [], noise = 0, pulses = 0) {
  const enc = new lame.Mp3Encoder(1, rate, 64),
    bytes = [],
    pcm = new Int16Array(Math.ceil(rate * dur))
  let low = 0
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate,
      p = t / dur
    seed = (seed * 16807) % 2147483647
    low = low * 0.73 + (seed / 2147483647 - 0.5) * 0.54
    let amp = noise * low * (0.62 + 0.38 * Math.sin(pi * pulses * t)) * Math.sin(Math.PI * p) ** 0.52
    for (let [when, hz, decay = 0.1, vol = 0.36, slide = 0] of notes) {
      const a = t - when
      if (a < 0 || a > decay * 7) continue
      const phase = pi * hz * (a + slide * 0.05 * (1 - Math.exp(-20 * a)))
      amp +=
        vol *
        (Math.sin(phase) + 0.19 * Math.sin(phase * 2.004) + 0.065 * Math.sin(phase * 3.02)) *
        Math.min(1, a * 400) *
        Math.exp(-a / decay)
    }
    pcm[i] = Math.tanh(amp) * 30000 * Math.min(1, (dur - t) * 65)
  }
  for (let i = 0; i < pcm.length; i += 1152)
    bytes.push(Buffer.from(enc.encodeBuffer(pcm.subarray(i, i + 1152))))
  bytes.push(Buffer.from(enc.flush()))
  fs.writeFileSync(__dirname + '/../assets/resources/audio/' + name + '.mp3', Buffer.concat(bytes))
}
make('Pickup', 0.29, [
  [0, 455, 0.052, 0.32, -0.2],
  [0.055, 755, 0.052, 0.2],
])
make('Snap', 0.115, [[0, 890, 0.018, 0.16]], 0.04)
make('Place', 0.23, [[0, 128, 0.043, 0.58, 1.1]], 0.4)
make('Invalid', 0.32, [
  [0, 320, 0.046],
  [0.09, 216, 0.06],
])
make('Tension', 0.21, [[0, 530, 0.05, 0.21, -0.75]], 0.22, 34)
make('Unravel', 0.49, [], 0.68, 28)
make(
  'Spool',
  0.4,
  Array.from({ length: 9 }, (_, i) => [i * 0.034, 540 + i * 68, 0.014, 0.1]),
  0.24,
  29,
)
make('Fall', 0.23, [], 0.21)
make('Bounce', 0.21, [[0, 148, 0.047, 0.45, 1.8]], 0.17)
make(
  'Knit',
  0.136,
  [
    [0, 1020, 0.016, 0.23],
    [0.064, 741, 0.012, 0.22],
  ],
  0.13,
)
make('CatHappy', 0.4, [
  [0, 665, 0.12, 0.19, -0.68],
  [0.125, 585, 0.07, 0.11, 0.32],
])
for (let i = 0; i < 5; i++)
  make(
    'Combo' + i,
    0.61,
    [1, 1.25, 1.5, 2].slice(0, i + 2).map((f, j) => [j * 0.065, f * 392 * 2 ** ((i * 2) / 12), 0.108, 0.25]),
  )
make(
  'Complete',
  1.42,
  [523, 659, 784, 1046, 1318, 1568].map((hz, i) => [i * 0.113, hz, 0.215, 0.25]),
)
make(
  'GameOver',
  1.1,
  [494, 440, 370, 294].map((hz, i) => [i * 0.164, hz, 0.175, 0.28]),
)
make(
  'Music',
  16,
  Array.from({ length: 32 }, (_, i) => [
    i * 0.5,
    [523, 659, 784, 988, 880, 784, 659, 587, 440, 523, 659, 784, 659, 587, 523, 392][i % 16],
    0.29,
    0.115,
  ]).concat([131, 110, 87, 98, 131, 110, 87, 98].map((f, i) => [i * 2, f, 0.68, 0.17])),
)
make(
  'Snip',
  0.24,
  [
    [0.03, 1400, 0.024, 0.22, -0.32],
    [0.118, 970, 0.021, 0.26, 0.25],
  ],
  0.58,
  12,
)
make(
  'Shuffle',
  0.36,
  [
    [0, 294, 0.088, 0.24],
    [0.074, 440, 0.079, 0.22],
    [0.15, 659, 0.095, 0.24],
  ],
  0.34,
  15,
)
make('Undo', 0.4, [
  [0, 735, 0.074, 0.3, 0.52],
  [0.07, 498, 0.086, 0.3, 0.35],
  [0.147, 392, 0.082, 0.25],
])
for (let stars = 1; stars <= 3; stars++)
  make(
    'Stars' + stars,
    1.55,
    [523, 659, 784].slice(0, stars).flatMap((hz, j) => [
      [0.38 + j * 0.155, hz, 0.17, 0.26],
      [0.42 + j * 0.155, hz * 2, 0.15, 0.16],
    ]),
  )
