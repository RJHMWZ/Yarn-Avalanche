import { Board } from '../board/BoardModel'
import { Piece, shapes } from '../board/PieceGenerator'
import { Round } from '../board/CascadeSystem'
import { G, pic } from './Art'

// Visual identities follow board snapshots, including the ones retained by Undo.
const faces = new WeakMap<Board, number[]>()
export function heads(board: Board) {
  let cells = faces.get(board)
  if (cells) return cells
  cells = []
  for (let y = 0; y < 8; y += 2)
    for (let x = 0; x < 8; x += 2) {
      const start = (x * 5 + y * 3 + (x >> 1) * (y >> 1)) % 4
      for (let n = 0; n < 4; n++) {
        const k = (start + n) % 4
        const i = x + 8 * y + (k & 1) + 8 * (k >> 1)
        if (
          board[i] < 0 ||
          cells.some((j) => Math.abs((j & 7) - (i & 7)) + Math.abs((j >> 3) - (i >> 3)) < 2)
        )
          continue
        cells.push(i)
        break
      }
    }
  faces.set(board, cells)
  return cells
}
export function head(p: Piece) {
  const cells = shapes[p.shape].offsets
  return cells[(cells.length - 1) >> 1]
}
export function addHead(before: Board, after: Board, p: Piece, cell: number, echo?: number) {
  const next = [...heads(before), cell + head(p)]
  if (echo != null) next.push(echo)
  faces.set(after, next)
}
export function dropHeads(r: Round) {
  const prev = heads(r.board)
  const next: number[] = []
  for (const m of r.drop.moves) if (prev.indexOf(m.from) >= 0) next.push(m.to)
  faces.set(r.drop.next, next)
  return next
}
export function glance(t: number, seed: number) {
  const age = (t + seed * 853) % 4370
  return age < 125 ? 3 : age < 980 ? 1 : age > 2900 && age < 3790 ? 2 : 0
}
export function imp(g: G, color: number, x: number, y: number, size: number, state = 0, h = size) {
  if (size > 0) pic(g, 'imp' + (color + state * 6), x, y, size, h)
}
