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
import { legal, place, lines, playable } from '../src/board/BoardModel'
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
  const blank: Weave = { direction: 'down', deal: 0 }
  let lastMirror = 0
  for (let id = 1; id <= 50; id++) {
    const { board, hand, level } = startLevel(id)
    const weave = weaveFor(id)
    assert.deepEqual(weaveFor(id, 0), weave)
    if (id < 5) assert(!weave.mirror && weave.direction === 'down')
    if (weave.mirror) lastMirror = id
    if (id >= 5) assert(id - lastMirror <= 2, 'Long gap between mirrors at ' + id)
    // A placement and each subsequent fall can only remove complete lines.
    for (const piece of hand) {
      if (!piece) continue
      for (let cell = 0; cell < 64; cell++) {
        const x = cell % 8, y = cell >> 3
        if (!legal(board, piece, x, y)) continue
        const plan = planMove(board, piece, x, y, weave)
        assert.deepEqual(plan.hit, lines(plan.board))
        const result = resolveMove(plan)
        assert(result.board.some(c => c >= 0), 'One-move empty board on ' + id)
        assert(result.rounds.reduce((sum, r) => sum + r.hit.cells.length, 0) < level.goal, 'One-move win on ' + id)
        for (const round of result.rounds) assert.deepEqual(round.hit, lines(round.board))
        assert.equal(lines(result.board).count, 0)
      }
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
    [9, 1, 3, 1, 4, 16],
    [12, 0, 1, 5, 2, 15],
    [15, 0, 1, 3, 2, 15],
    [18, 0, 1, 2, 6, 16],
    [50, 1, 1, 2, 12, 24],
  ]) {
    const { board, hand } = startLevel(id)
    const plan = planMove(board, hand[slot], x, y, weaveFor(id))
    assert.equal(plan.echoes.length, copies)
    assert.equal(plan.hit.cells.length, cleared)
    assert.equal(resolveMove(plan).rounds[0].hit, plan.hit)
  }
  const falling = empty()
  falling[0] = 2
  falling[8] = 3
  const drop = new GravitySystem().settle
  for (const [i, direction] of (['up', 'right', 'down', 'left'] as const).entries()) {
    const weave = weaveFor(40, i)
    assert.equal(weave.direction, direction)
    assert.equal(weaveFor(40, i + 4).direction, direction)
    // A tool also obeys the current pull, without rotating the tray or clearing a stray tile.
    for (const tool of [1, { center: 16 }]) {
      const change = resolve(falling, tool, weave)
      assert.equal(change.rounds.length, 1)
      assert.deepEqual(change.rounds[0].hit.cells, [8])
      assert.deepEqual(change.board, drop(falling.map((v, j) => (j === 8 ? -1 : v)), direction).next)
      assert.deepEqual(change.weave, weave)
    }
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
import { FirstExperienceController, guideTarget, suggestMove } from '../src/tutorial/FirstExperienceController'
{
  const mirrors = { 5: 'x', 9: 'y', 12: 'diagonal', 15: 'anti', 18: 'cross' }
  const gravity = { 21: 'up', 25: 'left', 30: 'right', 40: 'up' }
  for (let id = 3; id <= 50; id++) {
    const { board, hand } = startLevel(id)
    const weave = weaveFor(id)
    const tutorial = new FirstExperienceController(id, board, hand, weave)
    assert.equal(tutorial.scripted, id in mirrors || id in gravity, 'Guide for level ' + id)
    if (!tutorial.scripted) continue
    const { slot, x, y } = tutorial.target
    assert(legal(board, hand[slot], x, y))
    assert.deepEqual(tutorial.lesson, planMove(board, hand[slot], x, y, weave))
    assert(tutorial.lesson.hit.cells.length > 0)
    if (id in mirrors) {
      assert.equal(weave.mirror, mirrors[id])
      assert.equal(weave.direction, 'down')
      assert(tutorial.lesson.echoes.every(cell => tutorial.lesson.hit.cells.includes(cell)))
    } else {
      assert(!weave.mirror)
      assert.equal(weave.direction, gravity[id])
      assert.equal(weave.spinning, id === 40)
      if (id === 40) assert.equal(hand.filter(Boolean).length, 1)
      const { rounds } = resolveMove(tutorial.lesson)
      assert.deepEqual(rounds.map(r => r.hit.cells.length), [8, 8])
      const distances = rounds[0].drop.moves.map(({ from, to }) =>
        id === 25 ? from % 8 - to % 8 : id === 30 ? to % 8 - from % 8 : (from >> 3) - (to >> 3),
      )
      assert(distances.every(d => d >= 0) && distances.some(d => d >= 2))
    }
    const blocked = board.slice()
    blocked[y * 8 + x] = 0
    assert(!new FirstExperienceController(id, blocked, hand, weave).scripted)
    assert.equal(guideTarget(id, 1), null)
    tutorial.dismiss()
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
  const steps = id <= 2 ? 2 : 1
  const tutorial = new FirstExperienceController(id, game.board, game.hand, weaveFor(id))
  for (let step = 0; step < steps; step++) {
    const { slot, x, y } = guideTarget(id, step)
    assert.deepEqual(tutorial.target, { slot, x, y })
    if (id === 1) {
      assert.equal(tutorial.scripted, true)
      assert.equal(game.level.goal, 16)
      assert.equal(game.level.moves, 2)
      assert.equal(legal(game.board, game.hand[2], 5, 0), step === 1)
      assert.deepEqual(tutorial.lesson.hit.rows, step === 0 ? [4] : [])
      assert.deepEqual(tutorial.lesson.hit.cols, step === 1 ? [5] : [])
    }
    const result = resolve(place(game.board, game.hand[slot], x, y))
    game.hand[slot] = null
    game.board = result.board
    tutorial.advance(game.board, game.hand, result.weave)
    const sizes = result.rounds.map((r) => r.hit.cells.length)
    collected += sizes.reduce((a, b) => a + b, 0)
    if (id === 1) {
      assert.deepEqual(sizes, [8])
      assert.equal(game.board.filter(c => c >= 0).length, step === 0 ? 12 : 7)
      assert(!result.rounds[0].reward.empty)
    }
    if (id === 2) assert.deepEqual(sizes, step === 0 ? [8, 8] : [8])
    if (id === 3) assert(playable(game.board, game.hand))
  }
  assert.equal(guideTarget(id, steps), null)
  assert.equal(tutorial.target, null)
  assert.equal(collected >= game.level.goal, id < 3)
}
// Row scissors and the yarn ball follow the same conservation rule as a placed piece.
for (const tool of [4, { center: 27 }]) {
  const { board } = startLevel(3)
  const result = resolve(board, tool)
  assert(result.rounds.length > 0)
  const removed = result.rounds.reduce((n, r) => n + r.hit.cells.length, 0)
  assert.equal(result.board.filter((c) => c >= 0).length + removed, board.filter((c) => c >= 0).length)
  assert(result.rounds.every((r) => r.drop.moves.every((m) => m.from >= 0 && m.from < 64)))
}
const { board: start, hand } = startLevel(3),
  { x, y, slot } = guideTarget(3, 0)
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

// The cross has no room until a reflected Z opens the right edge.
const gate = startLevel(34)
assert(!playable(gate.board, [gate.hand[0]]))
const opened = resolveMove(planMove(gate.board, gate.hand[2], 3, 0, weaveFor(34)))
assert(playable(opened.board, [gate.hand[0]]))

// The first independent puzzle must require a setup, even with the single stitch.
const setup = startLevel(4)
for (const p of setup.hand) {
  for (let cell = 0; cell < 64; cell++) {
    const x = cell % 8, y = cell >> 3
    if (legal(setup.board, p, x, y)) assert.equal(lines(place(setup.board, p, x, y)).count, 0)
  }
}

// An idle player should see a useful setup, then a clear on the newly opened line.
const weave = weaveFor(4)
for (let i = 0; i < 2; i++) {
  const { slot, cell } = suggestMove(setup.board, setup.hand, weave)
  const move = planMove(setup.board, setup.hand[slot], cell % 8, cell >> 3, weave)
  assert.equal(move.hit.count, i)
  setup.hand[slot] = null
  setup.board = move.board
}
