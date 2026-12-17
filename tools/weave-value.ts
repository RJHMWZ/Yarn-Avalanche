import { Board } from '../src/board/BoardModel'
import { Weave } from '../src/board/Weave'

// Evaluate only the visible tray and board. The actual move uses the game resolver.
export function weaveValue(weave: Weave, board: Board, counts: number[], origin: number, offsets: number[]) {
  let value = 0
  for (const n of weave.nests) {
    if (offsets.includes(n.cell - origin)) value += n.kind === 'bomb' ? 48 : 88
  }
  if (!weave.mirror) return value
  const mask = weave.mirror === 'x' ? 7 : 56
  const added = Array(16).fill(0)
  for (const offset of offsets) {
    const i = origin + offset
    added[i % 8]++
    added[8 + (i >> 3)]++
  }
  for (const offset of offsets) {
    const i = (origin + offset) ^ mask
    if (board[i] >= 0 || offsets.includes(i - origin)) continue
    value += 4
    if (++added[i % 8] + counts[i % 8] === 8) value += 86
    if (++added[8 + (i >> 3)] + counts[8 + (i >> 3)] === 8) value += 94
    if (weave.nests.some((n) => n.cell === i)) value += 60
  }
  return value
}
