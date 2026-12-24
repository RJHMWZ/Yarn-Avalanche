import { hem, clippings } from './GardenMotion'
import { Board } from '../board/BoardModel'
import { patchCells, Round } from '../board/CascadeSystem'
import { clamp, ease, wave } from '../core/GameConfig'
import { G, layout, pic, X, Y, block } from '../ui/Art'
import { toolX } from '../ui/ToolBar'
import { YarnRibbon } from '../yarn/YarnRibbon'

export const burstAt = 565

function stitches(g: G, center: number, time: number, valid = true) {
  const x = Math.max(47, X(center) - 123),
    y = Math.max(layout.top, Y(center) - 123)
  const w = Math.min(703, X(center) + 123) - x,
    h = Math.min(layout.top + 656, Y(center) + 123) - y
  hem(g, x, y, w, h, 16, valid)
  if (valid && time >= 0) {
    // The selection stays between cells. No icon may cover an adjacent tile.
    const size = 15 + Math.sin(time * 0.006) * 2
    for (const dx of [0, w]) for (const dy of [0, h]) pic(g, 'stitch', x + dx, y + dy, size, 10)
  }
}

export function previewBall(g: G, board: Board, center: number, time: number) {
  const cells = patchCells(board, center)
  g.drawRect(47, layout.top, 656, 656, 'rgba(10,16,37,0.38)')
  for (const i of cells) {
    block(g, board[i], X(i), Y(i))
  }
  stitches(g, center, time, !!cells.length)
}

export function drawBallBurst(
  g: G,
  round: Round,
  t: number,
  ribbon: YarnRibbon,
  quality: number,
  reduced: boolean,
) {
  const k = round.center,
    cx = X(k),
    cy = Y(k)
  const flight = reduced ? 1 : clamp(t / 370),
    bounce = reduced ? 0 : wave((t - 370) / 195)
  const p = clamp((t - burstAt) / 240)
  if (t < burstAt) stitches(g, k, -1)
  const x = cx + (toolX(4) - cx) * (1 - flight) - 62 * wave(flight)
  const y = cy + (layout.tools - cy) * (1 - flight) - 158 * wave(flight) - 40 * bounce
  if (t < burstAt && !reduced)
    ribbon.thread(g, toolX(4), layout.tools, x, y, 105, -48, 0, 14, t, quality, clamp((t - 180) / 375))
  // Each strand unfurls toward the matching knitted tile, then slips free.
  for (const i of round.hit.cells) {
    if (i === k) continue
    const u = clamp((t - 410) / 225)
    const dx = X(i) - cx,
      dy = Y(i) - cy
    const twist = reduced ? 0 : wave(u) * 0.58
    const tx = cx + u * dx - twist * dy,
      ty = cy + u * dy + twist * dx
    if (u > 0) ribbon.thread(g, x, y, tx, ty, dy * 0.6, dx * 0.26, round.board[i], 14, t, quality, p * p)
    pic(g, 'shine', tx, ty, 38 * wave((t - 475) / 300))
  }
  const squash = reduced ? 0 : wave((t - 334) / 94) * 0.24 + wave((t - 525) / 79) * 0.18
  const d = (81 + 63 * ease(flight) + 32 * bounce) * (1 - ease(p * 1.7))
  g.save()
  g.translate(x, y)
  g.scale(1 + squash, 1 - squash)
  if (!reduced) g.rotate((flight - 1) * 2.3 + bounce * 0.16 * Math.sin(t * 0.086))
  pic(g, 'tool4', 0, 0, d)
  g.restore()
  if (p > 0 && p < 1) {
    const ring = reduced ? 170 : 104 + ease(p) * 179
    pic(g, 'hoop', cx, cy, ring, ring, 1 - p)
    if (!reduced) clippings(g, cx, cy, p, 176, 8 + quality * 3)
  }
}
