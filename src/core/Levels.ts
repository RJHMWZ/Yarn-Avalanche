import { Random, Config } from './GameConfig'
import { opening } from '../board/BoardModel'
import { generate, Piece } from '../board/PieceGenerator'
import { seeds } from './LevelSeeds'
import { campaign } from './Campaign'

export const names =
  'Gobbles|Blink|Spikester|Slurpee|Chomp|Fizz|Tickles|Bonk|Frosty|Grumps|Flaps|Twizzle|Sunny|Tusks|Bows|Frizz|Boing|Triclops|Twist|Jinx|Mallow|Peeper|Bickers|Zigzag|King Fluff|Reef|Patch|Twinkle|Screech|Beats|Punk|Squiggle|Drool|Orbit|Sprout|Gnash|Cozy|Dazzle|Flutter|Glacier|Dizzy|Magma|Mushling|Inky|Beanie|Smooch|Spooky|Echo|Merlin|Emperor Fuzz'.split(
    '|',
  )
export const last = names.length
// Shortest observed booster-free routes from 1024 trials per fixed opening (tools/campaign.ts).
// prettier-ignore
export const routeMoves = [
  2, 2, 3, 5, 5, 6, 8, 6, 7, 8,
  5, 7, 7, 6, 7, 9, 6, 8, 8, 9,
  7, 8, 7, 10, 10, 7, 10, 11, 10, 12,
  9, 10, 10, 8, 11, 10, 13, 14, 13, 9,
  12, 13, 13, 11, 13, 13, 14, 13, 12, 19,
]
// Extra turns above the verified route.
// Tune by opening: the same allowance can have very different effects after a cascade.
// prettier-ignore
const allowances = [
  0, 0, 5, 4, 5, 4, 4, 3, 4, 4,
  5, 4, 3, 2, 4, 4, 3, 3, 2, 2,
  4, 3, 3, 3, 3, 5, 3, 3, 2, 2,
  4, 4, 2, 2, 4, 4, 2, 3, 2, 6,
  2, 4, 2, 2, 2, 2, 4, 3, 3, 2,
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
    goal: campaign[id - 1].goal,
    moves: routeMoves[id - 1] + spareMoves(id),
    weights: easy ? [46, 46, 8, 0] : [24 - 17 * t, 39 - 13 * t, 25 + 10 * t, 12 + 20 * t],
    bonusMoves: id <= 3 ? 5 : 2,
    boosts: id <= 3 ? [2, 2, 2, 2, 2] : [1, 1, 1, 1, 1],
    tier: id <= 3 ? 'Easy' : id <= 20 ? 'Hard' : id <= 35 ? 'Expert' : 'Master',
  }
}
export type Level = ReturnType<typeof rules>

function tray(ids: string[], colors: number[]): Piece[] {
  return ids.map((shape, i) => (shape ? { shape, color: colors[i] } : null))
}

// The first refill is part of the puzzle. Later refills and shuffles share the saved RNG.
export function nextHand(level: Level, rng: Random, deal: number): Piece[] {
  const { next, colors } = campaign[level.id - 1]
  if (deal === 1 && next) {
    const otherColors = Config.colors.map((_, i) => i).filter((i) => colors.indexOf(i) < 0)
    return tray(next, otherColors)
  }
  return generate(rng, level.weights)
}

export function startLevel(id: number, seed = Config.seed || seeds[id - 1]) {
  const level = rules(id)
  const { rows, hand, colors } = campaign[id - 1]
  return { level, rng: new Random(seed || id), board: opening(rows), hand: tray(hand, colors) }
}
