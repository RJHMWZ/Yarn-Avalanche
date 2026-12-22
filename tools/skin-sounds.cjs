// One sound palette per yarn character. Render offline so mirror hits keep their
// timing on the mini-game, Web Audio and Canvas players, even at a low frame rate.
module.exports = function skinSounds({ make, mode, rub, needle, cushion, squeak, wave }) {
  const tau = Math.PI * 2
  const sin = Math.sin
  function palette(name, hit, clear) {
    for (const [i, ratio] of [1, 1.12246].entries()) {
      for (const twin of [false, true]) {
        const key = name + (twin ? 'Twins' : 'Place') + (i || '')
        make(
          key,
          twin ? 0.218 : 0.15,
          () => {
            hit(0, ratio, 1)
            // A higher reply follows the first contact, before the yarn starts to unravel.
            if (twin) hit(i ? 0.072 : 0.082, ratio * (i ? 4 / 3 : 1.5), 0.85)
          },
          { kbps: 48, target: -20.5 },
        )
      }
    }
    make(name + 'Clear', 0.398, clear, { kbps: 48, target: -20 })
  }

  // Mochi: a soft squash, then round water drops which pop upwards.
  function bubble(at, hz, v) {
    mode(at, hz, 0.028, v, 0.006, -0.66)
    mode(at, hz * 2, 0.012, 0.22 * v, 0.004, -0.56)
  }
  palette(
    'Mochi',
    (at, r, v) => {
      cushion(at, 183 * r, 0.48 * v)
      bubble(at + 0.006, 535 * r, 0.8 * v)
    },
    () => {
      for (const [i, hz] of [440, 660, 880, 1318].entries()) {
        bubble([0, 0.077, 0.141, 0.187][i], hz, 1 - i * 0.11)
      }
      bubble(0.264, 1046, 0.46)
    },
  )

  // Arcade: a short duty-cycle pulse wave. Stop the harmonics below Nyquist.
  function chip(at, hz, len, v, duty = 0.25) {
    wave(at, len, (t, p) => {
      let value = 0
      for (let h = 1; h <= Math.min(8, 7400 / hz); h++)
        value += (sin(h * tau * hz * t) * sin(h * Math.PI * duty)) / h
      return value * v * Math.min(1, t * 700, (1 - p) * 8) * (1 - 0.32 * p)
    })
  }
  palette(
    'Arcade',
    (at, r, v) => {
      chip(at, r * 659, 0.033, v)
      chip(at + 0.033, r * 330, 0.045, v * 0.83, 0.5)
    },
    () => {
      for (const [i, hz] of [523, 659, 784, 1047, 1319, 1568].entries())
        chip(i * 0.041, hz, i === 5 ? 0.092 : 0.04, 1 - 0.08 * i, i % 2 ? 0.5 : 0.25)
      chip(0.307, 1568, 0.048, 0.16)
    },
  )

  // Buttons: hard shell on a wooden sewing box, with a smaller rim tick.
  function clack(at, hz, v) {
    mode(at, hz, 0.026, v, 0.0015, 0.04)
    mode(at, hz * 2.77, 0.011, v * 0.55)
    mode(at, hz * 4.31, 0.006, v * 0.24)
    rub(at, 0.026, 1.6 * v, 2850, 2)
    needle(at + 0.021, 1.96 * hz, 0.4 * v)
  }
  palette(
    'Buttons',
    (at, r, v) => {
      clack(at, 338 * r, v)
      rub(at + 0.008, 0.072, 0.87 * v, 1430, 3)
    },
    () => {
      rub(0, 0.22, 0.71, 1320, 9)
      for (const [i, hz] of [392, 659, 494, 784, 1046].entries())
        clack([0, 0.062, 0.116, 0.158, 0.196][i], hz, 1 - 0.08 * i)
      mode(0.196, 523, 0.065, 0.6)
    },
  )

  // Starlit: a celesta doubled slightly sharp, then a cascade of glass chimes.
  function glass(at, hz, v, sustain) {
    mode(at, hz, sustain, v, 0.004)
    mode(at, hz * 1.006, sustain, v * 0.46, 0.007)
    mode(at, hz * 2.756, sustain * 0.46, v * 0.35, 0.002)
    mode(at, hz * 4.07, sustain * 0.29, v * 0.16, 0.001)
  }
  palette(
    'Starlit',
    (at, r, v) => {
      glass(at, 783.99 * r, v, 0.054)
      mode(at, 392 * r, 0.034, v * 0.49, 0.002)
    },
    () => {
      for (const [i, hz] of [784, 1175, 1568, 2349, 1976].entries())
        glass([0, 0.043, 0.086, 0.125, 0.183][i], hz, 1 - i * 0.126, 0.088)
      glass(0.145, 987.77, 0.43, 0.113)
    },
  )

  // Retro: a rubbery plunger and a bent, muted reed flourish.
  function reed(at, length, start, end, v) {
    let phase = 0
    wave(at, length, (t, p, step) => {
      phase += step * (end + (start - end) * (1 - p) ** 3 + 12 * sin(t * tau * 10))
      const buzz = sin(phase) + 0.49 * sin(phase * 3) + 0.22 * sin(phase * 5)
      return v * buzz * Math.min(1, p * 9) * (1 - p ** 2)
    })
  }
  palette(
    'Retro',
    (at, r, v) => {
      reed(at, 0.111, 505 * r, 226 * r, v)
      mode(at, 141 * r, 0.027, 0.57 * v, 0.002, 0.74)
    },
    () => {
      reed(0, 0.095, 228, 330, 1)
      reed(0.097, 0.081, 371, 392, 0.87)
      reed(0.181, 0.18, 405, 784, 0.72)
      reed(0.183, 0.162, 282, 523, 0.44)
    },
  )

  // Kitty: velvet paw, a chirrup, and a voiced 'mew' with changing vowel resonances.
  function voice(at, len, pitches, formants, v, wobble) {
    let phase = 0
    wave(at, len, (t, p, step) => {
      const u = p * (pitches.length - 1),
        k = Math.floor(u)
      const hz =
        (pitches[k] + (pitches[k + 1] - pitches[k]) * (0.5 - 0.5 * Math.cos(Math.PI * (u - k)))) *
        (1 + wobble * sin(tau * t * 24))
      phase += hz * step
      const open = sin(Math.PI * p)
      const f1 = formants[0] + (formants[1] - formants[0]) * open
      let out = 0.63 * sin(phase)
      for (let i = 2; i <= 7; i++) {
        const band = (f, width) => Math.exp(-(((hz * i - f) / width) ** 2))
        out += sin(phase * i) * (0.58 * band(f1, 420) + 0.28 * band(formants[2], 550))
      }
      return v * out * open ** 0.7 * (1 - p * 0.28)
    })
  }
  palette(
    'Kitty',
    (at, r, v) => {
      cushion(at, 246 * r, v * 0.6)
      voice(at + 0.004, 0.102, [418 * r, 680 * r, 565 * r], [660, 1190, 2230], v, 0.017)
    },
    () => {
      voice(0, 0.382, [385, 515, 724, 681, 618, 467, 324], [600, 1430, 2560], 1, 0.012)
      glass(0.256, 1320, 0.24, 0.065)
      glass(0.308, 1760, 0.16, 0.05)
    },
  )

  // Neon: FM current switches on, charges up, and locks to a clean interval.
  function laser(at, length, from, to, v) {
    let phase = 0
    wave(at, length, (t, p, step) => {
      phase += (to + (from - to) * (1 - p) ** 5) * step
      const index = 2.4 * (1 - p) ** 4
      const carrier = sin(phase + index * sin(2.001 * phase))
      return v * carrier * Math.min(1, p * 38) * (1 - p) ** 1.6
    })
  }
  palette(
    'Neon',
    (at, r, v) => {
      laser(at, 0.134, r * 1300, r * 205, v)
      laser(at + 0.052, 0.069, r * 380, r * 660, v * 0.54)
    },
    () => {
      laser(0, 0.171, 174, 1200, 1)
      laser(0.097, 0.138, 1480, 494, 0.85)
      for (const hz of [659, 988]) {
        laser(0.19, 0.177, hz * 0.98, hz, 0.48)
        mode(0.19, hz, 0.062, 0.4, 0.009)
      }
    },
  )

  // Ink: quick brush stroke across paper, answering plucks in a pentatonic scale.
  function pluck(at, hz, v, len) {
    for (const [i, a] of [1, 0.62, -0.2, -0.36, 0.22, 0.11].entries())
      mode(at, hz * (i + 1.004), len / (1 + i * 0.35), a * v, 0.0012, 0.08)
    rub(at, 0.031, 1.25 * v, 3550)
  }
  palette(
    'Ink',
    (at, r, v) => {
      rub(at, 0.067, 1.58 * v, 2380)
      pluck(at + 0.013, 294 * r, v, 0.052)
    },
    () => {
      rub(0, 0.142, 1.28, 3150, 2)
      for (const [i, hz] of [784, 659, 523, 392].entries()) pluck(i * 0.036, hz, 0.65, 0.053)
      pluck(0.166, 196, 0.78, 0.1)
      pluck(0.188, 587.33, 0.63, 0.081)
      mode(0.184, 1174.66, 0.091, 0.28, 0.018, -0.17)
    },
  )

  // Cyclops: a round low vowel, then two wobbly chuckles.
  const throat = [360, 760, 1210]
  palette(
    'Cyclops',
    (at, r, v) => {
      voice(at, 0.129, [127 * r, 208 * r, 118 * r], throat, v, 0.073)
      mode(at, 145 * r, 0.034, 0.64 * v, 0.002, 0.55)
    },
    () => {
      voice(0, 0.15, [152, 275, 211], throat, 1, 0.055)
      voice(0.14, 0.216, [233, 342, 185], [305, 991, 1540], 0.92, 0.047)
      mode(0.21, 153, 0.04, 0.46, 0.004, 0.36)
    },
  )

  // Pop: sticker snap, hand claps and a bright, syncopated chord.
  function clap(at, v) {
    for (const i of [0, 1, 2]) rub(at + i * 0.008, 0.015, v * (2.3 - i * 0.27), 4350)
    rub(at + 0.018, 0.059, v * 1.2, 2400)
    mode(at, 312, 0.02, 0.64 * v, 0.001, 0.67)
  }
  palette(
    'Pop',
    (at, r, v) => {
      clap(at, v)
      squeak(at + 0.01, 0.066, [869 * r, 372 * r, 267 * r], v * 0.65, 0.58)
    },
    () => {
      for (const [at, root] of [
        [0, 392],
        [0.158, 523],
      ]) {
        clap(at, 1.06)
        for (const ratio of [1, 1.25, 1.5]) {
          const hz = root * ratio
          mode(at + 0.009, hz, 0.064, 0.46, 0.004, -0.08)
          mode(at + 0.009, hz * 2, 0.027, 0.23, 0.003, -0.1)
        }
      }
      squeak(0.218, 0.117, [590, 1050, 1560], 0.37, 0.24)
    },
  )
}
