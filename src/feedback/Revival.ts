import { back, clamp, ease, wave } from '../core/GameConfig'
import { G, crop, label, layout, pic, slotX, slotY } from '../ui/Art'
import { YarnRibbon } from '../yarn/YarnRibbon'
import type { Piece } from '../board/PieceGenerator'

const blend = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)
const colors = [0, 3, 4]
export const reviveTime = 1610
export const dealAt = 1270

// The score sheet, the loose balls and the flight destinations share the overlay's local coordinates.
export class Revival {
  private bonus: Laya.Text
  private ribbon = new YarnRibbon()
  constructor(
    private layer: Laya.Sprite,
    readonly extra: boolean,
    readonly refill: boolean,
    private origins: Laya.Point[],
  ) {
    if (extra) {
      this.bonus = label(layer, 375, 0, 72, '#fffbe1', 220)
      this.bonus.text = '+5'
      this.bonus.stroke = 8
      this.bonus.strokeColor = '#a12826'
      this.bonus.visible = false
    }
  }
  pending(t: number) {
    return this.extra ? 5 - clamp(1 + Math.floor((t - 1250) / 46), 0, 5) : 0
  }
  draw(t: number, hand: Piece[]) {
    const g = this.layer.graphics
    g.clear()
    this.ribbon.begin()
    const cy = layout.top + 320 - layout.mid
    const center = blend(708, cy, ease((t - 125) / 515))
    const fill = clamp((t - 255) / 420)
    const beat = wave((t - 650) / 195) + 0.76 * wave((t - 880) / 165)
    const fly = smooth(clamp((t - 1030) / 360))
    const x = 375 + (this.extra ? (layout.movesX - 375) * fly + 68 * wave(fly) : 0)
    const y = this.extra ? blend(center, layout.head + 176 - layout.mid, fly) : center
    const size = (219 + beat * 49) * (0.83 + 0.17 * back(fill)) * (1 - fly)
    if (t < 230) {
      const p = clamp(t / 230)
      pic(g, 'halo', 375, 948 - 239 * p, 390 - 200 * p, 170, 0.9 * wave(p), '#ffeca4')
      pic(g, 'shine', 375, 948 - 239 * p, 70 * wave(p))
    }
    if (t > 180 && t < 1290) this.rays(g, center, t)
    // The original three balls pull free and feed the active row of the heart.
    if (t >= 130 && fill < 1) {
      const u = clamp((t - 130) / 545),
        turn = smooth(u) * Math.PI * 1.08
      for (let i = 0; i < 3; i++) {
        const a = turn - i * 2.094 + 3.65
        const r = (158 + 82 * wave(u)) * (1 - ease((u - 0.76) / 0.24))
        const px = blend(this.origins[i].x, 375 + Math.cos(a) * r, ease(u * 2.55))
        const py = blend(this.origins[i].y, center + Math.sin(a) * r * 0.71, ease(u * 2.55))
        const d = 104 * (1 - fill ** 1.6)
        this.ribbon.thread(
          g,
          px,
          py,
          375 + (i - 1) * 47 * wave(fill),
          center + size * (0.5 - fill),
          48 * (i - 1),
          38 * Math.cos(a),
          colors[i],
          13,
          t,
          2,
        )
        this.ball(g, px, py, colors[i], d, turn * 2)
      }
    }
    if (size > 0 && fill > 0) {
      pic(g, 'halo', x, y, size * 2.15, size * 2, 0.78, '#ffcd46')
      crop(g, 'revive', x - size / 2, y - size / 2, size, size, 0, 1 - fill, 1, 1)
      if (fill < 1) {
        const edge = y + size * (0.5 - fill)
        pic(g, 'halo', x, edge, 218 * wave(fill), 50, 0.9, '#fff4b2')
        pic(g, 'shine', x + Math.sin(fill * 16) * 76 * wave(fill), edge, 49)
      }
    }
    if (this.bonus) {
      this.bonus.visible = t > 604 && fly < 1
      this.bonus.pos(x, y - size * 0.035)
      const k = (back((t - 604) / 165) * size) / 230
      this.bonus.scale(k, k)
    }
    if (this.extra && t > 1020) {
      const ty = layout.head + 176 - layout.mid
      for (let j = 0; j < 5; j++) {
        const p = clamp((t - 1020 - 46 * j) / 230)
        if (p > 0 && p < 1) {
          const bx = blend(375, layout.movesX, p) + wave(p) * (106 - 34 * j)
          const by = blend(cy, ty, p)
          pic(g, 'halo', bx, by, 95, 95, 0.78, '#ffdc69')
          pic(g, 'star', bx, by, 39)
        }
      }
      this.landing(g, layout.movesX, ty, t - 1250, 140)
    }
    if (this.refill && t > 960) {
      for (let i = 0; i < 3; i++) {
        const age = t - 960 - i * 80
        const p = clamp(age / (dealAt - 960))
        if (p > 0 && p < 1) {
          const bx = blend(375, slotX(i), ease(p)),
            by = blend(cy, slotY() - layout.mid, p * p)
          this.ribbon.thread(
            g,
            375,
            cy,
            bx,
            by,
            48,
            36 * (i - 1),
            hand[i].color,
            12,
            t,
            2,
            p * p,
            p < 0.2 ? p * 5 : 1,
          )
          this.ball(g, bx, by, hand[i].color, 62 * back(p * 4), p * 7)
        }
        this.landing(g, slotX(i), slotY() - layout.mid, age - (dealAt - 960), 88)
      }
    }
  }
  private ball(g: G, x: number, y: number, c: number, d: number, angle: number) {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    pic(g, 'ball' + c, 0, 0, d)
    g.restore()
  }
  private rays(g: G, y: number, t: number) {
    const p = clamp((t - 485) / 805),
      glow = wave(p)
    pic(g, 'halo', 375, y, 650, 650, glow, '#ffac47')
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12 + t * 0.00056
      const r = 98 + (j % 2 ? 110 : 165) * ease(p)
      const x = 375 + r * Math.cos(a),
        dy = y + r * Math.sin(a)
      const size = glow * (j % 3 ? 23 : 42)
      if (j % 2 === 0 && glow > 0.01) {
        g.save()
        g.alpha(glow * 0.34)
        g.translate(375, y)
        g.rotate(a)
        g.drawPoly(0, 0, [50, 0, r, -13, r + 20, 0, r, 13], '#ffe597')
        g.restore()
      }
      pic(g, j % 3 ? 'shine' : 'star', x, dy, size)
    }
  }
  private landing(g: G, x: number, y: number, age: number, r: number) {
    if (age <= 0 || age >= 350) return
    const p = age / 350,
      k = wave(p)
    pic(g, 'halo', x, y, r * 2.4, r * 1.4, 0.53 * k, '#ffe586')
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5
      pic(g, 'shine', x + r * ease(p) * Math.cos(a), y + 68 * ease(p) * Math.sin(a), 33 * k)
    }
  }
}
