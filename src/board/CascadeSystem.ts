import { Board, lines } from './BoardModel'
import { GravitySystem } from './GravitySystem'
import { Random } from '../core/GameConfig'
import { combo } from '../feedback/ComboSystem'
export function resolve(board: Board, r: Random, cutRow?: number) {
  const gravity = new GravitySystem(r),
    rounds: Round[] = []
  let hit = lines(board)
  if (cutRow !== undefined) {
    const cells = board.map((_, i) => i).filter((i) => i >> 3 === cutRow && board[i] >= 0)
    if (!cells.length) throw Error('Empty row')
    hit = { cells, rows: [cutRow], cols: [], count: 1 }
  }
  while (hit.count) {
    const after = board.slice()
    hit.cells.forEach((i) => (after[i] = -1))
    const empty = after.every((v) => v < 0),
      drop = gravity.settle(after)
    const reward = combo(hit, rounds.length + 1, empty, drop.moves.filter((m) => m.from !== m.to).length)
    rounds.push({ board, hit, drop, reward })
    board = drop.next
    hit = lines(board)
  }
  return { rounds, board }
}
export type Round = {
  board: Board
  hit: ReturnType<typeof lines>
  drop: ReturnType<GravitySystem['settle']>
  reward: ReturnType<typeof combo>
}
