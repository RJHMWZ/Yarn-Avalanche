import assert from 'node:assert/strict'
import { Config, Random } from '../src/core/GameConfig'
import { dailyReward, finishDaily, readDailyClears, DailyProgress } from '../src/core/Daily'
import { rankOf, rivals } from '../src/core/Ranking'
import { readSave, SaveManager } from '../src/services/SaveManager'
import { Rewards, Session } from '../src/services/Session'
{
  const save = readSave({
    cleared: -4,
    best: '999',
    rankScore: 12345,
    skin: 1.5,
    guide: 'false',
    music: false,
    lastWin: { level: 3, before: 20000 },
    profile: { name: ' Ivy ' },
    dailyRewardDay: 'broken',
    dailyStars: { 20821: 2 },
    stars: [3],
    quality: 0,
    reduced: true,
  })
  assert.deepEqual(save, {
    ...readSave(),
    profile: { ...readSave().profile, name: 'Ivy' },
    rankScore: 12345,
    dailyClears: { 20821: true },
    music: false,
    effects: false,
  })
  assert.equal(readSave({ cleared: 999 }).cleared, 50)
  assert.equal(readSave({ music: false, effects: true }).effects, true)
  assert.equal(readSave({ rankScore: -9, lastWin: { level: 0, before: 0 } }).lastWin, null)
  const storage = new Map([
    ['YarnAvalanche.v1', '{bad'],
    ['YarnAvalanche.stats.v1', '{"counts":"bad","recent":[]}'],
  ])
  globalThis.Laya = {
    LocalStorage: { getItem: (k) => storage.get(k), setItem: (k, value) => storage.set(k, value) },
  }
  try {
    new Session().flush()
    assert.equal(JSON.parse(storage.get('YarnAvalanche.stats.v1')).counts.launch, 1)
    const manager = new SaveManager()
    assert.deepEqual(manager.data, readSave())
    manager.data = save
    manager.data.lastWin = { level: 4, before: 9345 }
    manager.data.skin = 10
    manager.data.dailyRewardDay = 20821
    manager.save()
    const serialized = JSON.parse(storage.get('YarnAvalanche.v1'))
    for (const key of ['stars', 'dailyStars', 'quality', 'reduced']) assert(!(key in serialized))
    const restored = new SaveManager().data
    assert.deepEqual(restored, manager.data)
    assert.equal(finishDaily(restored, 20821), 0)
  } finally {
    delete globalThis.Laya
  }
}
{
  // Preserve old completions without treating them as paid rewards.
  const day = 20821
  const dailyClears = readDailyClears({ 20818: 0, 20819: 1, 20820: 2, 20821: 3, bad: true })
  assert.deepEqual(dailyClears, { 20819: true, 20820: true, 20821: true })
  assert.deepEqual(readDailyClears(dailyClears), dailyClears)
  assert.deepEqual(readDailyClears([1, 2, 3]), {})
  const progress: DailyProgress = { dailyClears, dailyRewardDay: null }
  assert.equal(dailyReward(progress, day), 3000)
  assert.equal(finishDaily(progress, day), 3000)
  assert.equal(dailyReward(progress, day), 0)
  assert.equal(finishDaily(progress, day), 0)
  assert.equal(progress.dailyClears[day], true)
  assert.equal(finishDaily(progress, day + 1), 3000)
  assert.equal(finishDaily(progress, day + 9), 3000)
  assert.equal(progress.dailyClears[day], undefined)
  assert.equal(finishDaily(progress, day), 0)
  assert.equal(progress.dailyRewardDay, day + 9)
}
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
import { generate, Piece, shapes } from '../src/board/PieceGenerator'
import { DragController, unit, trayLift } from '../src/input/DragController'
import { layout, slotY, X, Y } from '../src/ui/Art'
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
import { freeOpenings } from './free-openings'
import { campaign, Mirror } from '../src/core/Campaign'
import { demoRoutes } from '../src/core/DemoRoutes'
import { last, lessons, nextHand, routeMoves, startLevel } from '../src/core/Levels'
import { planMove, weaveFor, Weave } from '../src/board/Weave'
import { resolveMove } from '../src/board/CascadeSystem'
import { GravitySystem } from '../src/board/GravitySystem'
import { FirstExperienceController, guideTarget } from '../src/tutorial/FirstExperienceController'
function finger(piece: Piece, cell: number) {
  const { w, h } = shapes[piece.shape]
  return { x: X(cell) + (w - 1) * 41, y: Y(cell) + (h - 1) * 41 + Config.anim.lift }
}
{
  const empty = () => Array(64).fill(-1)
  const piece = { shape: 'one', color: 2 }
  const blank: Weave = { direction: 'down', deal: 0 }
  assert.equal(last, 50)
  for (let id = 1; id <= last; id++) {
    const { board, hand, level } = startLevel(id)
    const weave = weaveFor(id)
    assert.deepEqual(weaveFor(id, 0), weave)
    const stage = campaign[id - 1]
    const pattern = [stage.mirror, ...(stage.cycle || [])]
    for (let deal = 0; deal < 2 * pattern.length; deal++) {
      const current = weaveFor(id, deal)
      const next = pattern[(deal + 1) % pattern.length]
      assert(current.mirror, 'Missing symmetry at level ' + id)
      assert.equal(current.deal, deal)
      assert.equal(current.mirror, pattern[deal % pattern.length])
      assert.equal(current.nextMirror, current.mirror === next ? undefined : next)
      assert.equal(current.spinning, stage.gravity === 'spin')
      const direction = current.spinning ? ['up', 'right', 'down', 'left'][deal % 4] : stage.gravity || 'down'
      assert.equal(current.direction, direction)
    }
    // A placement and each subsequent fall can only remove complete lines.
    for (const piece of hand) {
      if (!piece) continue
      for (let cell = 0; cell < 64; cell++) {
        const x = cell % 8, y = cell >> 3
        if (!legal(board, piece, x, y)) continue
        const plan = planMove(board, piece, x, y, weave)
        const original = place(board, piece, x, y)
        for (const i of plan.echoes) {
          assert.equal(original[i], -1, 'Overlapping reflection at level ' + id)
          original[i] = piece.color
        }
        assert.deepEqual(plan.board, original)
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
  // Express the expected geometry in board coordinates, independently of the
  // index arithmetic used in the resolver. Some orbits shrink on a diagonal.
  const cell = (x: number, y: number) => x + 8 * y
  const local = (n: number) => (n < 4 ? 3 : 11) - n
  const images: Record<Mirror, (x: number, y: number) => number[]> = {
    x: (x, y) => [cell(7 - x, y)],
    y: (x, y) => [cell(x, 7 - y)],
    diagonal: (x, y) => [cell(y, x)],
    anti: (x, y) => [cell(7 - y, 7 - x)],
    point: (x, y) => [cell(7 - x, 7 - y)],
    cross: (x, y) => [cell(7 - x, y), cell(x, 7 - y), cell(7 - x, 7 - y)],
    saltire: (x, y) => [cell(y, x), cell(7 - y, 7 - x), cell(7 - x, 7 - y)],
    pinwheel: (x, y) => [cell(7 - y, x), cell(7 - x, 7 - y), cell(y, 7 - x)],
    twinX: (x, y) => [cell(local(x), y)],
    twinY: (x, y) => [cell(x, local(y))],
  }
  for (const mirror of Object.keys(images) as Mirror[]) {
    for (let i = 0; i < 64; i++) {
      const x = i % 8, y = i >> 3
      const cells = new Set(images[mirror](x, y))
      cells.delete(i)
      const reflected = planMove(empty(), piece, x, y, { ...blank, mirror })
      assert.equal(reflected.echoes.length, cells.size)
      assert.deepEqual(new Set(reflected.echoes), cells)
      const blocked = empty()
      for (const j of cells) blocked[j] = 4
      const placed = planMove(blocked, piece, x, y, { ...blank, mirror })
      assert.deepEqual(placed.echoes, [])
      assert.deepEqual(placed.board, place(blocked, piece, x, y))
    }
  }
  // Straddling a seam must not double-count a reflection or overwrite a previous move.
  const occupied = empty()
  occupied[59] = 1
  const crossed = planMove(occupied, {shape: 'bar2', color: 2}, 3, 0, {...blank, mirror:'cross'})
  assert.deepEqual(crossed.echoes, [60])
  assert.equal(crossed.board[59], 1)
  assert.equal(crossed.board.filter(c => c >= 0).length, 4)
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
{
  // Also exercise the same clears in free play without relying on tutorial targets.
  assert.equal(lessons, 3)
  const examples: Record<number, [Mirror, number, number[]]> = {
    1: ['x', 2, [8]],
    2: ['y', 2, []],
    3: ['diagonal', 3, [15]],
    4: ['x', 2, [8]],
    6: ['y', 2, [8]],
    7: ['diagonal', 3, [15]],
    9: ['anti', 2, [15]],
    11: ['point', 3, [16, 8]],
    13: ['cross', 6, [16]],
    15: ['saltire', 6, [28]],
    17: ['pinwheel', 6, [28]],
    21: ['twinX', 2, [8]],
    23: ['twinY', 2, [8]],
    31: ['x', 2, [8]],
    40: ['point', 2, [28]],
  }
  for (let id = 1; id <= last; id++) {
    const { board, hand } = startLevel(id)
    const weave = weaveFor(id)
    const tutorial = new FirstExperienceController(id, board, hand, weave)
    assert.equal(tutorial.scripted, id <= lessons, 'Guide for level ' + id)
    if (id > lessons) {
      assert(!campaign[id - 1].guide && !tutorial.target && !tutorial.lesson)
      assert.equal(guideTarget(id, 0), null)
      assert.equal(tutorial.snap(hand.find(Boolean), 375, 441), null)
    }
    if (!examples[id]) continue
    const { slot, x, y } = tutorial.target ?? freeOpenings[id]
    const [mirror, copies, cleared] = examples[id]
    assert.equal(weave.mirror, mirror)
    assert(legal(board, hand[slot], x, y))
    const plan = planMove(board, hand[slot], x, y, weave)
    if (tutorial.scripted) assert.deepEqual(tutorial.lesson, plan)
    const { echoes, hit } = plan
    assert.equal(echoes.length, copies)
    if (cleared.length) assert(echoes.every(cell => hit.cells.includes(cell)), 'Example must clear its reflections at level ' + id)
    const { rounds } = resolveMove(plan)
    assert.deepEqual(rounds.map(r => r.hit.cells.length), cleared)
    if (cleared.length) assert.equal(rounds[0].hit, hit)
    // Either gap produces the taught board. A legal placement elsewhere must still return.
    if (id === 1) {
      const piece = hand[slot]
      const opposite = finger(piece, 5 + 4 * 8)
      assert.deepEqual(tutorial.snap(piece, opposite.x, opposite.y), opposite)
      assert(legal(board, piece, 0, 0))
      const other = finger(piece, 0)
      assert.equal(tutorial.snap(piece, other.x, other.y), null)
    }
    if (id === 31 || id === 40) assert.equal(hand.filter(Boolean).length, 1)
    if (id === 40) {
      assert.equal(weave.direction, 'up')
      assert(weave.spinning)
      const distances = rounds[0].drop.moves.map(({ from, to }) => (from >> 3) - (to >> 3))
      assert(distances.every(d => d >= 0) && distances.some(d => d >= 2))
    }
    if (!tutorial.scripted) continue
    const blocked = board.slice()
    blocked[y * 8 + x + shapes[hand[slot].shape].offsets[0]] = 0
    assert(!new FirstExperienceController(id, blocked, hand, weave).scripted)
    const expectedSteps = id === 1 ? 2 : 3
    assert.equal(campaign[id - 1].guide.length, expectedSteps)
    assert.equal(guideTarget(id, expectedSteps), null)
    tutorial.dismiss()
    assert(!tutorial.scripted && !tutorial.target && !tutorial.lesson)
  }
}
// Replay the same packed slot/cell sequence as the in-game demo. The final
// placement of a tray must finish every cascade before the rule changes.
assert.equal(demoRoutes.length, last)
for (const [index, route] of demoRoutes.entries()) {
  const id = index + 1
  const game = startLevel(id)
  const trays: Weave[] = [weaveFor(id)]
  let collected = 0
  assert.equal(route.length, routeMoves[index], 'Stale demo route at level ' + id)
  assert(route.length <= game.level.moves, 'Demo exceeds move limit at level ' + id)
  for (const [step, packed] of route.entries()) {
    assert(collected < game.level.goal, 'Moves after win at level ' + id)
    if (!game.hand.some(Boolean)) {
      game.hand = nextHand(game.level, game.rng, trays.length)
      trays.push(weaveFor(id, trays.length))
    }
    const weave = trays[trays.length - 1]
    const slot = packed >> 6, x = packed & 7, y = (packed >> 3) & 7
    const target = guideTarget(id, step)
    if (target) assert.deepEqual([slot, x, y], [target.slot, target.x, target.y])
    const piece = game.hand[slot]
    assert(piece && legal(game.board, piece, x, y), 'Illegal demo move at level ' + id + ', step ' + step)
    const drag = new DragController(piece, slot, 0, game.board, weave)
    const point = finger(piece, x + 8 * y)
    assert(drag.move(point.x, point.y))
    assert.deepEqual(drag.plan, planMove(game.board, piece, x, y, weave))
    const result = resolveMove(drag.plan)
    game.board = result.board
    game.hand[slot] = null
    for (const round of result.rounds) {
      assert.deepEqual(round.weave, weave)
      collected += round.hit.cells.length
    }
  }
  assert(collected >= game.level.goal, 'Demo stopped early at level ' + id)
  const stage = campaign[index]
  if (stage.cycle) assert(trays.length > stage.cycle.length, 'Incomplete symmetry cycle at level ' + id)
  if (id === 31) assert.deepEqual(trays.slice(0, 2).map(t => t.mirror), ['x', 'y'])
  if (stage.gravity === 'spin') {
    const wheel = ['up', 'right', 'down', 'left']
    assert(trays.length >= (id <= 5 ? 2 : 4))
    assert.deepEqual(trays.map(t => t.direction), trays.map((_, j) => wheel[j % 4]))
  }
  if (id === 50) {
    assert.deepEqual(trays.slice(0, 5).map(t => t.mirror), ['x', 'y', 'diagonal', 'pinwheel', 'saltire'])
  }
}
// Straddle the partition to stitch both halves on 22 and 24. On 50 the
// familiar left/right reflection fills both eyes and triggers a second clear.
for (const [id, slot, x, y, copies, cleared] of [
  [22, 0, 2, 4, 4, [8, 16]],
  [24, 1, 0, 2, 3, [8]],
  [50, 0, 1, 2, 4, [16, 16]],
] as const) {
  const { board, hand } = startLevel(id)
  const plan = planMove(board, hand[slot], x, y, weaveFor(id))
  assert.equal(plan.echoes.length, copies)
  assert.deepEqual(resolveMove(plan).rounds.map(r => r.hit.cells.length), cleared)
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
// Fast placements must advance the guide without waiting for the demonstration.
for (const [id, directions, sizes] of [
  [1, ['down', 'down'], [[8], [16]]],
  [2, ['right', 'right', 'right'], [[], [8], [16]]],
  [3, ['up', 'up', 'up'], [[15], [8], [8]]],
] as const) {
  const game = startLevel(id)
  let weave = weaveFor(id)
  const tutorial = new FirstExperienceController(id, game.board, game.hand, weave)
  let collected = 0
  for (const [step, direction] of directions.entries()) {
    const target = guideTarget(id, step)
    const { slot, x, y } = target
    const piece = game.hand[slot]
    assert.deepEqual(tutorial.target, target)
    assert(tutorial.scripted)
    assert.equal(weave.direction, direction)
    const point = finger(piece, x + 8 * y)
    assert.deepEqual(tutorial.snap(piece, point.x, point.y), point)
    assert.deepEqual(tutorial.lesson, planMove(game.board, piece, x, y, weave))
    const { hit, echoes } = tutorial.lesson
    if (step === 0 && id !== 2) assert(hit.count > lines(place(game.board, piece, x, y)).count)
    if (id === 1) {
      assert.deepEqual(hit.rows, step === 0 ? [4] : [6, 7])
      assert.deepEqual(hit.cols, [])
      assert.deepEqual(echoes, step === 0 ? [38, 37] : [49, 48, 57, 56])
      // The square fits before the fall, but only the landing creates two rows to finish.
      for (const corner of [0, 6]) {
        const finish = planMove(game.board, game.hand[2], corner, 6, weave)
        assert.deepEqual(finish.hit.rows, step === 0 ? [] : [6, 7])
        if (step === 1) assert.deepEqual(finish.board, tutorial.lesson.board)
      }
    } else if (id === 2) {
      assert.deepEqual(echoes, [[21, 13], [37], [6, 7]][step])
      assert.deepEqual(hit.rows, [])
      assert.deepEqual(hit.cols, [[], [5], [6, 7]][step])
      // Either half of the horizontal mirror must yield the same board.
      const other = 8 - y - shapes[piece.shape].h
      assert.deepEqual(planMove(game.board, piece, x, other, weave).board, tutorial.lesson.board)
      const reflected = finger(piece, x + 8 * other)
      assert.deepEqual(tutorial.snap(piece, reflected.x, reflected.y), reflected)
    } else if (id === 3) {
      assert.deepEqual(echoes, [[7, 15, 23], [7], [56, 57]][step])
      assert.deepEqual(hit.rows, [step ? 0 : 7])
      assert.deepEqual(hit.cols, step ? [] : [7])
      if (step === 1) assert.equal(lines(place(game.board, piece, x, y)).count, 0)
    }
    const result = resolveMove(tutorial.lesson)
    assert.deepEqual(result.rounds.map(r => r.hit.cells.length), sizes[step])
    if (id === 2 && step === 0) assert.deepEqual(result.board, tutorial.lesson.board)
    // Verify the teaching moves cause visible travel, not just a new arrow.
    assert.equal(!!target.showGravity, step === ({ 1: 0, 2: 1, 3: 0 })[id])
    if (target.showGravity) {
      const travel = result.rounds[0].drop.moves.map(({from, to}) =>
        direction === 'right' ? to % 8 - from % 8 : ((to >> 3) - (from >> 3)) * (direction === 'up' ? -1 : 1))
      assert(travel.every(d => d >= 0) && travel.some(d => d >= 3))
      if (id === 1) {
        assert.deepEqual(travel.sort(), [5, 5, 5, 5, 6, 6, 6, 6])
        assert(result.rounds[0].drop.moves.every(({ from, to }) => from % 8 === to % 8))
      } else if (id === 2 || id === 3) {
        assert.equal(travel.length, id === 2 ? 12 : 13)
        assert(travel.every(d => d >= 4 && d <= 6))
        assert(result.rounds[0].drop.moves.every(({ from, to }) =>
          id === 2 ? (from >> 3) === (to >> 3) : from % 8 === to % 8))
      }
    }
    game.hand[slot] = null
    game.board = result.board
    collected += result.rounds.reduce((n, r) => n + r.hit.cells.length, 0)
    if (collected < game.level.goal && !game.hand.some(Boolean)) {
      weave = weaveFor(id, weave.deal + 1)
      game.hand = nextHand(game.level, game.rng, weave.deal)
    }
    tutorial.advance(game.board, game.hand, weave)
  }
  assert.equal(guideTarget(id, directions.length), null)
  assert.equal(tutorial.target, null)
  assert(!tutorial.scripted)
  assert.equal(game.level.moves, directions.length)
  assert.equal(collected, game.level.goal)
  if (id <= 2) assert(game.board.every(c => c < 0))
}
// Row scissors and the yarn ball follow the same conservation rule as a placed piece.
for (const tool of [4, { center: 27 }]) {
  const { board } = startLevel(7)
  const result = resolve(board, tool)
  assert(result.rounds.length > 0)
  const removed = result.rounds.reduce((n, r) => n + r.hit.cells.length, 0)
  assert.equal(result.board.filter((c) => c >= 0).length + removed, board.filter((c) => c >= 0).length)
  assert(result.rounds.every((r) => r.drop.moves.every((m) => m.from >= 0 && m.from < 64)))
}
const { board: start, hand } = startLevel(7),
  { x, y, slot } = freeOpenings[7]
assert.equal(lines(start).count, 0)
assert(legal(start, hand[slot], x, y))
const openingPlan = planMove(start, hand[slot], x, y, weaveFor(7))
const b = openingPlan.board
assert.deepEqual(lines(b).cols, [5])
assert.deepEqual(lines(b).rows, [5])
const demo = resolveMove(openingPlan)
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
    const alt = resolveMove(planMove(start, p, i % 8, i >> 3, weaveFor(7)))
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
// Simulate fixed refresh intervals and the alternating 11/22ms delivery of a
// browser that already targets 60 FPS on a 90 Hz screen.
for (const hz of [60, 90, 120, 144]) {
  for (const fps of [30, 60]) {
    const clock = new FrameBudget()
    let pending = 0, frames = 0
    for (let i = 0; i < hz * 10; i++) {
      pending += 1000 / hz
      if (clock.due(pending, fps)) {
        pending = 0
        frames++
      }
    }
    assert(Math.abs(frames - fps * 10) <= 1, `${hz} Hz at ${fps} FPS gave ${frames} updates`)
  }
}
const budget = new FrameBudget()
assert(budget.due(22.22, 60))
assert(budget.due(11.11, 60))
assert(budget.due(64, 60))
budget.resetClock()
assert(!budget.due(8.33, 60))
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

// The two-piece bridge must require a setup even with the reflection.
const setup = startLevel(8)
const weave = weaveFor(8)
for (const p of setup.hand) {
  for (let cell = 0; cell < 64; cell++) {
    const x = cell % 8, y = cell >> 3
    if (legal(setup.board, p, x, y)) assert.equal(planMove(setup.board, p, x, y, weave).hit.count, 0)
  }
}

// Build the bridge with a pair of reflected vertical bars.
for (let i = 0; i < 2; i++) {
  const slot = i ? 2 : 0, cell = i ? 1 + 2 * 8 : 2 + 3 * 8
  const move = planMove(setup.board, setup.hand[slot], cell % 8, cell >> 3, weave)
  assert.equal(move.hit.count, i * 2)
  setup.hand[slot] = null
  setup.board = move.board
}
