import { G, X, Y, layout, pic } from '../ui/Art'
import { Config, back, clamp, ease, wave } from '../core/GameConfig'
import type { Round } from '../board/CascadeSystem'

const tau = 2 * Math.PI

function spin(
  g: G,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
  turn: number,
  alpha: number,
  color?: string,
) {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  pic(g, key, 0, 0, w, h, alpha, color)
  g.restore()
}

// Follow the same tear delays as the cloth. Intersecting seams split at the crossing.
export function lightSeams(
  g: G,
  round: Round,
  delays: number[],
  t: number,
  speed: number,
  quality: number,
  reduced: boolean,
) {
  const { hit, board } = round
  const full = hit.cells.length === 64
  for (const i of hit.cells) {
    const ms = (t - delays[i]) / speed
    if (ms < -92 || ms > 260) continue
    const x = X(i),
      y = Y(i),
      h = hit.rows.indexOf(i >> 3) >= 0,
      v = hit.cols.indexOf(i % 8) >= 0
    if (reduced) {
      pic(g, 'beam', x, y, 90, 75, 0.38 * wave((ms + 90) / 290))
      continue
    }
    const hot = wave((ms + 92) / 245)
    const lit = wave((ms + 60) / 320)
    const big = h && v && !full
    if (!full) {
      if (h) pic(g, 'beam', x, y, 205, 84, lit * 0.99)
      if (v) spin(g, 'beam', x, y, 205, 84, Math.PI / 2, lit * 0.99)
      if (big) pic(g, 'shock', x, y, 282 * ease(ms / 270), 282 * ease(ms / 270), 0.8 * lit)
    }
    if (!full || ((i + (i >> 3)) & 1) === 0) pic(g, 'flare', x, y, (big ? 185 : full ? 74 : 101) * hot)
    if (ms <= 0 || (quality === 0 && i & 1)) continue
    // Loose stitches recoil away from the cut. Sample only a few fibres on large boards.
    const seed = (i * 31 + (i >> 3) * 7) % 23
    if (hit.cells.length > 25 && seed % 3 !== 0) continue
    const p = ms / 260,
      k = wave(p),
      side = seed % 2 ? 1 : -1
    const dx = (h ? 0.34 : side) * ease(p) * (54 + seed)
    const dy = (h ? side : -0.42) * ease(p) * (56 + seed) + 30 * p * p
    if (quality > 0)
      spin(
        g,
        'curl',
        x + dx,
        y + dy,
        54 * k,
        24 * k,
        side * (p * 3 + seed),
        1 - p * p,
        Config.colors[board[i]],
      )
    pic(g, 'tuft', x - dx * 0.65, y - dy * 0.65, 39 * k, 33 * k, 1 - p * p)
    pic(g, 'flare', x - dx, y - dy, 32 * k)
  }
}

// The first level tears in concentric bands, one cell every 3.8 steps.
// Keep the stitched edge over the breaking tiles, even when the device misses a frame.
export function clearWave(g: G, age: number, speed: number, quality: number) {
  if (age < -165 || age > 720) return
  const x = 375,
    y = layout.top + 328
  const charge = clamp((age + 165) / 165)
  if (age < 220) {
    const size = charge * charge * (98 + 158 * wave(age / 220)) * (1 - clamp(age / 220))
    pic(g, 'beam', x, y, 5 * size, 1.1 * size, 0.88)
    spin(g, 'flare', x, y, size * 1.45, size * 1.45, age * 0.003, 1)
  }
  if (age <= 0) return
  const t = age / (Config.anim.step * 3.8 * speed)
  const r = t * 82
  const fade = clamp((520 - r) / 210)
  if (fade > 0) {
    const w = (r * 2 + 36) * 1.16
    pic(g, 'shock', x, y, w, w, fade)
    if (quality > 0) spin(g, 'rays', x, y, w * 0.96, w * 0.96, age * 0.0007, 0.67 * fade)
    for (let i = 0; i < 12; i += quality === 0 ? 2 : 1) {
      const a = (i * tau) / 12 + age * 0.00065
      const size = (i % 3 ? 32 : 68) * fade
      pic(g, 'flare', x + r * Math.cos(a), y + r * Math.sin(a), size)
    }
  }
  const count = quality === 0 ? 10 : quality === 1 ? 16 : 24
  for (let j = 0; j < count; j++) {
    const a = (j * tau) / count + 0.14
    const p = clamp((age - (j % 3) * 26) / (550 + (j % 5) * 27))
    if (!p || p === 1) continue
    const dist = (306 + ((j * 47) % 126)) * (1 - (1 - p) ** 2)
    const px = x + Math.cos(a) * dist,
      py = y + Math.sin(a) * dist + 86 * p * p
    const size = wave(p) ** 0.65
    if (j % 3 === 0) {
      spin(g, 'popStar', px, py, 60 * size, 60 * size, a + p * 4, 1)
    } else if (j % 3 === 1) {
      spin(g, 'dash', px, py, 122 * size, 14 * size, a, 1 - p * p, '#fff9b8')
      pic(g, 'flare', px, py, 44 * size)
    } else {
      spin(g, 'curl', px, py, 67 * size, 29 * size, a + p * 5, 1, Config.colors[(j + (j >> 1)) % 6])
    }
  }
}

// Let the impact read first. Float the praise away from the seam and the next move.
export function praise(
  g: G,
  text: string,
  age: number,
  offset: number,
  chain: number,
  reduced: boolean,
  quality: number,
) {
  const perfect = text === 'Perfect!',
    small = text === 'Yum!'
  const duration = perfect ? 930 : small ? 515 : 695
  if (age <= 0 || age >= duration) return
  const p = age / duration,
    motion = !reduced
  const grow = motion ? back(age / (perfect ? 206 : 145)) : 1
  const alpha = clamp((1 - p) * 4.5) * clamp(age / 68)
  const width = perfect ? 604 : small ? 226 : text === 'Good!' ? 442 : 513
  const x = 375,
    y = layout.top + offset - (motion ? ease(p) * 54 : 0)
  const stretch = motion ? wave(age / 175) * 0.12 : 0
  const w = width * grow
  g.save()
  g.translate(x, y)
  if (motion) g.rotate(-0.055 + 0.055 * p)
  if (perfect && motion && quality > 0) spin(g, 'rays', 0, 0, w * 1.32, w * 0.78, p * 0.52, alpha * 0.52)
  if (!small) {
    pic(g, 'beam', 0, 0, w * 1.35, w * 0.46, alpha * 0.83)
    const wing = perfect ? 0.49 : text === 'Good!' ? 0.39 : 0.47
    for (const side of [-1, 1]) {
      const pos = w * wing * side
      const s = (perfect ? 86 : 57) * grow
      if (motion) {
        spin(g, 'popStar', pos, -12, s, s, 0.28 * side + 0.28 * wave(p), alpha)
        pic(g, 'flare', pos - side * 26, -56 - 19 * wave(p), 48 * grow, 48 * grow, alpha)
        pic(g, 'flare', pos + side * 14, 35 + 16 * wave(p), 32 * grow, 32 * grow, alpha)
      } else pic(g, 'popStar', pos, -12, s, s, alpha)
    }
  }
  pic(g, text, 0, 0, w * (1 - stretch * 0.45), ((w * 166) / (small ? 432 : 672)) * (1 + stretch), alpha)
  if (motion && !small) {
    const shine = wave((age - 132) / 390)
    pic(g, 'flare', w * (0.6 * clamp((age - 132) / 390) - 0.3), -w * 0.064, 61 * shine, 61 * shine, alpha)
  }
  if (chain > 1 && age > 60) {
    const k = motion ? back((age - 60) / 155) : 1
    const y = perfect ? 78 : 64
    pic(g, 'chain', 0, y, 186 * k, 74 * k, alpha)
    const digits = String(chain)
    const step = (39 * k) / digits.length
    for (let j = 0; j < digits.length; j++)
      pic(g, 'digit' + digits[j], 52 * k + (j - (digits.length - 1) / 2) * step, y, step, 54 * k, alpha)
  }
  g.restore()
}
