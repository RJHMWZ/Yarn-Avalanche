import type { Round } from '../board/CascadeSystem'
import { clamp, wave, Config, ease } from '../core/GameConfig'
import { block, crop, G, layout, pic, X, Y } from '../ui/Art'
import { heads, imp } from '../ui/ImpFaces'
import { toolX } from '../ui/ToolBar'
import type { FeedbackSystem } from './FeedbackSystem'

// The blade, fabric split and yarn release all follow the same playhead.
const lead = 255,
  step = 90
export const sweepEnd = lead + 8 * step
export const cutAt = (cell: number) => lead + ((cell % 8) + 0.5) * step

function scissors(g: G, x: number, y: number, angle: number, opening: number, size: number) {
  if (size <= 0) return
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(size, size)
  pic(g, 'shadow', 0, 7, 169, 105, 0.8)
  // Both halves turn about the same brass screw. The bowed handles stay apart when shut.
  for (const side of [1, -1]) {
    g.save()
    g.scale(1, side)
    g.rotate(opening)
    g.drawPoly(
      0,
      0,
      [-39, -19, -7, -10, 17, -7, 78, 0, 57, 9, 7, 11, -18, 6, -42, -7],
      '#6892a6',
      '#55342c',
      3,
    )
    g.drawPoly(0, 0, [0, -8, 17, -6, 76, 0, 57, 5, 3, 6], '#c2e6ed')
    g.drawPoly(0, 0, [12, 1, 75, 0, 57, 6, 12, 8], '#fffdf1')
    g.drawLine(-32, -12, -7, -1, '#ffbd47', 9)
    g.drawLine(-30, -15, -8, -4, '#ffe99a', 3)
    // The two handles are the eyes of the red scissor monster.
    g.drawCircle(-48, -22, 27, '#fd353e', '#2f063b', 4)
    g.drawCircle(-48, -22, 24, null, '#ff9984', 3)
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5
      g.drawLine(
        -48 + 23 * Math.cos(a),
        -22 + 23 * Math.sin(a),
        -48 + 23 * Math.cos(a + 0.27),
        -22 + 23 * Math.sin(a + 0.27),
        '#ffe3ae',
        2,
      )
    }
    pic(g, 'eye', -48, -22, 41)
    pic(g, 'frenzy', -42, -22 + opening * 12, 21)
    g.restore()
  }
  g.drawCircle(0, 0, 12, '#a85b26', '#522e22', 2)
  g.drawCircle(0, -1, 9, '#ffcb5b', '#fff3ab', 2)
  g.drawLine(-4, 2, 4, -4, '#ab6628', 3)
  g.restore()
}

function split(g: G, x: number, y: number, c: number, age: number) {
  const p = clamp(age / 245)
  if (p >= 1) return
  const bounce = wave(p),
    loose = p * p * (3 - 2 * p)
  const w = 82 * (1 - p * p),
    h = 82 * (1 - loose)
  for (const sign of [-1, 1]) {
    g.save()
    g.translate(x + sign * 9 * bounce, y + sign * (23 * bounce + h * 0.25))
    g.rotate(sign * bounce * 0.24)
    const v = sign < 0 ? 0 : 0.5
    crop(g, 'b' + c, -w / 2, -h * (v + 0.25), w, h, 0, v, 1, v + 0.5)
    // Ends spring away from the cut, then pull into the departing strand.
    for (let j = 0; j < 5; j++) {
      const u = (j - 2) * w * 0.18
      const len = bounce * (9 + 6 * Math.sin(j * 2 + c))
      const q = -sign * h * 0.23
      g.drawCurves(u, q, [0, 0, 4 * bounce, -sign * len * 0.7, -5 * bounce, -sign * len], Config.colors[c], 3)
    }
    g.restore()
    if (p > 0.12) {
      const reach = sign * bounce
      g.drawCurves(x, y, [0, 0, 18 * reach, 6 * reach, 9 * reach, 23 * reach], Config.colors[c], 4)
      pic(g, 'shine', x - 14 * reach, y + 27 * reach, 16 * bounce)
    }
  }
}

export function cutFabric(g: G, r: Round, t: number, prev: number, fx: FeedbackSystem) {
  const row = r.hit.rows[0],
    y = Y(row * 8)
  const focus = clamp(t / 155) * clamp((sweepEnd + 200 - t) / 200)
  for (let i = 0; i < 64; i++) {
    const c = r.board[i]
    if (c >= 0 && i >> 3 !== row) {
      block(g, c, X(i), Y(i), 82, 82, 1 - 0.42 * focus)
      if (heads(r.board).indexOf(i) >= 0) imp(g, c, X(i), Y(i), 72)
    }
  }
  g.save()
  g.alpha(focus)
  g.drawRect(47, y - 41, 656, 82, 'rgba(255,195,72,0.18)')
  for (const s of [-1, 1]) {
    g.drawLine(47, y + s * 42, 703, y + s * 42, '#7e4829', 5)
    for (let j = 0; j < 32; j++)
      g.drawLine(52 + j * 20.5, y + s * 42, 64 + j * 20.5, y + s * 42, '#ffe7a1', 3)
  }
  g.restore()
  for (const i of r.hit.cells) {
    const c = r.board[i],
      x = X(i),
      at = cutAt(i),
      age = t - at
    if (age < 0) {
      const puff = wave((age + 148) / 148)
      block(g, c, x, y, 82 + 6 * puff, 82 - 9 * puff)
      if (heads(r.board).indexOf(i) >= 0) imp(g, c, x, y, 72, 4)
    } else {
      if (prev < at) {
        fx.burst(x, y, c, 9, 0)
        fx.burst(x, y, c, 4, 2)
      }
      split(g, x, y, c, age)
    }
  }
  for (let pair = 0; pair < 4; pair++) {
    const at = lead + (pair * 2 + 0.76) * step
    if (prev < at && t >= at && (r.board[row * 8 + pair * 2] >= 0 || r.board[row * 8 + pair * 2 + 1] >= 0))
      fx.audio.play('Snip')
  }
}

export function drawScissors(g: G, row: number, t: number, reduced: boolean) {
  const y = Y(row * 8),
    flight = clamp(t / lead),
    arrive = ease(flight)
  const pass = clamp((t - lead) / (8 * step)),
    exit = clamp((t - sweepEnd) / 165)
  const blade = 47 + 656 * pass
  const x = toolX(1) * (1 - arrive) + Math.max(78, blade - 27) * arrive - 34 * wave(flight) + 44 * exit
  const cy = layout.tools + (y - layout.tools) * arrive - 19 * wave(flight) - 30 * exit
  const beat = 0.5 + 0.5 * Math.cos(pass * Math.PI * 8)
  if (exit === 0) {
    for (let j = 0; j < 32; j++) {
      const sx = 51 + j * 20.5
      if (sx < blade) continue
      g.drawLine(sx, y, sx + 12, y, '#663321', 6)
      g.drawLine(sx, y - 1, sx + 12, y - 1, '#fff5c1', 3)
    }
  }
  pic(g, 'halo', blade, y, 190, 124, arrive * (1 - exit) * 0.8, '#ffd75b')
  scissors(
    g,
    x,
    cy,
    -1.1 * (1 - flight) - 0.48 * exit,
    0.02 + 0.38 * beat,
    (0.62 + 0.38 * arrive + 0.14 * wave(flight)) * (1 - exit * exit),
  )
  const flash = (1 - beat) ** 3 * (1 - exit)
  pic(g, 'shine', x + 47, cy, 69 * flash)
  if (!reduced && pass > 0 && pass < 1) {
    // A pair of little sparks shoots out each time the blades clap shut.
    const kick = clamp((((pass * 4) % 1) - 0.35) / 0.65)
    for (const side of [-1, 1]) {
      const sx = x + 48 - kick * 84,
        sy = cy + side * (12 + kick * 60)
      pic(g, 'halo', sx, sy, 84, 84, wave(kick), '#ff8d45')
      pic(g, 'star', sx, sy, 32 * wave(kick))
    }
  }
}
