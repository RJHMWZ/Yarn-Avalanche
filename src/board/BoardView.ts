import { dropHeads, imp } from '../ui/ImpFaces'
import { Round } from './CascadeSystem'
import { G, X, Y, block } from '../ui/Art'
import { Config, clamp, ease, wave } from '../core/GameConfig'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { Move } from './GravitySystem'
const a = Config.anim
export class DropView {
  private faces: number[]
  slide = 0
  duration = 0
  moves: Move[]
  slow: number
  constructor(round: Round) {
    const { moves } = round.drop
    this.moves = moves
    this.faces = dropHeads(round)
    this.slow = round.reward.level === 5 ? 1.35 : 1
    if (moves.some((m) => X(m.to) !== X(m.from))) this.slide = a.slide
    for (const m of this.moves) this.duration = Math.max(this.duration, this.land(m) + a.bounce)
  }
  private delay(m: Move) {
    return this.slide + a.hover + (m.to % 8) * 6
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
      const face = this.faces.indexOf(to) >= 0
      const px = X(from) + (x - X(from)) * ease(t / (this.slide || 1))
      if (!d) {
        block(g, color, px, Y(to))
        if (face) imp(g, color, px, Y(to), 72)
        continue
      }
      const u = clamp((t - wait) / (land - wait)),
        b = clamp((t - land) / a.bounce)
      const squash = wave(b * 2.4) * (0.09 + d * 0.015),
        stretch = u < 1 ? 0.083 * u : 0
      const k = 1 + stretch - squash + 0.035 * wave((b - 0.35) / 0.65)
      const sy = Y(from)
      const y = sy + (Y(to) - sy) * u * u - wave((b - 0.23) / 0.77) * (4 + d * 0.75) + (1 - k) * 40
      const size = 82
      block(g, color, px, y, size / k, size * k)
      if (face) imp(g, color, px, y, 72 / k, u < 1 ? 4 : b < 1 ? 3 : 0, 72 * k)
      if (prev < land && t >= land) {
        fx.audio.play('Bounce')
        if (d >= 3) fx.burst(x, Y(to) + 25, color, 2, 0)
      }
    }
  }
}
