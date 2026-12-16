import { Board, lines } from './BoardModel'
import { GravitySystem } from './GravitySystem'
import { Random } from '../core/GameConfig'
import { combo } from '../feedback/ComboSystem'
export function patchCells(board: Board, center: number) {
  if (center < 0 || center >= 64) return []
  return board.reduce<number[]>((cells, c, i) => {
    if (c >= 0 && Math.abs((i & 7) - (center & 7)) <= 1 && Math.abs((i >> 3) - (center >> 3)) <= 1)
      cells.push(i)
    return cells
  }, [])
}

export function resolve(board: Board, r: Random, tool?: number | { center: number }) {
  const gravity = new GravitySystem(r),
    rounds: Round[] = []
  let hit = lines(board)
  if (typeof tool === 'object') {
    const cells = patchCells(board, tool.center)
    hit = { cells, rows: [], cols: [], count: cells.length ? 1 : 0 }
  } else if (tool !== undefined) {
    const cutRow = tool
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
    rounds.push({
      board,
      hit,
      drop,
      reward,
      center: !rounds.length && typeof tool === 'object' ? tool.center : undefined,
    })
    board = drop.next
    hit = lines(board)
  }
  return { rounds, board }
}
export type Round = {
  center?: number
  board: Board
  hit: ReturnType<typeof lines>
  drop: ReturnType<GravitySystem['settle']>
  reward: ReturnType<typeof combo>
}
