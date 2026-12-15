import { Config } from '../core/GameConfig'
import { Lines } from '../board/BoardModel'
// Streaks span placements and cascades, independently of the per-move score multiplier.
export function cheer(lines: number, streak: number, empty: boolean) {
  if (empty) return 'Perfect'
  const tier = Math.max(lines, streak > 1 ? streak + 1 : 1)
  if (tier >= 5) return 'Excellent'
  if (tier === 4) return 'Amazing'
  if (tier === 3) return 'Great'
  return lines === 2 ? 'Good' : ''
}
export function combo(hit: Lines, chain: number, empty: boolean, falls: number) {
  const s = Config.score,
    n = hit.count
  const points =
    Math.round(hit.cells.length * s.cell * s.lines[Math.min(4, n - 1)] * s.chains[Math.min(4, chain - 1)]) +
    (empty ? s.empty : 0)
  const level = empty
    ? 5
    : Math.min(
        5,
        Math.max(n, chain, falls >= 20 && points >= 220 && chain > 1 ? 3 : 1, points >= 950 ? 4 : 1),
      )
  return { points, level, chain, empty }
}
