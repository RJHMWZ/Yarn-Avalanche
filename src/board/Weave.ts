import { Board, lines, place } from './BoardModel'
import { Direction } from './GravitySystem'
import { Piece, shapes } from './PieceGenerator'
import { campaign, Mirror } from '../core/Campaign'

export type Weave = {
  deal: number
  mirror?: Mirror
  direction: Direction
  spinning?: boolean
}

const wheel: Direction[] = ['up', 'right', 'down', 'left']

export function weaveFor(id: number, deal = 0): Weave {
  const { mirror, gravity } = campaign[id - 1] || {}
  const direction = gravity === 'spin' ? wheel[deal % 4] : gravity || 'down'
  return { deal, direction, mirror, spinning: gravity === 'spin' }
}

// The preview, solver and actual placement must agree even across a seam.
export function reflections(board: Board, origin: number, offsets: number[], mirror: Mirror) {
  const echoes: number[] = []
  const add = (i: number) => {
    if (board[i] < 0 && offsets.indexOf(i - origin) < 0 && echoes.indexOf(i) < 0) echoes.push(i)
  }
  for (const offset of offsets) {
    const i = origin + offset
    if (mirror === 'x' || mirror === 'cross') add(i ^ 7)
    if (mirror === 'y' || mirror === 'cross') add(i ^ 56)
    if (mirror === 'cross') add(i ^ 63)
    if (mirror === 'diagonal' || mirror === 'anti') {
      const transposed = (i & 7) * 8 + (i >> 3)
      add(mirror === 'diagonal' ? transposed : 63 - transposed)
    }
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
