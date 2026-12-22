import { lessons, nextHand, startLevel } from '../src/core/Levels'
import { guideTarget } from '../src/tutorial/FirstExperienceController'
import { Random } from '../src/core/GameConfig'
import { shapes } from '../src/board/PieceGenerator'
import { legal, playable } from '../src/board/BoardModel'
import { shuffleRemaining, rescue } from '../src/board/Assists'
import { resolve, resolveMove, patchCells } from '../src/board/CascadeSystem'
import { planMove, weaveFor } from '../src/board/Weave'
import { weaveValue } from './weave-value'
import fs from 'node:fs'

// Four noisy policies without access to future hands or the solution table.
function run(id: number, skill: number, trial: number, tool = -1) {
  const game = startLevel(id),
    { level, rng } = game
  let { hand, board } = game
  let weave = weaveFor(id)
  const pick = new Random(id * 37991 + trial * 97187 + skill * 409)
  let yarn = 0,
    lines = 0,
    chains = 0,
    used = 0,
    blocked = false
  // Separate run with all available free moves used upfront, other tools excluded.
  const bonus =
    process.argv.includes('--free-moves') && id > lessons ? level.boosts[3] * (level.bonusMoves ?? 5) : 0
  let limit = level.moves + bonus + Number(tool === 3) * (level.bonusMoves ?? 5)
  let available = tool >= 0 && tool !== 3
  function play() {
    while (used < limit && yarn < level.goal) {
      // One intervention at half time, before choosing an otherwise legal placement.
      if (
        available &&
        tool !== 2 &&
        used >= Math.floor(level.moves / 2) &&
        used < level.moves &&
        playable(board, hand)
      ) {
        available = false
        if (tool === 0) hand = shuffleRemaining(board, hand, rng, level.weights) || hand
        else {
          let best = 0,
            pickCell = -1
          for (let i = 0; i < (tool === 1 ? 8 : 64); i++) {
            const count =
              tool === 1
                ? board.slice(i * 8, i * 8 + 8).filter((c) => c >= 0).length
                : patchCells(board, i).length
            if (count > best) {
              best = count
              pickCell = i
            }
          }
          if (best) {
            const change = resolve(board, tool === 1 ? pickCell : { center: pickCell }, weave)
            weave = change.weave
            board = change.board
            for (const round of change.rounds) yarn += round.hit.cells.length
            if (yarn >= level.goal) break
          }
        }
      }
      const hint = guideTarget(id, used)
      const count = Array(16).fill(0)
      board.forEach((v, i) => {
        if (v >= 0) {
          count[i % 8]++
          count[8 + (i >> 3)]++
        }
      })
      let best = -Infinity,
        slot = -1,
        cell = 0
      const careless = pick.next() < [0.15, 0.05, 0.015, 0][skill]
      for (let j = 0; j < 3; j++) {
        if (!hand[j]) continue
        const s = shapes[hand[j].shape]
        const row = Array(s.h).fill(0),
          col = Array(s.w).fill(0)
        for (const k of s.offsets) {
          row[k >> 3]++
          col[k % 8]++
        }
        for (let i = 0; i < 64; i++) {
          const x = i % 8,
            y = i >> 3
          if (hint && (j !== hint.slot || x !== hint.x || y !== hint.y)) continue
          if (!legal(board, hand[j], x, y)) continue
          let value = s.offsets.length * (1 + skill * 0.4) + y * 0.4
          value += weaveValue(weave, board, count, i, s.offsets) * (0.55 + skill * 0.15)
          for (let a = 0; a < s.w; a++) {
            const n = col[a] + count[x + a]
            value += n === 8 ? 85 : n * n * 0.05
          }
          for (let a = 0; a < s.h; a++) {
            const n = row[a] + count[8 + y + a]
            value += n === 8 ? 96 : n * n * 0.12
          }
          value = careless ? pick.next() : value + pick.next() * [39, 20, 10, 4][skill]
          if (value > best) {
            slot = j
            cell = i
            best = value
          }
        }
      }
      if (slot === -1) {
        blocked = true
        break
      }
      const result = resolveMove(planMove(board, hand[slot], cell % 8, cell >> 3, weave))
      // Undo the first non-clearing placement while the next turn is still playable.
      if (available && tool === 2 && !hint && !result.rounds.length && used + 1 < limit) {
        const next = hand.slice()
        next[slot] = null
        const saved = rng.seed
        const possible = playable(result.board, next.some(Boolean) ? next : nextHand(level, rng, weave.deal + 1))
        rng.seed = saved
        if (possible) {
          available = false
          continue
        }
      }
      used++
      board = result.board
      weave = result.weave
      hand[slot] = null
      chains += Math.max(0, result.rounds.length - 1)
      for (const r of result.rounds) {
        yarn += r.hit.cells.length
        lines += r.hit.count
      }
      if (!hand.some(Boolean)) {
        hand = nextHand(level, rng, weave.deal + 1)
        weave = weaveFor(id, weave.deal + 1)
      }
    }
  }
  play()
  const win = yarn >= level.goal
  const stats = [
    Number(win),
    win ? limit - used : 0,
    lines,
    chains,
    used,
    Number(blocked),
    Number(!win && !blocked),
    0,
  ]
  if (!win) {
    if (tool >= 0) return stats
    const revive = rescue(board, hand, limit - used)
    limit = used + revive.moves
    hand = revive.hand
    play()
    stats[7] = Number(yarn >= level.goal)
  }
  return stats
}
const full = process.argv.includes('--full')
const trials = full ? 1000 : 128
const csv = [
  'level,profile,trials,win_pct,moves_left_on_win,lines,cascades,moves,blocked_pct,out_of_moves_pct,revived_win_pct_of_all,estimated_play_s,with_revive_pct,shuffle_pct,snip_pct,undo_pct,moves_tool_pct,ball_pct',
]
for (let id = 1; id <= 50; id++)
  for (let skill = 0; skill < 4; skill++) {
    const sums = Array(8).fill(0)
    for (let t = 0; t < trials; t++) run(id, skill, 9000 + t).forEach((v, i) => (sums[i] += v))
    const avg = sums.map((v, i) =>
      i === 1 ? v / Math.max(sums[0], 1) : (v / trials) * (i === 0 || i >= 5 ? 100 : 1),
    )
    const tools = []
    if (full && skill === 1 && id > lessons)
      for (let tool = 0; tool < 5; tool++) {
        let wins = 0
        for (let j = 0; j < trials; j++) wins += run(id, skill, 9000 + j, tool)[0]
        tools.push(((100 * wins) / trials).toFixed(2))
      }
    csv.push(
      [
        id,
        ['novice', 'regular', 'skilled', 'expert'][skill],
        trials,
        ...avg.map((v) => v.toFixed(2)),
        (avg[4] * [3.5, 2.8, 2.3, 2][skill] + (avg[2] + avg[3]) * 0.42).toFixed(1),
        (avg[0] + avg[7]).toFixed(2),
        ...(tools.length ? tools : Array(5).fill('')),
      ].join(','),
    )
  }
fs.writeFileSync('temp/' + (process.argv[2] || 'balance') + '.csv', csv.join('\n'))
console.log(
  csv
    .filter((r) => r.includes('regular'))
    .map((r) => r.split(',')[3])
    .join(' '),
)
