import { G, X, Y, layout, pic } from '../ui/Art'
import { Config, clamp, ease, wave } from '../core/GameConfig'
import type { Round } from '../board/CascadeSystem'
import { needle, petals, turn } from './GardenMotion'

// A needle follows each straight seam. Crosses unpick outwards from a shared knot.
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
    if (ms < -50 || ms > 300) continue
    const x = X(i),
      y = Y(i)
    const row = hit.rows.indexOf(i >> 3) >= 0,
      col = hit.cols.indexOf(i % 8) >= 0
    const hot = wave((ms + 50) / 215)
    if (reduced) {
      pic(g, 'halo', x, y, 98, 98, 0.32 * hot, '#ffefb0')
      continue
    }
    if (!full && hot > 0.01) {
      const drawRow = row && !col
      const crossing = row && col
      const u = clamp(ms / Config.anim.tear)
      const offset = 82 * (u - 0.5)
      // During a cross clear the two seams share a single fastening point.
      if (crossing) {
        pic(g, 'hoop', x, y, 110 * hot, 110 * hot, hot * 0.9)
        pic(g, 'daisy', x, y, 62 * hot)
      } else {
        const sx = drawRow ? x + offset : x,
          sy = drawRow ? y : y - offset
        pic(g, 'halo', sx, sy, drawRow ? 58 : 113, drawRow ? 113 : 58, 0.47 * hot, '#ffedbe')
        pic(g, 'flare', sx, sy, 26 * hot)
      }
    }
    if (ms <= 0 || (quality === 0 && i & 1)) continue
    const seed = (i * 31 + (i >> 3) * 7) % 23
    if (hit.cells.length > 20 && seed % 3 !== 0) continue
    const p = ms / 300,
      k = wave(p),
      side = seed % 2 ? 1 : -1
    const dx = (row ? 0.33 : side) * ease(p) * (40 + seed)
    const dy = (row ? side : -0.35) * ease(p) * (38 + seed) + 24 * p * p
    if (quality > 0)
      turn(
        g,
        'curl',
        x + dx,
        y + dy,
        50 * k,
        21 * k,
        side * (p * 2 + seed),
        1 - p * p,
        Config.colors[board[i]],
      )
    turn(
      g,
      i % 3 ? 'petal' : 'peachPetal',
      x - dx * 0.77,
      y - dy * 0.76,
      25 * k,
      29 * k,
      side * p * 2 + seed,
      1 - p * p,
    )
  }
  if (full || reduced) return
  const span = 7 * Config.anim.step
  const sweep = (start: number, horizontal: boolean) => {
    const p = ((t - delays[start]) / speed - Config.anim.tear * 0.32) / span
    if (p < 0 || p > 1) return
    const x = X(start) + (horizontal ? 574 * p : 0)
    const y = Y(start) - (horizontal ? 0 : 574 * p)
    const size = 122 * Math.sqrt(wave(p))
    needle(g, x, y, size, horizontal ? -0.1 : -Math.PI / 2 + 0.1)
  }
  if (!hit.cols.length) for (const row of hit.rows) sweep(row * 8, true)
  if (!hit.rows.length) for (const col of hit.cols) sweep(56 + col, false)
}

// The radial unravelling of a full board is followed by a growing embroidery hoop.
export function clearWave(g: G, age: number, speed: number, quality: number) {
  if (age < 0 || age > 720) return
  const x = 375,
    y = layout.top + 328
  const radius = (82 * age) / (Config.anim.step * 3.8 * speed)
  const fade = clamp((440 - radius) / 165)
  if (fade > 0) {
    const d = radius * 2.1 + 28
    pic(g, 'hoop', x, y, d, d, fade * 0.88)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + age * 0.00055
      const s = (j % 2 === 0 ? 57 : 37) * Math.min(1, radius / 145) * fade
      turn(
        g,
        j % 2 === 0 ? 'daisy' : 'leaves',
        x + radius * Math.cos(a),
        y + radius * Math.sin(a),
        s,
        s,
        a + 1.55,
      )
    }
  }
  petals(g, x, y, age / 720, 354, 8 + quality * 5)
}

// The banner is above or below the completed seam. It retracts as soon as a new drag starts.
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
    small = text === 'Nice!'
  const duration = perfect ? 965 : small ? 530 : 750
  if (age <= 0 || age >= duration) return
  const p = age / duration,
    enter = clamp(age / 158)
  const k = reduced ? 1 : 0.82 + 0.18 * ease(enter) + 0.045 * wave(enter)
  const alpha = clamp((1 - p) * 4.7) * clamp(age / 85)
  const w = (perfect ? 478 : small ? 248 : text === 'Good!' ? 305 : 389) * k
  const x = 375,
    y = layout.top + offset - (reduced ? 0 : 28 * ease(p))
  if (!reduced && (perfect || text === 'Excellent!')) {
    petals(g, x, y, p, perfect ? 252 : 208, 6 + quality * 3)
    const a = wave(p)
    const bx = x + w * (0.38 - 0.12 * p),
      by = y - w * 0.11 - 27 * a
    turn(g, 'butterfly', bx, by, 68 * a, 68 * a, -0.36 + Math.sin(p * 9) * 0.2, alpha)
  }
  pic(g, text, x, y, w, (w * 124) / 512, alpha)
  if (chain > 1 && age > 55) {
    const digits = String(chain),
      s = reduced ? 1 : 0.85 + 0.15 * ease((age - 55) / 150)
    const cy = y + w * 0.106 + 22
    pic(g, 'chain', x, cy, 172 * s, 56 * s, alpha)
    const step = Math.min(30, 45 / digits.length) * s
    for (let i = 0; i < digits.length; i++)
      pic(g, 'count' + digits[i], x + 46 * s + (i - (digits.length - 1) / 2) * step, cy, step, 37 * s, alpha)
  }
}
