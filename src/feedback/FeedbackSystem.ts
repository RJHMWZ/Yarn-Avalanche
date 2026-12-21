import { Config, clamp } from '../core/GameConfig'
import { G, layout, pic } from '../ui/Art'
import { cheer } from './ComboSystem'
import { AudioManager, SaveManager } from '../services/AudioManager'
import { praise } from './ClearEffects'
import { Round } from '../board/CascadeSystem'
class Particle {
  x = 0
  y = 0
  dx = 0
  dy = 0
  age = 0
  life = 0
  angle = 0
  spin = 0
  kind = 0
  size = 0
  color = 0
}
export class FeedbackSystem {
  pool = Array.from({ length: 155 }, () => new Particle())
  cursor = 0
  readonly notice = { text: '', age: 9999, offset: 0, chain: 1 }
  private voice = ''
  private particlesActive = false
  constructor(
    public audio: AudioManager,
    private save: SaveManager,
  ) {}
  get quality() {
    return this.save.data.quality
  }
  get reduced() {
    return this.save.data.reduced
  }
  dismissNotice() {
    this.notice.text = this.voice = ''
  }
  burst(x: number, y: number, c: number, count: number, kind: number) {
    this.particlesActive = true
    const cap = Config.quality[this.quality].particles
    const rnd = Math.random
    const amount = Math.min(
      cap,
      Math.ceil(
        count * (this.save.data.reduced ? 0.25 : this.quality === 0 ? 0.45 : this.quality === 1 ? 0.75 : 1),
      ),
    )
    for (let i = 0; i < amount; i++) {
      const p = this.pool[this.cursor++ % cap]
      p.kind = kind === 7 ? i % 8 : kind === 2 ? 3 + (i % 2) : i % 3
      p.x = x
      p.y = y
      p.life = (kind === 7 ? 760 : 305) * (rnd() * 0.7 + 0.7)
      p.age = 0
      p.color = kind === 7 ? i % 6 : c
      p.dx = (rnd() - 0.5) * (kind === 7 ? 1.25 : 0.51)
      p.dy = -rnd() * (kind === 7 ? 0.89 : 0.5)
      p.angle = rnd() * 6
      p.spin = (rnd() - 0.5) * 0.03
      p.size = 6 + rnd() * 11
    }
  }
  clear(r: Round, streak: number, last: boolean, hold = 0) {
    const word = cheer(r.hit.count, streak, r.reward.empty)
    const center = r.hit.cells.reduce((sum, i) => sum + (i >> 3), 0) / r.hit.cells.length
    const rows = r.hit.rows
    const distance = (y: number) => Math.min(...rows.map((row) => Math.abs(row * 82 + 41 - y)))
    const top = rows.length ? distance(96) >= distance(538) : center >= 3
    this.notice.text = (word || 'Yum') + '!'
    this.notice.chain = r.reward.chain
    this.notice.offset = r.reward.empty ? 308 : top ? 128 : 557
    this.notice.age = -(hold + (r.hit.cells.length === 64 ? 226 : hold ? 80 : 0))
    this.voice = last && word ? 'Cheer' + word : ''
    if (hold) this.audio.play('Tension')
  }
  draw(g: G, dt: number, dragging: boolean, showPraise = true) {
    const n = this.notice
    const prev = n.age
    n.age += dt
    if (n.text && prev <= 0 && n.age > 0) {
      if (this.voice) this.audio.play(this.voice)
      if (n.text === 'Perfect!' || n.text === 'Excellent!') {
        for (const x of [70, 680]) this.burst(x, layout.top + 478, 1, n.text === 'Perfect!' ? 29 : 15, 7)
      }
    }
    if (this.particlesActive) this.drawParticles(g, dt)
    if (dragging && n.age > 0) this.dismissNotice()
    if (showPraise && n.text && !dragging)
      praise(g, n.text, n.age, n.offset, n.chain, this.reduced, this.quality)
  }
  private drawParticles(g: G, dt: number) {
    this.particlesActive = false
    const drag = Math.exp(-0.002 * dt)
    // Draw textured confetti first and yarn strokes second to avoid a material switch per particle.
    for (let pass = 0; pass < 2; pass++)
      for (const p of this.pool) {
        if (p.age >= p.life) continue
        if ((p.kind >= 3 && p.kind <= 6) !== (pass === 0)) continue
        p.age += dt
        if (p.age < p.life) this.particlesActive = true
        p.dy += 0.0011 * dt
        p.dx *= drag
        p.x += p.dx * dt
        p.y += p.dy * dt
        p.angle += p.spin * dt
        const x = p.x,
          y = p.y,
          k = p.kind,
          c = Config.colors[p.color],
          a = clamp(1 - p.age / p.life),
          s = p.size * Math.sqrt(a)
        if (k === 3 || k === 4) {
          pic(g, k === 3 ? 'shine' : 'halo', x, y, s * 1.7, s * 1.7, a)
          continue
        }
        if (k === 5 || k === 6) {
          pic(g, k === 5 ? 'button' : 'ball' + p.color, x, y, s * 1.84, s * 1.84, a, k === 5 ? c : undefined)
          continue
        }
        const dx = s * Math.sin(p.angle) * 0.6,
          dy = s * Math.cos(p.angle) * 0.6
        g.drawLine(
          x - dx,
          y - dy,
          x + dx,
          y + dy,
          k === 0 ? '#fff7e6' : c,
          Math.max(0.25, s * a * (k === 0 ? 0.13 : k === 1 ? 0.23 : 0.52)),
        )
      }
  }
}
