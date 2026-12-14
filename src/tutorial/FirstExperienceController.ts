import { Config, clamp, ease, wave } from '../core/GameConfig'
import { G, layout, pic, slotX } from '../ui/Art'
export class FirstExperienceController {
  time = 0
  constructor(public enabled: boolean) {}
  draw(g: G, dt: number, reduced: boolean) {
    if (!this.enabled) return 0
    this.time += dt
    const x = 47 + 82 * Config.target.x,
      y = layout.top + 82 * Config.target.y
    const p = reduced ? 0 : wave((this.time % 1550) / 850)
    pic(g, 'halo', x + 82, y + 82, 250, 250, 0.23 + 0.2 * p, '#abffb5')
    for (let i = 0; i < 4; i++) {
      const cx = x + 41 + (i % 2) * 82,
        cy = y + 41 + (i >> 1) * 82
      pic(g, 'b2', cx, cy, 78, 78, 0.22 + 0.16 * p)
      for (let d = 7; d < 82; d += 16) {
        const h = y + (i >> 1) * 164,
          v = x + (i % 2) * 164,
          k = x + (i % 2) * 82 + d,
          l = y + (i >> 1) * 82 + d
        g.drawLine(k, h, k + 9, h, '#ffe481', 4)
        g.drawLine(v, l, v, l + 9, '#ffe481', 4)
      }
    }
    pic(g, 'shine', x + 164, y, 28 + p * 15)
    const t = (this.time - Config.anim.hint) % 6600
    if (t > 0 && t < 1720 && !reduced) {
      const f = ease((t - 220) / 1200),
        cy = layout.tray + (y + 82 - layout.tray) * f
      pic(g, 'hand', slotX(1) + 17, cy + 37, 82, 96, 0.83 * clamp(t / 160) * clamp((1720 - t) / 300))
    }
    return p
  }
}
