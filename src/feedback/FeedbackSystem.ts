import { Config, clamp, back, wave } from '../core/GameConfig'
import { G, layout, label, pic } from '../ui/Art'
import { cheer } from './ComboSystem'
import { AudioManager, SaveManager } from '../services/AudioManager'
import { YarnRibbon } from '../yarn/YarnRibbon'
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
  private notice: Laya.Text
  private noticeAge = 9999
  private noticeY = 0
  private particlesActive = false
  constructor(
    parent: Laya.Sprite,
    public audio: AudioManager,
    private save: SaveManager,
  ) {
    this.notice = label(parent, 375, 0, 40, '#fff5bf', 740)
    this.notice.size(740, 160)
    this.notice.pivot(370, 80)
    this.notice.strokeColor = '#693024'
    this.notice.visible = false
  }
  get quality() {
    return this.save.data.quality
  }
  dismissNotice() {
    this.noticeAge = Config.feedback.pop
    this.level = 0
  }
  popup(msg: string, y: number, size = 40, color = '#fff7c3') {
    this.notice.text = msg
    this.notice.fontSize = size
    this.notice.stroke = 7
    this.notice.color = color
    this.noticeAge = 0
    this.noticeY = y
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
  clear(r: Round, streak: number, last: boolean) {
    const { level } = r.reward
    this.level = level
    this.age = 0
    const word = cheer(r.hit.count, streak, r.reward.empty)
    if (word) {
      if (last) this.audio.play('Cheer' + word)
      const colors = {
        Good: '#9fffe4',
        Great: '#ffeb86',
        Amazing: '#ffbde9',
        Excellent: '#ffcc65',
        Perfect: '#fff28a',
      }
      this.popup(word + '!', layout.top + 229, word.length > 7 ? 99 : 113, colors[word])
    } else {
      this.popup('Yum!', layout.top + 194, 88, '#fff3b8')
    }
    this.notice.stroke = 10
    if (level >= 2) for (const x of [66, 684]) this.burst(x, layout.top + 410, 1, level * 7, 7)
    this.audio.play('Tension')
  }
  draw(g: G, dt: number, ribbon: YarnRibbon) {
    this.age += dt
    const { level, age } = this
    this.noticeAge += dt
    const progress = clamp(this.noticeAge / Config.feedback.pop)
    const node = this.notice
    node.visible = progress < 1
    if (node.visible) {
      const motion = !this.save.data.reduced
      const k = motion ? 0.62 + 0.38 * back(progress * 5) : 1
      // Stretch upward, then settle with a soft sideways bounce.
      const stretch = motion ? Math.sin(progress * 20) * Math.exp(-progress * 6) : 0
      node.scale(k * (1 - stretch * 0.23), k * (1 + stretch * 0.32))
      node.rotation = -7 * stretch
      node.y = this.noticeY - (motion ? progress * 77 : 0)
      node.alpha = clamp((1 - progress) * 4)
    }
    if (level >= 2 && age < 475 && !this.save.data.reduced) {
      const u = age / 475
      const size = 35 + 370 * u
      for (let j = 0; j < 28; j += this.quality === 2 ? 1 : 2) {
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
      const sparkleSize = 19 * wave(f)
      for (let i = 0; i < 52; i += 3 - this.quality) {
        const s = (i * 52 + age * 1.5) % 2624,
          u = s % 656,
          j = (s / 656) | 0
        pic(
          g,
          'shine',
          j === 0 ? 47 + u : j === 1 ? 703 : j === 2 ? 703 - u : 47,
          layout.top + (j === 0 ? 0 : j === 1 ? u : j === 2 ? 656 : 656 - u),
          sparkleSize,
          sparkleSize,
          1,
          Config.colors[i % 6],
        )
      }
      if (level >= 4) {
        const head = clamp((f - 0.12) / 0.67)
        const tail = clamp((f - 0.48) / 0.52)
        ribbon.beginBatch()
        for (let c = 0; c < 6; c++) {
          const angle = (c * Math.PI) / 3 + f * 0.63
          const cx = 375,
            cy = layout.top + 328
          ribbon.thread(
            g,
            cx,
            cy,
            cx + 306 * Math.cos(angle),
            cy + 306 * Math.sin(angle),
            80,
            74 * Math.sin(angle),
            c,
            13,
            age,
            this.quality,
            tail,
            head,
          )
        }
        ribbon.endBatch(g)
      }
    }
    if (!this.particlesActive) return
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
