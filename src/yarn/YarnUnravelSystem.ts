import { burstAt } from '../feedback/YarnBurst'
import { cutAt, cutFabric, sweepEnd } from '../feedback/ScissorCut'
import { Round } from '../board/CascadeSystem'
import { G, X, Y, block, pic, crop } from '../ui/Art'
import { Config, clamp, wave } from '../core/GameConfig'
import { YarnSpool } from './YarnSpool'
import { YarnRibbon } from './YarnRibbon'
import { tension } from '../input/PlacementPreview'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
const a = Config.anim
export class YarnUnravelSystem {
  private destinations: number[]
  private age = 0
  private windingStarted = false
  private arrivals: number[] = []
  private delay(i: number) {
    if (this.snip) return cutAt(i)
    const center = this.round.center
    if (center != null) return burstAt + Math.hypot(X(i) - X(center), Y(i) - Y(center)) * 0.78
    const hit = this.round.hit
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
    this.duration = snip ? sweepEnd + 205 : Math.max(...cells.map((i) => this.delay(i))) + this.speed * a.tear
    for (const i of cells) {
      spools[this.destinations[i]].pending++
      this.arrivals[i] = this.delay(i) + a.fly + (7 - (i >> 3)) * 18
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
      if (!h && hit.cols.indexOf(i % 8) < 0 && (this.round.center == null || hit.cells.indexOf(i) < 0)) {
        const p = level > 1 ? wave((t - 95 - Math.hypot(x - 375, y - Y(32)) * 0.4) / 260) : 0
        block(g, c, x, y - 4 * p, 82 + p * level)
        continue
      }
      const delay = this.delay(i)
      const ms = (t - delay) / this.speed,
        p = clamp(ms / a.tear)
      if (ms < 0) {
        const d = 82 + 6 * clamp(t / this.hold)
        pic(g, 'halo', x, y, 150, 150, 0.9, '#ffe68c')
        block(g, c, x, y, d)
        continue
      }
      if (prev < delay) fx.burst(x, y, c, 2 + level, 0)
      // Unpick six staggered ribs from left to right or bottom to top.
      if (p < 1) {
        const key = 'b' + c
        for (let j = 0; j < 6; j++) {
          const lo = j / 6,
            hi = (j + 1) / 6,
            f = clamp(p + wave(p) * 0.074 * Math.sin(j * 3.5 + ms * 0.062))
          if (h) crop(g, key, x - 41, y - 41, 82, 82, f, lo, 1, hi)
          else crop(g, key, x - 41, y - 41, 82, 82, lo, 0, hi, 1 - f)
          const ox = h ? x - 41 + 82 * f : x - 34 + j * 13.6,
            oy = h ? y - 34 + j * 13.6 : y + 41 - 82 * f
          g.drawLine(ox, oy, h ? x - 41 + 82 * p : x, h ? y : y + 41 - 82 * p, Config.colors[c], 3)
        }
      }
    }
    if (this.round.center == null && t < this.hold) tension(thread, hit, t)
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
        fx.burst(spool.x, spool.threadY, spool.color, !wasFull && spool.full ? 9 : 2, 2)
        continue
      }
      active = true
      const delay = this.delay(i),
        ms = this.age - delay
      if (ms <= 0) continue
      const h = hit.rows.indexOf(i >> 3) >= 0
      const p = clamp(ms / (this.speed * a.tear))
      const u = ms / (arrival - delay)
      const x = X(i),
        y = Y(i)
      const bend = (h ? 1 : -1) * (100 + (i % 3) * 40) * (1 - 0.72 * u)
      const side = (375 - x) * 0.12 + Math.sin(ms * 0.007 + i) * 30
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
        hit.cells.length > 20 ? 7 : 11,
        ms,
        fx.quality,
        head * tail * (2 - tail) * tail,
        head,
      )
    }
    return active
  }
}
