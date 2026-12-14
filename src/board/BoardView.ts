import { Round } from './CascadeSystem'
import { G, X, Y, layout, block, pic } from '../ui/Art'
import { Config, clamp, ease, wave } from '../core/GameConfig'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { Move } from './GravitySystem'
const a = Config.anim
export class DropView {
  slide = 0
  duration = 0
  moves: Move[]
  slow: number
  constructor(round: Round) {
    const { moves, feed } = round.drop
    this.moves = moves.concat(feed)
    this.slow = round.reward.level === 5 ? 1.35 : 1
    if (moves.some((m) => X(m.to) !== X(m.from))) this.slide = a.slide
    for (const m of this.moves) this.duration = Math.max(this.duration, this.land(m) + a.bounce)
  }
  private delay(m: Move) {
    return this.slide + a.hover + (m.to % 8) * 6 + (m.from < 0 ? a.feed : 0)
  }
  private land(m: Move) {
    return this.delay(m) + Math.sqrt((m.to >> 3) - (m.from >> 3)) * a.fall * this.slow
  }
  draw(g: G, t: number, prev: number, fx: FeedbackSystem) {
    for (const m of this.moves) {
      const { from, to, color } = m,
        x = X(to),
        d = (to >> 3) - (from >> 3),
        land = this.land(m),
        wait = this.delay(m)
      if (from < 0 && t < wait) {
        const z = clamp(t / 105),
          y = layout.top - 25
        const cx = x + (from < -8 ? 16 : -16)
        pic(g, 'halo', cx, y, 57, 57, z)
        block(g, color, cx, y, 30 * z, 30 * z)
        continue
      }
      if (!d) {
        block(g, color, X(from) + (x - X(from)) * ease(t / (this.slide || 1)), Y(to))
        continue
      }
      const u = clamp((t - wait) / (land - wait)),
        b = clamp((t - land) / a.bounce)
      const squash = wave(b * 2.4) * (0.09 + d * 0.015),
        stretch = u < 1 ? 0.083 * u : 0
      const k = 1 + stretch - squash + 0.035 * wave((b - 0.35) / 0.65)
      const sy = from < 0 ? layout.top - 25 : Y(from)
      const y = sy + (Y(to) - sy) * u * u - wave((b - 0.23) / 0.77) * (4 + d * 0.75) + (1 - k) * 40
      const size = from < 0 ? 30 + 52 * ease(u * 2) : 82
      block(g, color, X(from) + (x - X(from)) * ease(t / (this.slide || 1)), y, size / k, size * k)
      if (prev < land && t >= land) {
        fx.audio.play('Bounce')
        if (d >= 3) fx.burst(x, Y(to) + 25, color, 2, 0)
      }
    }
  }
}
