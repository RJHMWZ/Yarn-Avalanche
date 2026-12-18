import { Random, Config } from './GameConfig'
import { opening, lines, playable } from '../board/BoardModel'
import { generate, Piece } from '../board/PieceGenerator'
import { seeds } from './LevelSeeds'
export const names =
  'Gobbles|Blink|Spikester|Slurpee|Chomp|Fizz|Tickles|Bonk|Frosty|Grumps|Flaps|Twizzle|Sunny|Tusks|Bows|Frizz|Boing|Triclops|Twist|Jinx|Mallow|Peeper|Bickers|Zigzag|King Fluff|Reef|Patch|Twinkle|Screech|Beats|Punk|Squiggle|Drool|Orbit|Sprout|Gnash|Cozy|Dazzle|Flutter|Glacier|Dizzy|Magma|Mushling|Inky|Beanie|Smooch|Spooky|Echo|Merlin|Emperor Fuzz'.split(
    '|',
  )
export const last = names.length
// Shortest observed booster-free routes from 1024 trials per fixed opening (tools/campaign.ts).
export const routeMoves = [
  1, 2, 8, 8, 6, 12, 8, 8, 8, 17, 10, 19, 7, 11, 22, 25, 15, 14, 16, 24, 8, 15, 26, 17, 36, 9, 32, 16, 17,
  32, 19, 21, 37, 14, 35, 22, 37, 23, 11, 26, 23, 22, 22, 14, 47, 26, 14, 46, 25, 14,
]
// Extra turns above the verified route, grouped by chapters of ten.
// Tune by opening: the same allowance can have very different effects after a cascade.
// prettier-ignore
const allowances = [
  0, 0, 4, 2, 3, 3, 2, 2, 3, 4,
  2, 3, 2, 2, 4, 4, 2, 2, 2, 4,
  2, 2, 2, 2, 4, 2, 3, 2, 2, 4,
  3, 4, 3, 3, 2, 2, 2, 2, 4, 4,
  3, 2, 2, 2, 3, 4, 3, 2, 2, 2,
]
function spareMoves(id: number) {
  return allowances[id - 1]
}
export function starsForWin(id: number, remaining: number) {
  if (id <= 2) return 3
  const margin = spareMoves(id)
  return 1 + Number(remaining >= Math.floor(margin / 2)) + Number(remaining >= Math.max(2, margin - 1))
}
export function rules(id: number) {
  const easy = id <= 5,
    t = Math.max(0, id - 6) / 44
  return {
    id,
    name: names[id - 1],
    goal: id === 1 ? 64 : id === 2 ? 48 : easy ? 34 + 5 * id : 80 + 4 * (id - 6),
    moves: routeMoves[id - 1] + spareMoves(id),
    weights: easy ? [46, 46, 8, 0] : [24 - 17 * t, 39 - 13 * t, 25 + 10 * t, 12 + 20 * t],
    density: easy ? 27 + id : 30 + Math.floor(t * 10),
    bonusMoves: id <= 3 ? 5 : 2,
    boosts: id <= 3 ? [2, 2, 2, 2, 2] : [1, 1, 1, 1, 1],
    tier: id <= 3 ? 'Easy' : id <= 20 ? 'Hard' : id <= 35 ? 'Expert' : 'Master',
  }
}
export type Level = ReturnType<typeof rules>
export function startLevel(id: number, seed = Config.seed || seeds[id - 1]) {
  const level = rules(id),
    rng = new Random(seed || id)
  if (id === 1) {
    const board = opening([
      '00443311',
      '00443311',
      '11550044',
      '115..044',
      '335..022',
      '33550022',
      '44221155',
      '44221155',
    ])
    return { level, rng, board, hand: [null, { shape: 'box', color: 2 }, null] }
  }
  if (id === 2) {
    // The first row releases two more rows from the existing fabric.
    // Three rows remain open on the right for the second piece.
    const board = opening([
      '..22110.',
      '00..4411',
      '2255..2.',
      '.33550..',
      '3..44551',
      '5..01122',
      '4411122.',
      '11335...',
    ])
    return { level, rng, board, hand: [{ shape: 'bar2', color: 3 }, null, { shape: 'bar31', color: 2 }] }
  }
  if (id === 3) return { board: opening(), hand: Config.first.slice(), rng, level }
  // Move both original openings intact, keeping goals and subsequent trays on the campaign curve.
  const setup = id === 5 ? rules(10) : id === 10 ? rules(5) : level
  // Colored groups read as connected bits of fabric. Non-empty spaces are chosen without replacement.
  for (let attempt = 0; attempt < 300; attempt++) {
    const board: number[] = Array(64).fill(-1)
    let hand: Piece[] = generate(rng, setup.weights)
    const cells = board.map((_, i) => i)
    for (let i = 0; i < setup.density; i++) {
      const j = cells.splice(Math.floor(rng.next() * cells.length), 1)[0]
      board[j] = (Math.floor((j % 8) / 2) + 3 * Math.floor(j / 16) + setup.id) % 6
    }
    if (id === 9 || id === 11) {
      // A flat bar closes one row, its diagonal reflection closes one column.
      const row = id === 9 ? 5 : 3, col = id === 9 ? 5 : 4
      const gap = id === 9 ? 1 : 5
      for (let i = 0; i < 8; i++) {
        board[row * 8 + i] = i === 1 || i === 2 ? -1 : (id + i) % 6
        board[i * 8 + col] = i === gap || i === gap + 1 ? -1 : (col + i) % 6
      }
      hand[0] = { shape: 'bar2', color: 2 }
    } else if (id === 13) {
      for (const row of [2, 5])
        for (let i = 0; i < 8; i++)
          board[row * 8 + i] = (i % 4 === 1 || i % 4 === 2) ? -1 : (row + i) % 6
      hand[0] = { shape: 'bar2', color: 2 }
    } else if (id === 5 || id === 40) {
      // Two matching windows. One square closes both sides of the seam.
      for (let y = 3; y <= 4; y++)
        for (let x = 0; x < 8; x++) {
          const cell = id === 5 ? y * 8 + x : x * 8 + y
          board[cell] = x % 4 === 1 || x % 4 === 2 ? -1 : (x + y) % 6
        }
      hand[1] = { shape: 'box', color: 3 }
    } else if (id === 6 || (id >= 20 && id % 10 === 0)) {
      // One square joins two open rows and two columns.
      const x = 2 + ((id / 2) % 3),
        y = 2 + (id % 3)
      for (let i = 0; i < 64; i++) {
        const a = Math.abs((i % 8) - x - 0.5) < 1,
          b = Math.abs((i >> 3) - y - 0.5) < 1
        if (a || b) board[i] = a && b ? -1 : ((i % 8) + (i >> 3) + id) % 6
      }
      hand[1] = { shape: 'box', color: 3 }
    } else if (id === 8 || (id % 10 === 5 && id > 5)) {
      // Mirrored fabric with a paired opening in the lower half.
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) board[y * 8 + 7 - x] = board[y * 8 + x]
      for (let x = 0; x < 8; x++) {
        const edge = Math.min(x, 7 - x)
        const gap = id === 8 ? edge === 1 || edge === 2 : edge === 3
        board[40 + x] = gap ? -1 : (id + edge) % 6
      }
      hand[0] = { shape: 'bar2', color: 2 }
    } else if (id === 10 || (id > 10 && id % 10 === 2)) {
      // Three terraced pairs, alternating the direction in later chapters.
      const reverse = id === 22 || id === 42
      for (let row = 0; row < 3; row++) {
        for (let x = 0; x < 8; x++)
          board[(row + 5) * 8 + (reverse ? 7 - x : x)] = x < 2 * (row + 1) ? (setup.id + row) % 6 : -1
      }
      hand[0] = { shape: 'bar2', color: 2 }
    } else if (id === 7) {
      for (const col of [2, 5])
        for (let y = 0; y < 8; y++) board[y * 8 + col] = y >= 3 && y < 6 ? -1 : (id + (y >> 1)) % 6
      hand[2] = { shape: 'bar31', color: 4 }
    } else if (id <= 5) {
      const row = (id + 2) % 8,
        col = (id * 3) % 7
      for (let x = 0; x < 8; x++) board[row * 8 + x] = x === col || x === col + 1 ? -1 : (id + (x >> 1)) % 6
      hand = [
        { shape: 'bar2', color: 2 },
        { shape: 'one', color: 0 },
        { shape: 'bar21', color: 3 },
      ]
    }
    if (!lines(board).count && playable(board, hand)) return { level, board, rng, hand }
  }
  throw Error('No valid opening ' + id)
}
