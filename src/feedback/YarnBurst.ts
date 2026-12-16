import { heads, imp } from '../ui/ImpFaces'
import { Board } from '../board/BoardModel'
import { patchCells, Round } from '../board/CascadeSystem'
import { clamp, ease, wave } from '../core/GameConfig'
import { G, layout, pic, X, Y, block, woundBall } from '../ui/Art'
import { toolX } from '../ui/ToolBar'
import { YarnRibbon } from '../yarn/YarnRibbon'

export const burstAt = 565

function stitches(g: G, center: number, time: number, valid = true) {
  const x = Math.max(47, X(center) - 123),
    y = Math.max(layout.top, Y(center) - 123)
  const w = Math.min(703, X(center) + 123) - x,
    h = Math.min(layout.top + 656, Y(center) + 123) - y
  const color = valid ? '#ffda63' : '#ff7961'
  g.drawRect(x, y, w, h, valid ? 'rgba(255,214,85,0.14)' : 'rgba(230,62,42,0.24)', color, 5)
  for (const side of [0, 1]) {
    const sy = y + 7 + (h - 14) * side,
      sx = x + 7 + (w - 14) * side
    for (let i = 0; i < w / 20.5; i++) g.drawLine(x + 5 + i * 20.5, sy, x + 16 + i * 20.5, sy, '#fffbe3', 3)
    for (let i = 0; i < h / 20.5; i++) g.drawLine(sx, y + 5 + i * 20.5, sx, y + 16 + i * 20.5, '#fffbe3', 3)
    for (const dx of [0, w])
      pic(g, 'shine', x + dx, y + side * h, 31 + 10 * Math.sin(time * 0.009 + dx + side))
  }
}

export function previewBall(g: G, board: Board, center: number, time: number) {
  const cells = patchCells(board, center)
  g.drawRect(47, layout.top, 656, 656, 'rgba(10,16,37,0.38)')
  for (const i of cells) {
    block(g, board[i], X(i), Y(i))
    if (heads(board).indexOf(i) >= 0) imp(g, board[i], X(i), Y(i), 72, 4)
  }
  stitches(g, center, time, !!cells.length)
  if (cells.length) {
    const x = X(center),
      y = Y(center) - 9 + 6 * Math.sin(time * 0.009)
    pic(g, 'halo', x, y, 140, 140, 1, '#ffeb87')
    g.drawCircle(x, y, 33, '#fff4c7')
    woundBall(g, x, y, 67)
    pic(g, 'shine', x + 23, y - 21, 39)
  }
}

export function drawBallBurst(g: G, round: Round, t: number, ribbon: YarnRibbon, quality: number) {
  const k = round.center,
    cx = X(k),
    cy = Y(k)
  const flight = clamp(t / 370),
    bounce = wave((t - 370) / 195)
  const p = clamp((t - burstAt) / 240)
  if (t < burstAt) stitches(g, k, t)
  const x = cx + (toolX(4) - cx) * (1 - flight) - 62 * wave(flight)
  const y = cy + (layout.tools - cy) * (1 - flight) - 158 * wave(flight) - 40 * bounce
  if (t < burstAt)
    ribbon.thread(g, toolX(4), layout.tools, x, y, 105, -48, 0, 14, t, quality, clamp((t - 180) / 375))
  // Each strand unfurls toward the matching knitted tile, then slips free.
  for (const i of round.hit.cells) {
    if (i === k) continue
    const u = clamp((t - 410) / 225)
    const dx = X(i) - cx,
      dy = Y(i) - cy
    const twist = wave(u) * 0.58
    const tx = cx + u * dx - twist * dy,
      ty = cy + u * dy + twist * dx
    if (u > 0) ribbon.thread(g, x, y, tx, ty, dy * 0.6, dx * 0.26, round.board[i], 14, t, quality, p * p)
    pic(g, 'shine', tx, ty, 38 * wave((t - 475) / 300))
  }
  const squash = wave((t - 334) / 94) * 0.24 + wave((t - 525) / 79) * 0.18
  const d = (62 + 56 * ease(flight) + 18 * bounce) * (1 - ease(p * 1.7))
  pic(g, 'halo', x, y, 2 * d, 2 * d, 0.8, '#ffdb67')
  g.save()
  g.translate(x, y)
  g.scale(1 + squash, 1 - squash)
  g.rotate(-flight * 7 - bounce * 0.6)
  woundBall(g, 0, 0, d)
  g.restore()
  if (p > 0) {
    pic(g, 'halo', cx, cy, 360, 360, 1 - p, '#ffef99')
    pic(g, 'shine', cx, cy, 190 * (1 - p))
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + p * 0.45,
        r = (i % 2 ? 132 : 165) * ease(p)
      pic(g, 'shine', cx + r * Math.cos(a), cy + r * Math.sin(a), 45 * wave(p))
    }
  }
}
