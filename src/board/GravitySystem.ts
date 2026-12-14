import { Config, Random } from '../core/GameConfig'
import { Board } from './BoardModel'
export type Move = { from: number; to: number; color: number }
export class GravitySystem {
  feeds = 0
  constructor(private r: Random) {}
  settle(b: Board) {
    const columns: number[][] = []
    for (let x = 0; x < 8; x++) {
      const ids: number[] = []
      for (let i = 56 + x; i >= 0; i -= 8) if (b[i] >= 0) ids.push(i)
      if (ids.length || !Config.advanced) columns.push(ids)
    }
    const next: Board = Array(64).fill(-1),
      moves: Move[] = [],
      feed: Move[] = []
    const left = Math.floor((8 - columns.length) / 2)
    columns.forEach((ids, k) =>
      ids.forEach((from, j) => {
        const to = 56 + left + k - 8 * j
        moves.push({ from, to, color: b[from] })
        next[to] = b[from]
      }),
    )
    // Only outer lanes can receive reserves. An empty board earns the clear bonus and stays empty.
    if (
      Config.advanced &&
      columns.length &&
      columns.length < 8 &&
      Config.reserve &&
      this.feeds < Math.min(8, Config.reserveWaves)
    ) {
      this.feeds++
      for (let j = 0; j < Math.min(7, Config.reserveDepth); j++)
        for (let x = 0; x < 8 && feed.length < Config.reserveCap; x++) {
          if (x >= left && x < left + columns.length) continue
          const to = 56 + x - 8 * j,
            color = Math.floor(this.r.next() * Config.colors.length)
          next[to] = color
          feed.push({ from: x - 8 * (j + 1), to, color })
        }
    }
    return { next, moves, feed }
  }
}
