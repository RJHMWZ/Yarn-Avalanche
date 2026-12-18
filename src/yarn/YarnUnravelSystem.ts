import { heads, imp } from '../ui/ImpFaces'
import { burstAt } from '../feedback/YarnBurst'
import { cutAt, cutFabric, sweepEnd } from '../feedback/ScissorCut'
import { Round } from '../board/CascadeSystem'
import { G, X, Y, block, pic, crop } from '../ui/Art'
import { Config, clamp, wave } from '../core/GameConfig'
import { YarnSpool } from './YarnSpool'
import { YarnRibbon } from './YarnRibbon'
import { tension } from '../input/PlacementPreview'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { clearWave, lightSeams } from '../feedback/ClearEffects'
const a = Config.anim
export class YarnUnravelSystem {
  private destinations: number[]
  private age = 0
  private windingStarted = false
  private arrivals: number[] = []
  private finale = -1
  private delays: number[] = []
  private strandRank: number[] = []
  private delay(i: number) {
    if (this.snip) return cutAt(i)
    const center = this.round.center
    if (center != null) return burstAt + Math.hypot(X(i) - X(center), Y(i) - Y(center)) * 0.78
    const hit = this.round.hit
    for (const n of this.round.triggers) {
      if (n.targets.indexOf(i) >= 0) return this.hold + Math.hypot(X(i) - X(n.cell), Y(i) - Y(n.cell)) * 0.42
    }
    if (hit.cells.length < 64 && hit.rows.length && hit.cols.length) {
      const distance =
        hit.rows.indexOf(i >> 3) >= 0
          ? Math.min(...hit.cols.map((col) => Math.abs((i % 8) - col)))
          : Math.min(...hit.rows.map((row) => Math.abs((i >> 3) - row)))
      return this.hold + distance * a.step * this.speed
    }
    const order =
      hit.cells.length === 64
        ? Math.hypot((i % 8) - 3.5, (i >> 3) - 3.5) * 3.8
        : hit.rows.indexOf(i >> 3) >= 0
          ? i % 8
          : 7 - (i >> 3)
    return this.hold + order * a.step * this.speed
  }
  speed: number
  hold: number
  duration: number
  constructor(
    public round: Round,
    first: boolean,
    spools: YarnSpool[],
    readonly snip = false,
    final = false,
  ) {
    // Reserve matching colors first, then route surplus to the largest gaps.
    const space = spools.map((s) => Math.max(0, s.capacity - s.wraps - s.pending))
    this.destinations = round.board.slice()
    const surplus = []
    for (const i of round.hit.cells) {
      const c = round.board[i]
      if (space[c]) space[c]--
      else surplus.push(i)
    }
    for (const i of surplus) {
      const c = space.indexOf(Math.max(...space))
      if (!space[c]) break
      this.destinations[i] = c
      space[c]--
    }
    this.speed = first ? 1.09 : 1 - 0.055 * Math.max(0, round.reward.level - 2)
    this.hold = round.center != null ? burstAt : snip ? cutAt(0) : a.hold + (round.reward.level >= 4 ? 65 : 0)
    const cells = round.hit.cells
    let latest = 0
    for (const i of cells) {
      const delay = (this.delays[i] = this.delay(i))
      latest = Math.max(latest, delay)
      spools[this.destinations[i]].pending++
      this.arrivals[i] = delay + a.fly + (7 - (i >> 3)) * 18
      if (final && (this.finale < 0 || this.arrivals[i] > this.arrivals[this.finale])) this.finale = i
    }
    this.duration = snip ? sweepEnd + 205 : latest + this.speed * a.tear
    if (final) this.arrivals[this.finale] += 110
    // Bundle dense flights by destination. Keep one strand per colour ahead of the others
    // and favour the matching wool. Every cell still winds on its original frame.
    if (cells.length > 20) {
      for (const s of spools) {
        const priority = (i: number) =>
          (round.board[i] === s.color ? 0 : 1000) + Math.abs(X(i) - s.x) + this.delays[i] * 0.4
        const strands = cells.filter((i) => this.destinations[i] === s.color)
        strands.sort((a, b) => priority(a) - priority(b))
        strands.forEach((i, j) => (this.strandRank[i] = j))
      }
    }
  }
  draw(g: G, thread: G, t: number, prev: number, fx: FeedbackSystem) {
    if (this.snip) return cutFabric(g, this.round, t, prev, fx)
    const { board, hit, reward } = this.round
    const level = reward.level
    for (let i = 0; i < 64; i++) {
      const c = board[i]
      if (c < 0) continue
      const x = X(i),
        y = Y(i),
        h = hit.rows.indexOf(i >> 3) >= 0
      if (this.delays[i] === undefined) {
        block(g, c, x, y)
        if (heads(board).indexOf(i) >= 0) imp(thread, c, x, y, 72)
        continue
      }
      const delay = this.delays[i]
      const ms = (t - delay) / this.speed,
        p = clamp(ms / a.tear)
      if (ms < 0) {
        const pull = hit.cells.length === 64 && !fx.reduced ? wave(t / this.hold) * 0.048 : 0
        const d = 82 + 6 * clamp(t / this.hold) - 82 * pull
        if (ms > -130) pic(g, 'halo', x, y, 150, 150, 0.9, '#ffe68c')
        block(g, c, x + (375 - x) * pull, y + (Y(24) + 41 - y) * pull, d)
        if (heads(board).indexOf(i) >= 0)
          imp(thread, c, x + (375 - x) * pull, y + (Y(24) + 41 - y) * pull, d, ms < -60 ? 4 : 3)
        continue
      }
      if (prev < delay && (hit.cells.length <= 20 || (i + (i >> 3)) % 2 === 0))
        fx.burst(x, y, c, hit.cells.length > 20 ? 2 : 2 + level, 0)
      // Unpick staggered ribs from left to right or bottom to top.
      if (p < 1) {
        const key = 'b' + c
        const ribs = hit.cells.length > 20 ? 2 + Math.min(1, fx.quality) : 4 + fx.quality
        for (let j = 0; j < ribs; j++) {
          const lo = j / ribs,
            hi = (j + 1) / ribs,
            f = clamp(p + wave(p) * 0.074 * Math.sin(j * 3.5 + ms * 0.062))
          if (h) crop(g, key, x - 41, y - 41, 82, 82, f, lo, 1, hi)
          else crop(g, key, x - 41, y - 41, 82, 82, lo, 0, hi, 1 - f)
          const offset = 82 * ((lo + hi) / 2 - 0.5)
          const ox = h ? x - 41 + 82 * f : x + offset,
            oy = h ? y + offset : y + 41 - 82 * f
          if (fx.quality > 0 && hit.cells.length <= 20 && (j & 1) === 0) {
            const curl = wave(p) * (10 + 5 * Math.sin(i + j + ms * 0.03))
            thread.drawLine(
              ox,
              oy,
              ox + (h ? -curl : curl * 0.4),
              oy + (h ? curl * 0.4 : curl),
              '#fff0cf',
              1.6,
            )
          }
          thread.drawLine(ox, oy, h ? x - 41 + 82 * p : x, h ? y : y + 41 - 82 * p, Config.colors[c], 3)
        }
      }
    }
    if (this.round.center == null && t < this.hold) tension(thread, hit, t)
    if (this.round.center == null) {
      lightSeams(thread, this.round, this.delays, t, this.speed, fx.quality, fx.reduced)
    }
  }

  // Flights outlive the tile animation and can overlap later cascades and moves.
  fly(g: G, dt: number, spools: YarnSpool[], ribbon: YarnRibbon, fx: FeedbackSystem) {
    const { board, hit } = this.round
    const prev = this.age
    this.age += dt
    let active = false
    for (const i of hit.cells) {
      const arrival = this.arrivals[i]
      if (prev >= arrival) continue
      const spool = spools[this.destinations[i]]
      if (this.age >= arrival) {
        if (!this.windingStarted) {
          this.windingStarted = true
          fx.audio.play('Winding')
        }
        spool.pending--
        const wasFull = spool.full
        spool.wind(1.5, true)
        if (i === this.finale) {
          fx.audio.play('Spool')
          fx.burst(spool.x, spool.threadY, 1, 16, 2)
        } else if (!wasFull && spool.full) fx.audio.play('Bow')
        fx.burst(spool.x, spool.threadY, spool.color, !wasFull && spool.full ? 9 : 2, 2)
        continue
      }
      active = true
      const delay = this.delays[i],
        ms = this.age - delay
      if (ms <= 0) continue
      const dense = hit.cells.length > 20
      if (dense && i !== this.finale && this.strandRank[i] >= (fx.reduced ? 1 : 2 + fx.quality)) continue
      const h = hit.rows.indexOf(i >> 3) >= 0
      const p = clamp(ms / (this.speed * a.tear))
      const u = ms / (arrival - delay)
      const x = X(i),
        y = Y(i)
      const bend = dense ? (spool.x - 375) * 0.32 : (h ? 1 : -1) * (100 + (i % 3) * 40) * (1 - 0.72 * u)
      const side = dense
        ? (spool.x - 375) * 0.23 + Math.sin(ms * 0.008 + spool.color) * 28
        : (375 - x) * 0.12 + Math.sin(ms * 0.007 + i) * 30
      if (u > 0.65) spool.wind(0.55 + u)
      // Keep a visible strand behind the leading tip until it reaches the spool.
      const head = u * (1.5 - 0.5 * u)
      const tail = clamp((u - 0.19) / 0.81)
      ribbon.thread(
        g,
        this.snip ? x : h ? x - 41 + 82 * p : x,
        h ? y : y + 41 - 82 * p,
        spool.x,
        spool.threadY,
        bend,
        side,
        board[i],
        i === this.finale ? 19 : dense && this.strandRank[i] === 0 ? 16 : 13,
        ms,
        fx.quality,
        head * tail * (2 - tail) * tail,
        head,
        i === this.finale,
      )
    }
    return active
  }

  drawWave(g: G, fx: FeedbackSystem) {
    if (!fx.reduced && this.round.hit.cells.length === 64)
      clearWave(g, this.age - this.hold, this.speed, fx.quality)
  }
}
