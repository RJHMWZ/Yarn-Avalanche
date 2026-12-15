import { Config } from '../core/GameConfig'
import { Piece, shapes } from './PieceGenerator'
export type Board = number[]
export const opening = (rows = Config.opening): Board =>
  rows
    .join('')
    .split('')
    .map((c) => (c === '.' ? -1 : Number(c)))
export function legal(b: Board, p: Piece, x: number, y: number) {
  const s = shapes[p.shape]
  return x >= 0 && y >= 0 && x + s.w <= 8 && y + s.h <= 8 && s.offsets.every((i) => b[i + x + y * 8] < 0)
}
export function playable(b: Board, hand: Piece[]) {
  return hand.some((p) => p && b.some((_, i) => legal(b, p, i % 8, i >> 3)))
}
export function place(b: Board, p: Piece, x: number, y: number) {
  if (!legal(b, p, x, y)) throw Error('Invalid move')
  const next = b.slice()
  shapes[p.shape].offsets.forEach((i) => (next[x + y * 8 + i] = p.color))
  return next
}
export function lines(b: Board) {
  const rows: number[] = [],
    cols: number[] = [],
    cells: number[] = []
  for (let i = 0; i < 8; i++) {
    let r = true,
      c = true
    for (let j = 0; j < 8; j++) {
      if (b[i * 8 + j] < 0) r = false
      if (b[j * 8 + i] < 0) c = false
    }
    if (r) rows.push(i)
    if (c) cols.push(i)
  }
  for (let i = 0; i < 64; i++) if (rows.indexOf(i >> 3) >= 0 || cols.indexOf(i % 8) >= 0) cells.push(i)
  return { rows, cols, cells, count: rows.length + cols.length }
}
export type Lines = ReturnType<typeof lines>
