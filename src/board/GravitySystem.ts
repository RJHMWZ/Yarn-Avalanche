import { Config } from '../core/GameConfig'
import { Board } from './BoardModel'
export type Move = { from: number; to: number; color: number }
export type Direction = 'down' | 'up' | 'left' | 'right'
export class GravitySystem {
  settle(b: Board, direction: Direction = 'down') {
    // Read each lane from the landing edge, preserving order even for a sideways fall.
    const index = (lane: number, depth: number) => {
      switch (direction) {
        case 'up':
          return lane + 8 * depth
        case 'left':
          return lane * 8 + depth
        case 'right':
          return lane * 8 + 7 - depth
        default:
          return 56 + lane - 8 * depth
      }
    }
    const columns: number[][] = []
    for (let x = 0; x < 8; x++) {
      const ids: number[] = []
      for (let j = 0; j < 8; j++) {
        const i = index(x, j)
        if (b[i] >= 0) ids.push(i)
      }
      if (ids.length || !Config.advanced) columns.push(ids)
    }
    const next: Board = Array(64).fill(-1),
      moves: Move[] = []
    const left = Math.floor((8 - columns.length) / 2)
    columns.forEach((ids, k) =>
      ids.forEach((from, j) => {
        const to = index(left + k, j)
        moves.push({ from, to, color: b[from] })
        next[to] = b[from]
      }),
    )
    return { next, moves }
  }
}
