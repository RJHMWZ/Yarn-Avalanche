import assert from 'node:assert/strict'
import { Config, Random } from '../src/core/GameConfig'
import { rankOf, rivals } from '../src/core/Ranking'
assert.equal(rankOf(0), rivals.length + 1)
assert.equal(rankOf(0) - rankOf(Config.winPoints.normal), 56)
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
import { unit, trayLift } from '../src/input/DragController'
import { layout, slotY } from '../src/ui/Art'
{
  const oldHeight = layout.trayHeight
  // Measure the rendered corners against the rounded wells in tools/monster.cjs.
  for (const height of [191.52, 196, 208, 220, 240]) {
    layout.trayHeight = height
    const sy = height / 196
    for (const shape of Object.values(shapes)) {
      const p = { shape: shape.id, color: 0 }
      for (const scale of [0.5, 1, 1.045, 1.08, 1.12]) {
        const size = unit(p, scale)
        for (const lift of [0, 14]) {
          const cy = slotY() - trayLift(p, size, lift)
          const y = Math.abs((cy - layout.tray) / sy + 5) + ((shape.h + 0.025) * size) / (2 * sy)
          const x = ((shape.w + 0.025) * size) / 2
          assert(Math.hypot(Math.max(0, x - 75), Math.max(0, y - 35)) < 31, shape.id)
        }
      }
    }
  }
  layout.trayHeight = oldHeight
}
import { startLevel } from '../src/core/Levels'
import { planMove, weaveFor, Weave } from '../src/board/Weave'
import { resolveMove } from '../src/board/CascadeSystem'
import { GravitySystem } from '../src/board/GravitySystem'
{
  const empty = () => Array(64).fill(-1)
  const piece = { shape: 'one', color: 2 }
  const blank: Weave = { direction: 'down', deal: 0, nests: [] }
  let lastMirror = 0
  for (let id = 1; id <= 50; id++) {
    const { board, hand } = startLevel(id)
    const weave = weaveFor(id, board, hand)
    assert.deepEqual(weaveFor(id, board, hand), weave)
    if (id < 5) assert(!weave.mirror && !weave.nests.length && weave.direction === 'down')
    if (id < 10) assert.equal(weave.nests.length, 0)
    if (id === 10) {
      assert.deepEqual(weave.nests, [{ kind: 'bomb', cell: 52 }])
      assert(!weave.mirror)
    }
    if (weave.mirror) lastMirror = id
    if (id >= 5) assert(id - lastMirror <= 2, 'Long gap between mirrors at ' + id)
    for (const { cell } of weave.nests) {
      assert.equal(board[cell], -1)
      assert(
        hand.some(
          (p) =>
            p &&
            shapes[p.shape].offsets.some((offset) => {
              const i = cell - offset
              return legal(board, p, i % 8, i >> 3)
            }),
        ),
      )
    }
  }
  // A mirror stitches through an open square, never over an occupied one.
  const board = empty()
  board[7] = 4
  const echo = planMove(board, { shape: 'bar2', color: 3 }, 0, 0, { ...blank, mirror: 'x' })
  assert.deepEqual(echo.echoes, [6])
  assert.deepEqual(echo.board.slice(0, 8), [3, 3, -1, -1, -1, -1, 3, 4])
  assert.equal(board[0], -1)
  for (const mirror of ['cross', 'diagonal', 'anti'] as const) {
    for (let i = 0; i < 64; i++) {
      const x = i % 8, y = i >> 3
      const cells = mirror === 'cross'
        ? [7 - x + y * 8, x + (7 - y) * 8, 63 - i]
        : [mirror === 'diagonal' ? y + 8 * x : 7 - y + 8 * (7 - x)]
      const reflected = planMove(empty(), piece, x, y, { ...blank, mirror })
      assert.deepEqual(reflected.echoes, cells.filter(n => n !== i))
    }
  }
  // Straddling a seam must not double-count a reflection or overwrite a previous move.
  const occupied = empty()
  occupied[59] = 1
  const crossed = planMove(occupied, {shape: 'bar2', color: 2}, 3, 0, {...blank, mirror:'cross'})
  assert.deepEqual(crossed.echoes, [60])
  assert.equal(crossed.board[59], 1)
  assert.equal(crossed.board.filter(c => c >= 0).length, 4)
  for (const [id, slot, x, y, copies, cleared] of [
    [5, 1, 1, 3, 4, 16],
    [7, 2, 2, 3, 3, 16],
    [8, 0, 1, 5, 2, 8],
    [9, 0, 1, 5, 2, 15],
    [11, 0, 1, 3, 2, 22],
    [13, 0, 1, 2, 6, 16],
    [40, 1, 3, 1, 4, 16],
  ]) {
    const { board, hand } = startLevel(id)
    const plan = planMove(board, hand[slot], x, y, weaveFor(id, board, hand))
    assert.equal(plan.echoes.length, copies)
    assert.equal(plan.hit.cells.length, cleared)
    assert.equal(resolveMove(plan).rounds[0].hit, plan.hit)
  }
  // A reflected block can ignite a second monster across an otherwise empty gap.
  const paired: Weave = {
    ...blank,
    mirror: 'x',
    nests: [
      { kind: 'bolt', cell: 7 },
      { kind: 'bomb', cell: 3 },
    ],
  }
  board[7] = -1
  board[10] = 5
  board[11] = 4
  board[13] = 3
  const plan = planMove(board, piece, 0, 0, paired)
  assert.deepEqual(
    plan.triggers.map((n) => n.kind),
    ['bolt', 'bomb'],
  )
  assert.deepEqual(plan.hit.cells, [0, 7, 10, 11])
  assert.equal(resolveMove(plan).weave.nests.length, 0)
  assert.equal(paired.nests.length, 2)
  const colors = planMove(board, { shape: 'one', color: 4 }, 3, 0, {
    ...blank,
    nests: [{ kind: 'chomp', cell: 3 }],
  })
  assert.deepEqual(colors.hit.cells, [3, 11])
  // The same nest may be reached after a tool or a line has started gravity.
  const falling = empty()
  falling[0] = 2
  falling[8] = 3
  const drop = new GravitySystem().settle
  const target = drop(falling.map((v, i) => (i === 8 ? -1 : v))).moves[0].to
  const chain = resolve(falling, 1, { ...blank, nests: [{ kind: 'bomb', cell: target }] })
  assert.equal(chain.rounds.length, 2)
  assert.equal(chain.rounds[1].triggers[0].cell, target)
  assert.deepEqual(chain.board, empty())
  for (const [i, direction] of (['up', 'right', 'down', 'left'] as const).entries()) {
    assert.equal(weaveFor(45, empty(), [], i).direction, direction)
    const next = drop(falling, direction).next
    assert.deepEqual(
      next.filter((c) => c >= 0),
      [2, 3],
    )
    next.forEach((c, i) => {
      if (c < 0) return
      if (direction === 'up') assert(i < 16)
      if (direction === 'down') assert(i >= 48)
      if (direction === 'left') assert(i % 8 === 0)
      if (direction === 'right') assert(i % 8 === 7)
    })
  }
}
import { FirstExperienceController, guideTarget } from '../src/tutorial/FirstExperienceController'
{
  const triggers = { 10: 'bomb', 15: 'bolt', 25: 'chomp', 35: 'bolt,bomb', 50: 'bolt,chomp' }
  for (let id = 3; id <= 50; id++) {
    const { board, hand } = startLevel(id)
    const weave = weaveFor(id, board, hand)
    const tutorial = new FirstExperienceController(id, board, hand, weave)
    assert.equal(tutorial.scripted, id % 5 === 0 || [9,11,13].includes(id))
    if (!tutorial.scripted) continue
    const { slot, x, y } = tutorial.target
    assert(legal(board, hand[slot], x, y))
    assert(tutorial.lesson.hit.cells.length > 0)
    if (id === 5 || id === 40) assert.equal(tutorial.lesson.echoes.length, 4)
    if (id in triggers) assert.equal(tutorial.lesson.triggers.map((t) => t.kind).join(','), triggers[id])
    if (id === 20 || id === 30 || id === 45) {
      const { rounds } = resolveMove(tutorial.lesson)
      assert(rounds[0].drop.moves.some((m) => (id === 30 ? m.from % 8 > m.to % 8 : m.from >> 3 > m.to >> 3)))
    }
    assert.equal(guideTarget(id, 1), null)
    tutorial.setStep(-1)
    assert(!tutorial.scripted && !tutorial.target && !tutorial.lesson)
  }
}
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
