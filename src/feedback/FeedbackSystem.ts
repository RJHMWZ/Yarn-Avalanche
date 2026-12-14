import { Config, clamp, back, wave } from '../core/GameConfig'
import { G, layout, label, pic } from '../ui/Art'
import { AudioManager, SaveManager } from '../services/AudioManager'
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
  level = 0
  age = 9999
  pop: { node: Laya.Text; age: number; y: number }[] = []
  constructor(
    parent: Laya.Sprite,
    public audio: AudioManager,
    private save: SaveManager,
  ) {
    for (let i = 0; i < 4; i++) {
      const node = label(parent, 375, 0, 40, '#fff5bf', 740)
      node.stroke = 7
      node.strokeColor = '#693024'
      node.visible = false
      this.pop.push({ node, age: 9999, y: 0 })
    }
  }
  get quality() {
    return this.save.data.quality
  }
  popup(msg: string, y: number, size = 40, color = '#fff7c3') {
    const p = this.pop.reduce((a, b) => (a.age > b.age ? a : b))
    p.node.text = msg
    p.node.fontSize = size
    p.node.color = color
    p.age = 0
    p.y = y
  }
  burst(x: number, y: number, c: number, count: number, kind: number) {
    const cap = Config.quality[this.quality].particles
    const rnd = Math.random
    for (let i = 0; i < count * (this.save.data.reduced ? 0.25 : 1); i++) {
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
  clear(r: Round) {
    const { level, chain, points, empty } = r.reward
    this.level = level
    this.age = 0
    const name =
      chain > 1 && level < 5
        ? ['', '', 'On a roll!', 'Brilliant!', 'Fantastic!'][Math.min(4, chain)]
        : ['', '', 'Nice!', 'Amazing!', 'Fantastic!', 'YARN AVALANCHE!'][level]
    const n = r.hit.count,
      caption =
        (chain > 1 ? 'Chain ×' + chain + '  ' : '') +
        (n > 1 ? ['', '', 'Double!', 'Triple!'][n] || n + ' lines!' : '')
    const y = layout.top + 174
    if (name) this.popup(name, y, level === 5 ? 53 : 58)
    this.popup(
      (empty ? 'Board clear!  ' : caption ? caption + '  ' : '') + '+' + points,
      y + (name ? 68 : 0),
      40,
      '#ffffff',
    )
    if (level >= 2) for (const x of [66, 684]) this.burst(x, layout.top + 410, 1, level * 7, 7)
    this.audio.play('Tension')
  }
  draw(g: G, dt: number) {
    this.age += dt
    const { level, age } = this
    for (const p of this.pop) {
      p.age += dt
      const u = clamp(p.age / Config.feedback.pop)
      p.node.visible = u < 1
      if (u === 1) continue
      const k = 0.62 + 0.38 * back(u * 5)
      p.node.scale(k, k)
      p.node.y = p.y - u * 77
      p.node.alpha = clamp((1 - u) * 4)
    }
    if (level >= 2 && age < 475 && !this.save.data.reduced) {
      const u = age / 475
      const size = 35 + 370 * u
      for (let j = 0; j < 28; j++) {
        const rad = (j * Math.PI) / 14
        pic(
          g,
          'halo',
          375 + Math.sin(rad) * size,
          layout.top + 328 + Math.cos(rad) * size,
          level > 2 ? 110 : 72,
          level > 2 ? 110 : 72,
          0.43 * wave(u),
          '#ffe598',
        )
      }
    }
    if (level >= 2 && age < 690 && !this.save.data.reduced) {
      const f = age / 690
      for (let i = 0; i < 52; i++) {
        const s = (i * 52 + age * 1.5) % 2624,
          u = s % 656,
          j = (s / 656) | 0
        pic(
          g,
          'shine',
          [47 + u, 703, 703 - u, 47][j],
          layout.top + [0, u, 656, 656 - u][j],
          19 * wave(f),
          19 * wave(f),
          1,
          Config.colors[i % 6],
        )
      }
      if (level >= 4)
        for (let c = 0; c < 6; c++)
          for (let j = 0; j < 14; j++) {
            const a = c * 1.047 + f * 7 - j * 0.046,
              r = wave(f) * 285 - j * 5
            pic(
              g,
              'halo',
              375 + Math.cos(a) * r,
              layout.top + 328 + Math.sin(a) * r,
              27,
              27,
              (1 - j / 14) * wave(f),
              Config.colors[c],
            )
          }
    }
    for (const p of this.pool) {
      if (p.age >= p.life) continue
      p.age += dt
      p.dy += 0.0011 * dt
      p.dx *= Math.exp(-0.002 * dt)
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
      g.save()
      g.alpha(a)
      g.drawLine(
        x - dx,
        y - dy,
        x + dx,
        y + dy,
        k === 0 ? '#fff7e6' : c,
        Math.max(0.3, s * (k === 0 ? 0.13 : k === 1 ? 0.23 : 0.52)),
      )
      g.restore()
    }
  }
}
