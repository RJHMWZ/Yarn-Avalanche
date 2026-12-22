import { dropHeads, imp } from '../ui/ImpFaces'
import { Round } from './CascadeSystem'
import { G, X, Y, block } from '../ui/Art'
import { Config, clamp, ease, wave } from '../core/GameConfig'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { fallTrail, gravityLead, showFall } from '../feedback/GravityEffects'
import { Direction, Move } from './GravitySystem'
const a = Config.anim
export class DropView {
  private faces: number[]
  slide = 0
  duration = 0
  moves: Move[]
  private horizontal: boolean
  private sign: number
  readonly focus?: Direction
  readonly fallAt: number
  constructor(round: Round, private readonly slow = round.reward.level === 5 ? 1.35 : 1, teachGravity = false) {
    const { moves } = round.drop
    this.moves = moves
    this.horizontal = round.weave.direction === 'left' || round.weave.direction === 'right'
    this.sign = round.weave.direction === 'left' || round.weave.direction === 'up' ? -1 : 1
    this.faces = dropHeads(round)
    if (moves.some((m) => this.lane(m.to) !== this.lane(m.from))) this.slide = a.slide
    if (teachGravity && moves.some((m) => this.distance(m) > 0)) this.focus = round.weave.direction
    this.fallAt = this.slide + (this.focus ? gravityLead : 0)
    for (const m of this.moves) this.duration = Math.max(this.duration, this.land(m) + a.bounce)
    if (this.focus) this.duration += 90
  }
  private lane(i: number) {
    return this.horizontal ? i >> 3 : i % 8
  }
  private distance(m: Move) {
    return this.horizontal ? Math.abs((m.to % 8) - (m.from % 8)) : Math.abs((m.to >> 3) - (m.from >> 3))
  }
  private delay(m: Move) {
    return this.fallAt + a.hover + this.lane(m.to) * 6
  }
  private land(m: Move) {
    return this.delay(m) + Math.sqrt(this.distance(m)) * a.fall * this.slow
  }
  draw(g: G, t: number, prev: number, fx: FeedbackSystem, reduced: boolean) {
    const side = this.horizontal,
      sign = this.sign
    const slide = ease(t / (this.slide || 1))
    if (this.focus) showFall(g, this.focus, t - this.slide, this.duration - t, reduced)
    for (let i = 0; i < this.moves.length; i++) {
      const m = this.moves[i]
      const { from, to, color } = m,
        d = this.distance(m),
        land = this.land(m),
        wait = this.delay(m)
      const face = this.faces.indexOf(to) >= 0
      const u = d ? clamp((t - wait) / (land - wait)) : 1,
        b = d ? clamp((t - land) / a.bounce) : 1
      const squash = wave(b * 2.4) * (0.09 + d * 0.015),
        stretch = u < 1 ? 0.083 * u : 0
      const k = 1 + stretch - squash + 0.035 * wave((b - 0.35) / 0.65)
      const bounce = sign * ((1 - k) * 40 - wave((b - 0.23) / 0.77) * (4 + d * 0.75))
      const x = X(from) + (X(to) - X(from)) * (side ? u * u : slide) + (side ? bounce : 0)
      const y = Y(from) + (Y(to) - Y(from)) * (side ? slide : u * u) + (side ? 0 : bounce)
      const w = side ? k : 1 / k
      if (this.focus && !reduced && u > 0 && b < 1) {
        // GravitySystem emits each lane from the landing edge outwards.
        const next = this.moves[i + 1]
        if (!next || this.lane(next.to) !== this.lane(to))
          fallTrail(g, this.focus, x, y, d * u * u * 82, 1 - b)
      }
      block(g, color, x, y, 82 * w, 82 / w)
      if (face) imp(g, color, x, y, 72 * w, u < 1 ? 4 : b < 1 ? 3 : 0, 72 / w)
      if (d && prev < land && t >= land) {
        fx.audio.play('Bounce')
        if (d >= 3) fx.burst(X(to) + (side ? 25 * sign : 0), Y(to) + (side ? 0 : 25 * sign), color, 2, 0)
      }
    }
  }
}
