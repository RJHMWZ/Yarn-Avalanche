import { Random, Config } from './GameConfig'
import { opening } from '../board/BoardModel'
import { generate, Piece } from '../board/PieceGenerator'
import { seeds } from './LevelSeeds'
import { campaign } from './Campaign'

export const names =
  'Tabby|Daisy|Balloon|Bunny|Strawberry|Duckling|Ice Cream|Honeybee|Peach|Puppy|Whale|Butterfly|Sunflower|Watering Can|Clownfish|Mushroom|Frog|Cupcake|Lamb|Apple|Teddy|Snail|Cherries|Teapot|Rainbow|Fox|Tulip|Panda|Pumpkin|Bluebird|Flamingo|Turtle|Bow|Sun|Grapes|Squirrel|Sailboat|Ladybug|Teacup|Penguin|Cottage|Calico|Pineapple|Mitten|Piglet|Swan|Umbrella|Owl|Carrot|Rainbow Star'.split(
    '|',
  )
export const last = names.length
export const lessons = 3
// Shortest observed booster-free routes from 1024 trials per fixed opening (tools/campaign.ts).
// prettier-ignore
export const routeMoves = [
  2, 3, 3, 5, 6, 7, 7, 7, 8, 8,
  8, 9, 9, 9, 9, 9, 9, 10, 10, 10,
  11, 11, 11, 12, 12, 12, 12, 13, 13, 13,
  13, 13, 13, 13, 13, 14, 14, 14, 14, 15,
  16, 16, 16, 16, 16, 16, 16, 17, 17, 19,
]
// Extra turns above the verified route.
// Tune by opening: the same allowance can have very different effects after a cascade.
// prettier-ignore
const allowances = [
  0, 0, 0, 2, 2, 2, 2, 2, 3, 4,
  4, 4, 2, 2, 3, 2, 2, 3, 3, 2,
  3, 2, 2, 2, 2, 3, 2, 2, 2, 2,
  3, 3, 2, 3, 3, 3, 2, 2, 2, 3,
  2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
]
function spareMoves(id: number) {
  return allowances[id - 1]
}
export function starsForWin(id: number, remaining: number) {
  if (id <= lessons) return 3
  const margin = spareMoves(id)
  return 1 + Number(remaining >= Math.floor(margin / 2)) + Number(remaining >= Math.max(2, margin - 1))
}
export function rules(id: number) {
  const t = Math.max(0, id - 6) / (last - 6)
  return {
    id,
    name: names[id - 1],
    goal: campaign[id - 1].goal,
    moves: routeMoves[id - 1] + spareMoves(id),
    weights: id <= 5 ? [46, 46, 8, 0] : [24 - 17 * t, 39 - 13 * t, 25 + 10 * t, 12 + 20 * t],
    bonusMoves: 2,
    boosts: [1, 1, 1, 1, 1],
    tier: id <= lessons ? 'Easy' : id <= 20 ? 'Hard' : id <= 35 ? 'Expert' : 'Master',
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
