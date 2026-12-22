import { nextHand, startLevel, last, lessons, rules, routeMoves, starsForWin } from '../src/core/Levels'
import { campaign } from '../src/core/Campaign'
import { legal, lines, playable } from '../src/board/BoardModel'
import { shapes } from '../src/board/PieceGenerator'
import { resolveMove } from '../src/board/CascadeSystem'
import { planMove, weaveFor } from '../src/board/Weave'
import { weaveValue } from './weave-value'
import { guideTarget } from '../src/tutorial/FirstExperienceController'
import { Random } from '../src/core/GameConfig'
import { seeds } from '../src/core/LevelSeeds'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { demoRoutes } from '../src/core/DemoRoutes'
function attempt(id: number, seed: number, trial: number) {
  let { level, board, hand, rng } = startLevel(id, seed)
  const pick = new Random(trial * 135798 + 99)
  let yarn = 0,
    weave = weaveFor(id)
  const path: number[][] = []
  for (let move = 1; move <= (measure ? 78 : level.moves); move++) {
    let best = -Infinity,
      key = -1,
      slot = -1
    const target = guideTarget(id, move - 1)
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
        if (target && (j !== target.slot || x !== target.x || y !== target.y)) continue
        if (!legal(board, p, x, y)) continue
        let value = pick.next() * (trial % 4) * 6 + s.offsets.length * (trial % 2 ? 1 : 2) + y * 0.45
        value += weaveValue(weave, board, counts, k, s.offsets)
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
    const res = resolveMove(planMove(board, hand[slot], key % 8, key >> 3, weave))
    board = res.board
    weave = res.weave
    hand[slot] = null
    for (const a of res.rounds) yarn += a.hit.cells.length
    if (yarn >= level.goal) return path
    if (!hand.some(Boolean)) {
      hand = nextHand(level, rng, weave.deal + 1)
      weave = weaveFor(id, weave.deal + 1)
    }
  }
  return null
}
const search = process.argv.includes('--search'),
  measure = process.argv.includes('--measure'),
  chosen = [],
  routes = [],
  layouts = new Set<string>()
assert.equal(campaign.length, last)
let successes = 0
for (let id = 1; id <= last; id++) {
  let seed = seeds[id - 1],
    route = null,
    count = 0
  for (let step = 0; step < (search ? 1000 : 1); step++) {
    if (search) seed = id * 10007 + step * 191
    count = 0
    const trials = search ? 12 : 1024
    for (let trial = 0; trial < trials; trial++) {
      const path = attempt(id, seed, trial)
      if (path) {
        count++
        if (!route || route.length > path.length) route = path
      }
    }
    // A seed only changes later trays. Avoid rejecting stages solved with authored pieces alone.
    if (!search || count >= (id <= 20 ? 9 : 6)) break
    route = null
  }
  assert(route, 'unsolved ' + id)
  const { board, hand } = startLevel(id, seed)
  assert.equal(lines(board).count, 0)
  assert(playable(board, hand))
  const stage = campaign[id - 1]
  assert.equal(stage.rows.length, 8)
  assert(stage.rows.every(row => /^[.0-5]{8}$/.test(row)))
  assert.equal(!!stage.next, id > lessons)
  assert.equal(!!stage.guide, id <= lessons)
  assert.equal(new Set(stage.colors).size, 3)
  assert(stage.colors.every(c => Number.isInteger(c) && c >= 0 && c < 6))
  if (stage.next) {
    const refill = nextHand(rules(id), new Random(seed), 1)
    assert.deepEqual(refill.map(p => p?.shape ?? null), stage.next)
    const colors = refill.filter(Boolean).map(p => p.color)
    assert.equal(new Set([...stage.colors, ...colors]).size, 3 + colors.length)
  }
  for (const ids of [stage.hand, stage.next]) {
    if (!ids) continue
    const pieces = ids.filter(Boolean)
    assert(pieces.every(shape => shapes[shape]))
    assert.equal(pieces.length, new Set(pieces).size)
  }
  assert(route.length >= (id === 1 ? 2 : id <= lessons ? 3 : 5), 'Level ends too early ' + id)
  if (!search && !measure) {
    assert.equal(route.length, routeMoves[id - 1], 'Recheck move budget for level ' + id)
    if (id > lessons) assert(route.length >= routeMoves[id - 2], 'Shorter route at level ' + id)
    const remaining = rules(id).moves - route.length
    assert(id <= lessons ? remaining === 0 : remaining >= 2 && remaining <= 4)
    assert.equal(starsForWin(id, remaining), 3)
    if (id > lessons) {
      assert.equal(starsForWin(id, Math.floor(remaining / 2)), 2)
      assert.equal(rules(id).bonusMoves, 2)
      assert(rules(id).boosts.every((n) => n === 1))
      assert.equal(starsForWin(id, 0), 1)
    }
  }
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
if (!search && !measure) {
  const packed = routes.map((path) => path.map(([slot, cell]) => slot * 64 + cell))
  if (process.argv.includes('--routes')) {
    fs.writeFileSync(
      'src/core/DemoRoutes.ts',
      '// Generated by node tools/campaign.cjs --routes. Each move is slot * 64 + cell.\n' +
        'export const demoRoutes: number[][] = [\n' +
        packed.map((row) => '  [' + row.join(', ') + '],').join('\n') +
        '\n]\n',
    )
  } else assert.deepEqual(packed, demoRoutes, 'Refresh demo routes with node tools/campaign.cjs --routes')
}
console.log('Solved', routes.length, 'unique levels without boosters.', successes, 'successful routes')
