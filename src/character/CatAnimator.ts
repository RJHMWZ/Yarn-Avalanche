import { G, pic, crop, layout, pill } from '../ui/Art'
import { frames } from '../ui/Atlas'
import { KnittingSystem } from './KnittingSystem'
import { clamp, ease, wave } from '../core/GameConfig'
export type Mood =
  'Idle' | 'LookAtPiece' | 'Excited' | 'Happy' | 'Surprise' | 'Jump' | 'Purr' | 'Sad' | 'Celebrate'
export class CatAnimator {
  blink = 1100
  age = 0
  mood: Mood = 'Idle'
  look = 0
  time = 0
  react(m: Mood) {
    if (m !== this.mood) {
      this.mood = m
      this.age = 0
    }
  }
  draw(n: Laya.Sprite, dt: number, knit: KnittingSystem, sewing: boolean, reduced: boolean) {
    this.age += dt
    this.time += dt
    this.blink -= dt
    if (this.blink < -150) this.blink = 1800 + Math.random() * 3200
    const g = n.graphics,
      m = this.mood,
      t = this.time,
      k = reduced ? 0.18 : 1
    const happy = m === 'Purr' || m === 'Happy' || m === 'Celebrate',
      sad = m === 'Sad',
      big = m === 'Surprise' || m === 'Excited'
    const jump =
      m === 'Jump' || m === 'Celebrate' ? wave(this.age / 550) * 22 + wave((this.age - 550) / 370) * 10 : 0
    const breath = Math.sin(t * 0.003) * k
    n.pos(375, layout.head + 208 + 120 * (1 - ease(t / 580)) - jump * k + (sad ? 6 : 0))
    n.scale(0.72 + 0.006 * breath, 0.64 - 0.006 * breath + (big ? 0.011 : 0) - (jump * k) / 302)
    n.rotation = k * (sad ? -8 : happy ? Math.sin(t * 0.015) * 2.4 : breath * 1.4)
    n.pivot(164, 304)
    const tint = ['#ffffff', '#ffa3cd', '#a9e6ff', '#ffee9c'][knit.completed % 4]
    for (let i = 0; i < 2; i++) {
      const dir = i ? 1 : -1,
        x = 164 + dir * 170,
        y = 111 + (sewing ? dir * Math.sin(t * 0.035) * 34 : 0)
      for (let j = 0; j < 3; j++)
        g.drawLine(x - j * 2, y, 154, 267, ['#804022', '#c2793b', '#ffd695'][j], 15 - j * 5)
      g.drawCircle(x, y, 18, '#a7572b')
      g.drawCircle(x - 3, y - 5, 13, '#ffbf61')
    }
    const parts = ['left', 'right', 'body', 'tail', 'face']
    for (let i = 0; i < parts.length; i++) {
      const key = parts[i],
        f = frames[key],
        w = f[2],
        h = f[3],
        x = f[4],
        y = f[5] - (happy && i < 2 ? wave(this.age / 440) * Math.sin(t * 0.04) * 8 : 0)
      const u = i === 4 ? 1 : knit.fraction(i)
      const body = i === 2 || i === 3,
        hh = body ? h * 0.7 : h,
        yy = body ? y - 5 : y
      if (u < 1) pic(g, 'base' + key, x + w / 2, yy + hh / 2, w, hh, 0.93)
      if (u > 0) crop(g, key, x, yy, w, hh, 0, 1 - u, 1, 1, tint)
      if (u > 0 && u < 1 && sewing) {
        const edge = yy + hh * (1 - u)
        for (let j = 1; j < 9; j++) pic(g, 'shine', x + (w * j) / 10, edge + Math.sin(t * 0.025 + j) * 4, 12)
        const needle = x + w / 2 + Math.sin(t * 0.037) * w * 0.22
        g.drawLine(needle - 48, edge - 34, needle + 16, edge + 3, '#a05925', 6)
        g.drawLine(needle - 48, edge - 36, needle + 16, edge + 1, '#ffe18c', 3)
      }
    }
    const closed = this.blink < 0 || (happy && this.age < 410)
    for (const key of ['eyeL', 'eyeR']) {
      const f = frames[key],
        x = f[4] + 32,
        y = f[5] + 33
      g.drawCircle(x, y, 34, '#fdaf52')
      if (!closed) pic(g, key, x + this.look * 4, y + (sad ? 6 : 2), big ? 76 : 67, big ? 76 : 67)
      else g.drawCurves(x - 24, y + 8, [0, 0, 24, -32, 48, 0], '#512312', 8)
      if (sad)
        g.drawLine(x - 21, y - 40 + (x < 150 ? 10 : 0), x + 23, y - 40 + (x > 150 ? 10 : 0), '#8e3c13', 8)
    }
    if (happy || big) pic(g, 'heart', 311, 92 + breath * 6, 48 + wave(this.age / 380) * 18)
    if (sad) {
      g.drawCircle(158, 177, 25, '#ffe2b6')
      g.drawCurves(138, 190, [0, 0, 20, -25, 40, 0], '#612911', 6)
    }
  }
  bar(g: G, knit: KnittingSystem) {
    const y = layout.head + 207,
      u = clamp(knit.progress / knit.goal)
    pill(g, 222, y, 306, 28, '#9f6737')
    pill(g, 224, y + 2, 302, 23, '#ffeac4')
    pill(g, 226, y + 3, 20 + 278 * u, 20, '#33b998')
    pill(g, 228, y + 4, 16 + 278 * u, 10, '#83f4b8')
    pic(g, 'heart', 237 + 276 * u, y + 13, 42)
  }
}
