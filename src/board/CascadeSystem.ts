import { Board, lines, Lines } from './BoardModel'
import { GravitySystem } from './GravitySystem'
import { combo } from '../feedback/ComboSystem'
import { contact, Plan, Trigger, Weave } from './Weave'
export function patchCells(board: Board, center: number) {
  if (center < 0 || center >= 64) return []
  return board.reduce<number[]>((cells, c, i) => {
    if (c >= 0 && Math.abs((i & 7) - (center & 7)) <= 1 && Math.abs((i >> 3) - (center >> 3)) <= 1)
      cells.push(i)
    return cells
  }, [])
}

export function resolveMove(plan: Plan) {
  return cascade(plan.board, plan.weave, plan.hit, plan.triggers)
}

export function resolve(
  board: Board,
  tool?: number | { center: number },
  weave: Weave = { deal: 0, nests: [], direction: 'down' },
) {
  let hit: Lines
  if (typeof tool === 'object') {
    const cells = patchCells(board, tool.center)
    hit = { cells, rows: [], cols: [], count: cells.length ? 1 : 0 }
  } else if (tool !== undefined) {
    const cutRow = tool
    const cells = board.map((_, i) => i).filter((i) => i >> 3 === cutRow && board[i] >= 0)
    if (!cells.length) throw Error('Empty row')
    hit = { cells, rows: [cutRow], cols: [], count: 1 }
  } else hit = lines(board)
  return cascade(board, weave, hit, [], typeof tool === 'object' ? tool.center : undefined)
}

function cascade(board: Board, weave: Weave, hit: Lines, triggers: Trigger[], center?: number) {
  const gravity = new GravitySystem(),
    rounds: Round[] = []
  while (hit.count) {
    const after = board.slice()
    hit.cells.forEach((i) => (after[i] = -1))
    const empty = after.every((v) => v < 0),
      drop = gravity.settle(after, weave.direction)
    const reward = combo(hit, rounds.length + 1, empty, drop.moves.filter((m) => m.from !== m.to).length)
    rounds.push({
      board,
      hit,
      triggers,
      drop,
      reward,
      weave,
      center: !rounds.length ? center : undefined,
    })
    board = drop.next
    const next = contact(board, weave)
    hit = next.hit
    triggers = next.triggers
    weave = next.weave
  }
  return { rounds, board, weave }
}
export type Round = {
  weave: Weave
  triggers: Trigger[]
  center?: number
  board: Board
  hit: Lines
  drop: ReturnType<GravitySystem['settle']>
  reward: ReturnType<typeof combo>
}
