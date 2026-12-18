import { Board, lines, place, legal } from './BoardModel'
import { Direction } from './GravitySystem'
import { Piece, shapes } from './PieceGenerator'

type Monster = 'bomb' | 'bolt' | 'chomp'
type Nest = { kind: Monster; cell: number }
type Mirror = 'x' | 'y' | 'cross' | 'diagonal' | 'anti'
type Theme = {
  monsters?: Monster[]
  mirror?: Mirror
  gravity?: Direction | 'spin'
}
export type Weave = {
  deal: number
  nests: Nest[]
  mirror?: Mirror
  direction: Direction
  spinning?: boolean
}

// Introduce each interaction alone, then bring it back alongside familiar ones.
const bomb: Theme = { monsters: ['bomb'] },
  bolt: Theme = { monsters: ['bolt'] },
  chomp: Theme = { monsters: ['chomp'] },
  twins: Theme = { mirror: 'x' },
  flip: Theme = { mirror: 'y' },
  cross: Theme = { mirror: 'cross' },
  diagonal: Theme = { mirror: 'diagonal' },
  anti: Theme = { mirror: 'anti' },
  up: Theme = { gravity: 'up' },
  left: Theme = { gravity: 'left' },
  right: Theme = { gravity: 'right' },
  spin: Theme = { gravity: 'spin' },
  pair: Theme = { monsters: ['bolt', 'bomb'] }
// prettier-ignore
const themes: Theme[] = [
  {}, {}, {}, {},
  twins, {}, twins, twins, diagonal,
  bomb, anti, bomb, cross, {...twins, ...bomb},
  bolt, bolt, diagonal, {...bolt, ...twins}, {...anti, ...bomb},
  up, {...up, ...cross}, {...up, ...twins, ...bomb}, {...up, ...bolt}, {...up, ...diagonal},
  chomp, {...cross, ...chomp}, {...up, ...chomp}, {...twins, ...chomp}, {...anti, ...bolt},
  left, {...right, ...twins}, {...left, ...diagonal, ...bomb}, {...right, ...chomp}, {...left, ...cross},
  pair, {...anti, monsters: ['bomb', 'chomp']}, {...up, ...pair}, {...twins, ...pair}, {...right, ...cross, ...bolt},
  flip, {...flip, ...bolt}, {...diagonal, ...chomp}, {...flip, ...left}, {...cross, ...pair},
  spin, {...spin, ...anti, ...chomp}, {...spin, ...cross}, {...spin, ...pair}, {...spin, ...flip, ...bomb},
  {...spin, ...cross, monsters: ['bolt', 'chomp']},
]
const wheel: Direction[] = ['up', 'right', 'down', 'left']

export function weaveFor(id: number, board: Board, hand: Piece[], deal = 0): Weave {
  const { monsters, mirror, gravity } = themes[id - 1] || {}
  const nests: Nest[] = []
  const spinning = gravity === 'spin'
  const direction = gravity === 'spin' ? wheel[deal % 4] : gravity || 'down'
  if (monsters) {
    // Only offer squares the current tray can reach. Never advance the hand RNG.
    const reachable = new Set<number>()
    for (const p of hand)
      if (p) {
        for (let i = 0; i < 64; i++)
          if (legal(board, p, i % 8, i >> 3))
            for (const offset of shapes[p.shape].offsets) reachable.add(i + offset)
      }
    const choices = Array.from(reachable)
    for (const kind of monsters) {
      if (!choices.length) break
      const opening =
        id === 10 ? 52 : id === 15 || id === 25 || id === 35 || id === 50 ? 43 + nests.length : -1
      const index =
        !deal && reachable.has(opening)
          ? choices.indexOf(opening)
          : (id * 17 + deal * 37 + nests.length * 13) % choices.length
      nests.push({ kind, cell: choices.splice(index, 1)[0] })
    }
  }
  return { deal, nests, direction, mirror, spinning }
}

export type Trigger = Nest & { color: number; targets: number[] }
// Resolve landing, simultaneous lines and connected monsters as a single clear.
// A tile falling into a nest on the next gravity pass can start another clear.
export function contact(board: Board, weave: Weave) {
  const hit = lines(board),
    triggers: Trigger[] = []
  if (!weave.nests.length) return { hit, triggers, weave }
  const pending = weave.nests.filter((n) => board[n.cell] >= 0)
  if (!pending.length) return { hit, triggers, weave }
  const removed = new Set(hit.cells)
  for (const nest of pending) {
    const { kind, cell } = nest
    const color = board[cell] < 0 ? triggers[0].color : board[cell]
    const targets: number[] = []
    for (let i = 0; i < 64; i++) {
      const dx = Math.abs((i & 7) - (cell & 7)),
        dy = Math.abs((i >> 3) - (cell >> 3))
      if (kind === 'bomb' ? dx > 1 || dy > 1 : kind === 'bolt' ? dx && dy : board[i] !== color) continue
      if (board[i] >= 0) {
        removed.add(i)
        targets.push(i)
      } else {
        const next = weave.nests.find((n) => n.cell === i)
        if (next && pending.indexOf(next) < 0) pending.push(next)
      }
    }
    triggers.push({ ...nest, color, targets })
  }
  hit.cells = Array.from(removed)
  hit.count += triggers.length
  return { hit, triggers, weave: { ...weave, nests: weave.nests.filter((n) => pending.indexOf(n) < 0) } }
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
  return { board: next, echoes, ...contact(next, weave) }
}
export type Plan = ReturnType<typeof planMove>
