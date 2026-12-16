import assert from 'node:assert/strict'
import { Config, Random } from '../src/core/GameConfig'
import { rankOf, rivals } from '../src/core/Ranking'
assert.equal(rankOf(0), rivals.length + 1)
assert.equal(rankOf(0) - rankOf(3080), 57)
for (const [index, rival] of rivals.entries()) {
  assert.equal(rankOf(rival.score), index + 1)
  assert.equal(rankOf(rival.score - 1), index + 2)
}
assert.equal(rankOf(rivals[2].score), 3)
assert.equal(rankOf(rivals[0].score + 1), 1)
import { opening, legal, place, lines, playable } from '../src/board/BoardModel'
import { resolve } from '../src/board/CascadeSystem'
import { cheer, combo } from '../src/feedback/ComboSystem'
import { generate, shapes } from '../src/board/PieceGenerator'
import { startLevel } from '../src/core/Levels'
import { guideTarget } from '../src/tutorial/FirstExperienceController'
{
  const board = Array(64).fill(0)
  const burst = (center: number) => resolve(board, { center }).rounds
  assert.deepEqual(burst(0)[0].hit.cells, [0, 1, 8, 9])
  assert.deepEqual(burst(63)[0].hit.cells, [54, 55, 62, 63])
  const rounds = burst(27)
  assert.deepEqual(rounds[0].hit.cells, [18, 19, 20, 26, 27, 28, 34, 35, 36])
  assert.equal(rounds[0].reward.points, 90)
  assert.equal(rounds[1].center, undefined)
  board.fill(-1)
  assert.deepEqual(burst(27), [])
}
assert.equal(cheer(1, 1, false), '')
assert.equal(cheer(2, 1, false), 'Good')
assert.equal(cheer(1, 2, false), 'Great')
assert.equal(cheer(2, 2, false), 'Great')
assert.equal(cheer(1, 3, false), 'Amazing')
assert.equal(cheer(3, 1, false), 'Great')
assert.equal(cheer(1, 4, false), 'Excellent')
assert.equal(cheer(1, 7, false), 'Excellent')
assert.equal(cheer(1, 7, true), 'Perfect')
for (const id of [1, 2, 3]) {
  const game = startLevel(id)
  let collected = 0
  const steps = id === 2 ? 2 : 1
  for (let step = 0; step < steps; step++) {
    const { slot, x, y } = guideTarget(id, step)
    const result = resolve(place(game.board, game.hand[slot], x, y))
    game.hand[slot] = null
    game.board = result.board
    const sizes = result.rounds.map((r) => r.hit.cells.length)
    collected += sizes.reduce((a, b) => a + b, 0)
    if (id === 1) assert.deepEqual(sizes, [64])
    if (id === 2) assert.deepEqual(sizes, step === 0 ? [8, 16] : [24])
    if (id === 3) assert(playable(game.board, game.hand))
  }
  assert.equal(guideTarget(id, steps), null)
  assert.equal(collected >= game.level.goal, id < 3)
}
// Row scissors and the yarn ball follow the same conservation rule as a placed piece.
for (const tool of [4, { center: 27 }]) {
  const board = opening()
  const result = resolve(board, tool)
  assert(result.rounds.length > 0)
  const removed = result.rounds.reduce((n, r) => n + r.hit.cells.length, 0)
  assert.equal(result.board.filter((c) => c >= 0).length + removed, board.filter((c) => c >= 0).length)
  assert(result.rounds.every((r) => r.drop.moves.every((m) => m.from >= 0 && m.from < 64)))
}
const start = opening(),
  hand = Config.first.slice(),
  { x, y, slot } = Config.target
assert.equal(lines(start).count, 0)
assert(legal(start, hand[slot], x, y))
const b = place(start, hand[slot], x, y)
assert.deepEqual(lines(b).cols, [3])
assert.deepEqual(lines(b).rows, [4])
const demo = resolve(b)
assert.deepEqual(
  demo.rounds.map((a) => a.hit.cells.length),
  [15],
)
assert.deepEqual(
  demo.rounds.map((a) => a.reward.points),
  [225],
)
assert.equal(demo.board.filter((c) => c >= 0).length, b.filter((c) => c >= 0).length - 15)
assert(
  playable(
    demo.board,
    hand.filter((_, i) => i !== slot),
  ),
)
console.log(
  'Opening',
  demo.rounds.map((a) => a.reward),
  demo.board.filter((x) => x >= 0).length,
  'left',
)
for (const p of hand) {
  assert(playable(start, [p]))
  for (let i = 0; i < 64; i++) {
    if (!legal(start, p, i % 8, i >> 3)) continue
    const alt = resolve(place(start, p, i % 8, i >> 3))
    assert.equal(lines(alt.board).count, 0)
  }
}
for (let n = 1; n <= 5; n++) {
  const multi = start.map((_, j) => (j < 8 * n ? 0 : -1))
  assert.equal(combo(lines(multi), 1, false, 0).level, n)
  assert.equal(combo(lines(multi), 1, false, 0).points, 80 * n * Config.score.lines[n - 1])
  assert.equal(
    combo(lines(start.map((_, j) => (j < 8 ? 1 : -1))), n, false, 0).points,
    80 * Config.score.chains[n - 1],
  )
}
// A cleared column cannot be refilled by gravity, even with seven tall neighbors.
const tall = start.map((_, j) => (j % 8 === 0 || j < 48 ? 1 : -1))
for (let x = 1; x < 8; x++) tall[x + 8 * (x % 6)] = -1
const long = resolve(tall)
assert.deepEqual(
  long.rounds.map((a) => a.hit.count),
  [1],
)
assert.equal(long.board.filter((c) => c >= 0).length, 35)
for (const cells of [
  [0, 1, 2, 3, 4, 5, 6, 7],
  [1, 9, 17, 25, 33, 41, 49, 57],
]) {
  const board = start.map((_, i) => (cells.includes(i) ? 2 : -1))
  const t = resolve(board)
  assert.equal(t.rounds[0].reward.points, 580)
  assert(t.board.every((v) => v < 0))
}
Config.advanced = false
const base = resolve(b)
assert.equal(base.rounds.length, 1)
assert(base.rounds[0].drop.moves.every((m) => m.from % 8 === m.to % 8))
Config.advanced = true

const r = new Random(351)
let n = 0,
  ends = 0
for (let k = 0; k < 250; k++) {
  let board = start
  for (let turn = 0; turn < 80; turn++) {
    const pieces = generate(r)
    assert.equal(new Set(pieces.map((p) => p.shape)).size, 3)
    while (pieces.length && playable(board, pieces)) {
      const opts: number[][] = []
      pieces.forEach((p, j) =>
        board.forEach((_, i) => {
          if (legal(board, p, i % 8, i >> 3)) opts.push([j, i])
        }),
      )
      const [j, i] = r.pick(opts),
        p = pieces.splice(j, 1)[0]
      const put = place(board, p, i % 8, i >> 3)
      const res = resolve(put)
      if (!lines(put).count) assert.deepEqual(res.board, put)
      let total = put.filter((v) => v >= 0).length
      for (const a of res.rounds) {
        assert.deepEqual(a.hit, lines(a.board))
        total -= a.hit.cells.length
        assert.equal(a.drop.moves.length, total)
        for (const m of a.drop.moves) {
          assert(!a.hit.cells.includes(m.from))
          assert.equal(a.board[m.from], m.color)
          assert.equal(a.drop.next[m.to], m.color)
          assert(m.from >> 3 <= m.to >> 3)
        }
        assert.equal(new Set(a.drop.moves.map((m) => m.from)).size, total)
        assert.equal(total, a.drop.next.filter((v) => v >= 0).length)
        a.drop.next.forEach((v, i) => {
          if (i < 56 && v >= 0) assert(a.drop.next[i + 8] >= 0)
        })
      }
      assert(res.rounds.length <= 2)
      assert.equal(lines(res.board).count, 0)
      board = res.board
      n++
    }
    if (pieces.length) {
      ends++
      assert(pieces.every((p) => board.every((_, i) => !legal(board, p, i % 8, i >> 3))))
      break
    }
  }
}
console.log(Object.keys(shapes).length, 'shapes,', n, 'placements,', ends, 'game overs')

import { Rewards } from '../src/services/Session'
import { rescue } from '../src/board/Assists'
{
  const empty = Array(64).fill(-1)
  const blocked = empty.map((_, i) => (i === 0 ? -1 : 1))
  const fixed = rescue(blocked, [{ shape: 'box', color: 3 }, null, null], 0)
  assert.equal(fixed.moves, 5)
  assert(playable(blocked, fixed.hand))
  const calls: string[] = []
  let done
  const rewards = new Rewards((slot, cb) => {
    done = cb
  })
  const grant = (value: string) => calls.push(value)
  rewards.request('revive', grant)
  rewards.suspend()
  done('completed')
  done('completed')
  assert.equal(calls.length, 0)
  rewards.resume()
  rewards.request('booster', grant)
  done('cancelled')
  rewards.request('moves', grant)
  rewards.cancel()
  done('completed')
  rewards.provider = () => {
    throw new Error('offline')
  }
  rewards.request('revive', grant)
  assert.deepEqual(calls, ['completed', 'cancelled', 'failed'])
}

import { FrameBudget, insets } from '../src/services/Runtime'
assert.deepEqual(
  insets(
    {
      getSystemInfoSync() {
        throw Error()
      },
    },
    800,
  ),
  { top: 0, bottom: 0 },
)
assert.deepEqual(
  insets(
    {
      getSystemInfoSync: () => ({ screenHeight: 800, safeArea: { top: 30, bottom: 760 } }),
      getMenuButtonLayout: () => ({ bottom: 72 }),
    },
    1600,
  ).top,
  152,
)
const budget = new FrameBudget()
let tier = 2
for (let n = 0; n < 60; n++) tier = budget.sample(40, tier)
assert.equal(tier, 1)
for (let n = 0; n < 374; n++) tier = budget.sample(16, tier)
assert.equal(tier, 1)
assert.equal(budget.sample(16, tier), 2)
const cross = startLevel(6)
assert.equal(lines(place(cross.board, cross.hand[1], 2, 2)).count, 4)
