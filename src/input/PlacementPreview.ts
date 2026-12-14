import { Lines } from '../board/BoardModel'
import { G, pic, layout, X, Y } from '../ui/Art'
import { Config, clamp } from '../core/GameConfig'
import { DragController } from './DragController'
import { shapes } from '../board/PieceGenerator'
export function preview(g: G, d: DragController, time: number) {
  const p = d.piece
  for (const i of shapes[p.shape].offsets) {
    const x = d.x + (i % 8),
      y = d.y + (i >> 3)
    if (x < 0 || y < 0 || x >= 8 || y >= 8) continue
    const j = x + y * 8
    if (d.valid) {
      pic(g, 'halo', X(j), Y(j), 115, 115, 0.75, Config.colors[p.color])
      pic(g, 'b' + p.color, X(j), Y(j), 82, 82, 0.58 + 0.1 * Math.cos(time * 0.012))
    } else pic(g, 'halo', X(j), Y(j), 112, 112, 0.85, '#ff5d4c')
  }
}
export function tension(g: G, hit: Lines, time: number, strength = 1) {
  const sag = 16 * (1 - clamp(time / 170))
  function line(id: number, h: boolean) {
    const base = h ? Y(id * 8) : X(id),
      start = h ? 47 : layout.top
    for (let j = 0; j < 16; j++) {
      const x = start + j * 41,
        y = base + sag * Math.sin((j * Math.PI) / 16),
        ny = base + sag * Math.sin(((j + 1) * Math.PI) / 16)
      pic(g, 'halo', h ? x + 20 : y, h ? y : x + 20, h ? 103 : 36, h ? 36 : 103, 0.64, '#ffeb63')
      g.drawLine(h ? x : y, h ? y : x, h ? x + 41 : ny, h ? ny : x + 41, '#ffae28', 6 * strength)
      g.drawLine(h ? x : y, h ? y : x, h ? x + 41 : ny, h ? ny : x + 41, '#fffacc', 2 * strength)
    }
    for (let j = 0; j < 8; j++) {
      const d = (time * 0.66 + j * 82) % 656,
        y = base + sag * Math.sin((d * Math.PI) / 656)
      pic(g, 'halo', h ? start + d : y, h ? y : start + d, h ? 49 : 16, h ? 16 : 49, 0.96, '#fff4ac')
      for (let k = -1; k <= 1; k += 2) {
        const b = base + k * 40
        for (let m = 0; m < 3; m++) {
          const a = start + j * 82 + 5 + m * 27
          g.drawLine(h ? a : b, h ? b : a, h ? a + 15 : b, h ? b : a + 15, '#ffbf37', 5 * strength)
          g.drawLine(h ? a : b, h ? b : a, h ? a + 15 : b, h ? b : a + 15, '#fff9ab', 3 * strength)
        }
        const z = (time * 0.29 + j * 82) % 656
        pic(g, 'halo', h ? start + z : b, h ? b : start + z, 48, 48, 0.65, '#ffda44')
      }
    }
  }
  for (const row of hit.rows) line(row, true)
  for (const col of hit.cols) line(col, false)
  for (const row of hit.rows)
    for (const col of hit.cols) {
      const x = X(col),
        y = Y(row * 8)
      pic(g, 'halo', x, y, 165, 165, 1, '#ffdf44')
      pic(g, 'shine', x, y, 86)
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2,
          d = (time * 0.45) % 210
        pic(g, 'shine', x + d * Math.cos(a), y + d * Math.sin(a), 20)
      }
    }
}
