import { Config } from '../core/GameConfig'
import { Board } from './BoardModel'
export type Move = { from: number; to: number; color: number }
export class GravitySystem {
  settle(b: Board) {
    const columns: number[][] = []
    for (let x = 0; x < 8; x++) {
      const ids: number[] = []
      for (let i = 56 + x; i >= 0; i -= 8) if (b[i] >= 0) ids.push(i)
      if (ids.length || !Config.advanced) columns.push(ids)
    }
    const next: Board = Array(64).fill(-1),
      moves: Move[] = []
    const left = Math.floor((8 - columns.length) / 2)
    columns.forEach((ids, k) =>
      ids.forEach((from, j) => {
        const to = 56 + left + k - 8 * j
        moves.push({ from, to, color: b[from] })
        next[to] = b[from]
      }),
    )
    return { next, moves }
  }
}
