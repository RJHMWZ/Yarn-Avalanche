import { startLevel, last, rules } from '../src/core/Levels'
import { legal, place, lines, playable } from '../src/board/BoardModel'
import { generate, shapes } from '../src/board/PieceGenerator'
import { resolve } from '../src/board/CascadeSystem'
import { Random } from '../src/core/GameConfig'
import { seeds } from '../src/core/LevelSeeds'
import assert from 'node:assert/strict'
import fs from 'node:fs'
function attempt(id: number, seed: number, trial: number) {
  let { level, board, hand, rng } = startLevel(id, seed)
  const pick = new Random(trial * 135798 + 99)
  let yarn = 0
  const path: number[][] = []
  for (let move = 1; move <= level.moves; move++) {
    let best = -Infinity,
      key = -1,
      slot = -1
    const counts = Array(16).fill(0)
    board.forEach((v, i) => {
      if (v >= 0) {
        counts[i % 8]++
        counts[8 + (i >> 3)]++
      }
    })
    for (let j = 0; j < 3; j++) {
      const p = hand[j]
      if (!p) continue
      const s = shapes[p.shape],
        cols = Array(s.w).fill(0),
        rows = Array(s.h).fill(0)
      for (const i of s.offsets) {
        cols[i % 8]++
        rows[i >> 3]++
      }
      for (let k = 0; k < 64; k++) {
        const x = k % 8,
          y = k >> 3
        if (!legal(board, p, x, y)) continue
        let value = pick.next() * (trial % 4) * 6 + s.offsets.length * (trial % 2 ? 1 : 2) + y * 0.45
        for (let a = 0; a < s.w; a++) {
          const n = counts[x + a] + cols[a]
          value += n === 8 ? 86 : n * n * 0.05
        }
        for (let a = 0; a < s.h; a++) {
          const n = counts[8 + y + a] + rows[a]
          value += n === 8 ? 94 : n * n * 0.12
        }
        if (value > best) {
          best = value
          key = k
          slot = j
        }
      }
    }
    if (key < 0) return null
    path.push([slot, key])
    const res = resolve(place(board, hand[slot], key % 8, key >> 3), rng)
    board = res.board
    hand[slot] = null
    for (const a of res.rounds) yarn += a.hit.cells.length
    if (yarn >= level.goal) return path
    if (!hand.some(Boolean)) hand = generate(rng, level.weights)
  }
  return null
}
const search = process.argv.includes('--search'),
  chosen = [],
  routes = [],
  layouts = new Set<string>()
let successes = 0
for (let id = 1; id <= last; id++) {
  let seed = seeds[id - 1],
    route = null,
    count = 0
  for (let step = 0; step < (search ? 1000 : 1); step++) {
    if (search) seed = id * 10007 + step * 191
    count = 0
    for (let trial = 0; trial < 12; trial++) {
      const path = attempt(id, seed, trial)
      if (path) {
        count++
        if (!route || route.length > path.length) route = path
      }
    }
    if (!search || (id <= 5 ? count >= 9 : count > 0 && count <= Math.max(2, 7 - Math.floor((id - 6) / 8))))
      break
    route = null
  }
  assert(route, 'unsolved ' + id)
  const { board, hand } = startLevel(id, seed)
  assert.equal(lines(board).count, 0)
  assert(playable(board, hand))
  if (id > 1) assert(rules(id).goal > rules(id - 1).goal)
  if (!search) assert.equal(count > 0, true)
  layouts.add(board.map((v) => (v < 0 ? '.' : 'x')).join(''))
  chosen.push(seed)
  routes.push(route)
  successes += count
  console.log(id, seed, route.length + '/' + rules(id).moves, 'wins', count)
}
assert.equal(layouts.size, last)
if (search)
  fs.writeFileSync(
    'src/core/LevelSeeds.ts',
    '// Verified with tools/campaign.ts\nexport const seeds:number[]=' + JSON.stringify(chosen) + '\n',
  )
fs.writeFileSync('temp/routes.json', JSON.stringify(routes))
console.log('Solved', routes.length, 'unique levels without boosters.', successes, 'successful routes')
