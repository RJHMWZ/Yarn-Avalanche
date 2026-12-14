import { Random, Config } from './GameConfig'
import { opening, lines, playable } from '../board/BoardModel'
import { generate, Piece } from '../board/PieceGenerator'
import { seeds } from './LevelSeeds'
export const names =
  'Kitten|Bunny|Teddy|Penguin|Fox|Piglet|Puppy|Panda|Koala|Duckling|Elephant|Owl|Hedgehog|Lion|Whale|Raccoon|Fawn|Frog|Squirrel|Lamb|Octopus|Tiger|Dolphin|Giraffe|Unicorn|Apple|Strawberry|Pumpkin|Mushroom|Bee|Cupcake|Daisy|Avocado|Pineapple|Cherries|Turtle|Starfish|Butterfly|Seal|Crab|Monkey|Zebra|Alpaca|Chick|Parrot|Flamingo|Snail|Dinosaur|Polar Bear|Dragon'.split(
    '|',
  )
export const last = names.length
export function rules(id: number) {
  const easy = id <= 5,
    t = Math.max(0, id - 6) / 44
  return {
    id,
    name: names[id - 1],
    goal: easy ? 34 + 5 * id : 80 + 4 * (id - 6),
    moves: easy ? 19 + id : 20 + Math.floor(t * 33),
    weights: easy ? [46, 46, 8, 0] : [24 - 17 * t, 39 - 13 * t, 25 + 10 * t, 12 + 20 * t],
    density: easy ? 27 + id : 30 + Math.floor(t * 10),
    boosts: easy ? [2, 2, 2, 2] : [1, 1, 1, 1],
    tier: easy ? 'Easy' : id <= 20 ? 'Hard' : id <= 35 ? 'Expert' : 'Master',
  }
}
export type Level = ReturnType<typeof rules>
export function startLevel(id: number, seed = Config.seed || seeds[id - 1]) {
  const level = rules(id),
    rng = new Random(seed || id)
  if (id === 1) return { board: opening(), hand: Config.first.slice(), rng, level }
  // Colored groups read as connected bits of fabric. Non-empty spaces are chosen without replacement.
  for (let attempt = 0; attempt < 300; attempt++) {
    const board: number[] = Array(64).fill(-1)
    let hand: Piece[] = generate(rng, level.weights)
    const cells = board.map((_, i) => i)
    for (let i = 0; i < level.density; i++) {
      const j = cells.splice(Math.floor(rng.next() * cells.length), 1)[0]
      board[j] = (Math.floor((j % 8) / 2) + 3 * Math.floor(j / 16) + id) % 6
    }
    if (id <= 5) {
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
