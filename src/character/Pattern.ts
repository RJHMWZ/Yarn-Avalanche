import { layout, pic, crop } from '../ui/Art'
import { clamp, wave, ease } from '../core/GameConfig'
export function drawPattern(
  n: Laya.Sprite,
  id: number,
  progress: number,
  time: number,
  knitting: boolean,
  reduced: boolean,
) {
  const g = n.graphics,
    t = reduced ? 0 : time
  const u = clamp(progress)
  n.pos(375, layout.head + 102 + (1 - ease(time / 500)) * -100 + Math.sin(t * 0.004) * 3)
  n.rotation = 2 * Math.sin(t * 0.003) + (knitting ? 4 * Math.sin(t * 0.027) : 0)
  const key = 'toy' + id
  for (const side of [-1, 1]) {
    const x = 136 * side,
      y = -39 + (knitting ? side * Math.sin(t * 0.034) * 25 : 0)
    g.drawLine(x, y, 0, 81, '#aa5c23', 10)
    g.drawLine(x, y - 2, 0, 79, '#ffc578', 5)
    g.drawCircle(x, y, 11, '#a95e24')
    g.drawCircle(x - 2, y - 3, 8, '#ffc779')
  }
  pic(g, 'halo', 0, 16, 283, 196, 0.42, '#a95327')
  pic(g, key, 0, 0, 211, 211, 0.71)
  // A narrow shifting highlight follows the row being knitted.
  if (u > 0 && u < 1)
    for (let i = 0; i < 6; i++) {
      const x = -63 + i * 25
      pic(g, 'halo', x, 100 - u * 200, 52, 14, 0.76, '#fff6a9')
    }
  crop(g, key, -105.5, -105.5, 211, 211, 0, 1 - u, 1, 1)
  if (knitting) {
    const y = 100 - u * 200
    const x = 68 * Math.sin(t * 0.035)
    g.drawLine(x - 56, y - 26, x + 7, y, '#aa5c23', 6)
    g.drawLine(x - 56, y - 28, x + 7, y - 2, '#ffcc7e', 3)
    for (let j = 0; j < 9; j++) pic(g, 'shine', -72 + j * 18, y, 8 + 11 * wave((t * 0.002 + j * 0.13) % 1))
  }
}
