import { G, layout, pic, spoolX } from '../ui/Art'
import { Config, clamp } from '../core/GameConfig'
export class YarnSpool {
  angle = 0
  speed = 0
  thickness = 0
  flash = 0
  power = 0
  constructor(public color: number) {}
  get x() {
    return spoolX(this.color) + this.speed * 3 * Math.sin(this.angle)
  }
  get y() {
    return layout.spool - this.flash * 5
  }
  wind(power: number, deposit = false) {
    this.power = Math.max(power, this.power)
    if (deposit) {
      this.thickness = clamp(this.thickness + 0.085)
      this.flash = 1
    }
  }
  draw(g: G, dt: number, reduced: boolean) {
    this.speed += (this.power - this.speed) * Math.min(1, dt / (this.power ? 55 : 175))
    this.power = 0
    this.angle += dt * 0.023 * this.speed
    this.flash = clamp(this.flash - dt / 215)
    this.thickness = clamp(this.thickness - dt / 5600)
    const x = this.x,
      y = this.y,
      k = this.speed * (reduced ? 0.12 : 1),
      w = 65 + this.thickness * 8 + this.flash * 7 + Math.cos(this.angle) * k * 3
    pic(g, 'halo', x, y + 37, 105, 33, 0.53, '#743319')
    if (this.flash) pic(g, 'halo', x, y, 142, 145, this.flash, Config.colors[this.color])
    pic(g, 's' + this.color, x, y, w, 82 + this.flash * 4)
    if (k > 0.02) {
      // Advancing diagonal wraps convey rotation about the wooden spindle.
      for (let j = 0; j < 4; j++) {
        const f = (this.angle * 0.18 + j * 0.25) % 1
        const py = y + 23 - f * 36
        g.save()
        g.alpha(clamp(k * 0.38) * Math.sin(f * Math.PI))
        g.drawLine(x - w * 0.388, py + 6, x + w * 0.388, py - 8, '#fffcda', 2.4)
        g.restore()
      }
      for (let i = 0; i < 3; i++) {
        const a = this.angle + i * 2.0944
        pic(g, 'halo', x + Math.cos(a) * 29, y - 30 + Math.sin(a) * 7, 13, 7, clamp(k * 0.88), '#fff5be')
        if (Math.sin(a) > 0) pic(g, 'halo', x + Math.cos(a) * 25, y + 4, 16, 62, clamp(k * 0.45))
      }
    }
  }
}
