import { Board } from '../src/board/BoardModel'
import { reflections, Weave } from '../src/board/Weave'

// Evaluate only the visible tray and board. The actual move uses the game resolver.
export function weaveValue(weave: Weave, board: Board, counts: number[], origin: number, offsets: number[]) {
  let value = 0
  if (!weave.mirror) return value
  const added = Array(16).fill(0)
  for (const offset of offsets) {
    const i = origin + offset
    added[i % 8]++
    added[8 + (i >> 3)]++
  }
  for (const i of reflections(board, origin, offsets, weave.mirror)) {
    value += 4
    if (++added[i % 8] + counts[i % 8] === 8) value += 86
    if (++added[8 + (i >> 3)] + counts[8 + (i >> 3)] === 8) value += 94
  }
  return value
}
