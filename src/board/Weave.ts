import { Board, lines, place } from './BoardModel'
import { Direction } from './GravitySystem'
import { Piece, shapes } from './PieceGenerator'
import { campaign, Mirror } from '../core/Campaign'

export type Weave = {
  deal: number
  mirror?: Mirror
  nextMirror?: Mirror
  direction: Direction
  spinning?: boolean
}

const wheel: Direction[] = ['up', 'right', 'down', 'left']

export function weaveFor(id: number, deal = 0): Weave {
  const { mirror, cycle, gravity } = campaign[id - 1] || {}
  const direction = gravity === 'spin' ? wheel[deal % 4] : gravity || 'down'
  const phase = cycle ? deal % (cycle.length + 1) : 0
  return {
    deal,
    direction,
    mirror: phase ? cycle[phase - 1] : mirror,
    nextMirror: cycle ? cycle[phase] ?? mirror : undefined,
    spinning: gravity === 'spin',
  }
}

// Cell i packs y in the upper three bits and x in the lower three.
// Complementing two bits instead of three reflects within each half-board.
const transpose = (i: number) => (i & 7) * 8 + (i >> 3)
const transforms: Record<Mirror, ((i: number) => number)[]> = {
  x: [i => i ^ 7],
  y: [i => i ^ 56],
  diagonal: [transpose],
  anti: [i => 63 - transpose(i)],
  point: [i => 63 - i],
  cross: [i => i ^ 7, i => i ^ 56, i => 63 - i],
  saltire: [transpose, i => 63 - transpose(i), i => 63 - i],
  pinwheel: [i => transpose(i) ^ 7, i => 63 - i, i => transpose(i) ^ 56],
  twinX: [i => i ^ 3],
  twinY: [i => i ^ 24],
}

// The preview, solver and actual placement must agree even across a seam.
export function reflections(board: Board, origin: number, offsets: number[], mirror: Mirror) {
  const echoes: number[] = []
  const add = (i: number) => {
    if (board[i] < 0 && offsets.indexOf(i - origin) < 0 && echoes.indexOf(i) < 0) echoes.push(i)
  }
  for (const offset of offsets) {
    const i = origin + offset
    for (const transform of transforms[mirror]) add(transform(i))
  }
  return echoes
}

export function planMove(board: Board, piece: Piece, x: number, y: number, weave: Weave) {
  const next = place(board, piece, x, y)
  const echoes = weave.mirror ? reflections(board, x + 8 * y, shapes[piece.shape].offsets, weave.mirror) : []
  for (const i of echoes) next[i] = piece.color
  return { board: next, echoes, hit: lines(next), weave }
}
export type Plan = ReturnType<typeof planMove>
