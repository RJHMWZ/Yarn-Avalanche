import { Lines } from '../board/BoardModel'
import { G, pic, layout, X, Y } from '../ui/Art'
import { DragController } from './DragController'
import { shapes } from '../board/PieceGenerator'
import { hem, needle } from '../feedback/GardenMotion'

export function preview(g: G, d: DragController, time: number) {
  const p = d.piece
  for (const i of shapes[p.shape].offsets) {
    const x = d.x + (i % 8),
      y = d.y + (i >> 3)
    if (x < 0 || y < 0 || x >= 8 || y >= 8) continue
    const j = x + y * 8
    if (d.valid) pic(g, 'b' + p.color, X(j), Y(j), 80, 80, 0.61 + 0.06 * Math.cos(time * 0.009))
    g.drawRoundRect(
      X(j) - 37,
      Y(j) - 37,
      74,
      74,
      12,
      12,
      12,
      12,
      d.valid ? null : 'rgba(248,71,85,0.32)',
      d.valid ? '#ffe295' : '#fa535b',
      4,
    )
  }
}

// Anchor the running stitch to the edge of a completed line, leaving the fabric readable.
export function tension(g: G, hit: Lines, time: number, reduced = false) {
  if (hit.cells.length === 64) {
    hem(g, 45, layout.top - 2, 660, 660, 21)
    return
  }
  function line(id: number, horizontal: boolean) {
    g.save()
    g.translate(horizontal ? 375 : X(id), horizontal ? Y(id * 8) : layout.top + 328)
    if (!horizontal) g.rotate(Math.PI / 2)
    g.drawRoundRect(-328, -40, 656, 80, 13, 13, 13, 13, 'rgba(255,214,106,0.095)', '#bd6a17', 4)
    for (const sign of [-1, 1]) pic(g, 'sewnLine', 0, 40 * sign, 651, 20)
    if (!reduced) {
      const part = (Math.max(0, time) % 1450) / 1450
      needle(g, -275 + 550 * part, -40, 102, 0, Math.min(1, part * 9, (1 - part) * 9))
    }
    g.restore()
  }
  for (const r of hit.rows) line(r, true)
  for (const c of hit.cols) line(c, false)
}

// Only the outer frame changes for a possible board clear.
export function clearPreview(g: G, age: number, reduced: boolean) {
  const t = reduced ? 0 : age
  hem(g, 41, layout.top - 6, 668, 668, 24)
  const offset = reduced ? 0 : Math.sin(t / 220) * 3
  for (let side = 0; side < 4; side++) {
    g.save()
    g.translate(375, layout.top + 328)
    g.rotate((side * Math.PI) / 2)
    pic(g, 'sewnLine', 0, -334, 628, 20)
    pic(g, 'leaves', -306, -339, 41)
    pic(g, 'daisy', -332, -332, 47 + offset)
    g.restore()
  }
}
