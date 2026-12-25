import { G, crop, layout, pic, spoolX, textures } from '../ui/Art'
import type { TileBatch } from '../ui/TileBatch'
import { Config, clamp, back, wave, ease } from '../core/GameConfig'

// Each loop has a darker inside fold and a satin highlight along the upper seam.
const ribbonColors = [
  ['#fa4056', '#922034'],
  ['#ffbc22', '#aa510c'],
  ['#26cd83', '#066748'],
  ['#34adff', '#13569c'],
  ['#b076fa', '#602690'],
  ['#ff8725', '#b13412'],
]
const loop = [0, -3, 17, -16, 28, -21, 36, -21, 41, -17, 43, -9, 42, 5, 39, 12, 33, 15, 23, 14, 0, 6]
const fold = [4, 3, 27, 0, 36, 1, 39, 5, 36, 10, 29, 11, 18, 9]
const gleam = [9, -4, 23, -15, 32, -18, 37, -16, 38, -12, 31, -14, 24, -12]
const tail = [0, 0, 13, 2, 21, 19, 32, 29, 20, 28, 15, 39, 7, 27]
// Vary the thread opacity without pushing and popping the entire drawing state.
const wrapColors = Array.from({ length: 256 }, (_, i) => 'rgba(255,252,218,' + i / 255 + ')')

function tieBow(g: G, x: number, y: number, color: number, age: number, release = 0) {
  const [silk, shade] = ribbonColors[color]
  const pinch = back(age / 180)
  if (pinch <= 0) return
  const pop = wave((age - 170) / 300)
  g.save()
  g.translate(x, y - 17 - pop * 4 - release * 13)
  g.scale(pinch * (1 - release * release), pinch * (1 - release))
  for (const side of [-1, 1]) {
    const t = age - (side === 1 ? 55 : 0)
    const open = back((t - 85) / 340)
    const hang = back((t - 150) / 355)
    if (hang > 0) {
      g.save()
      g.scale(side * hang, hang)
      g.rotate(side * 0.26 * wave((t - 210) / 310))
      g.drawPoly(0, 0, tail, shade, '#fff0c9', 3)
      g.drawPoly(0, 0, [3, 3, 12, 5, 20, 20, 27, 27, 18, 25, 15, 33, 10, 24], silk)
      g.restore()
    }
    if (open > 0) {
      g.save()
      g.scale(side * open, open * (1 + 0.16 * pop))
      g.drawPoly(0, 2, loop, shade, '#793921', 3)
      g.drawPoly(0, 0, loop, silk, '#fff2ca', 3)
      g.drawPoly(0, 0, fold, shade)
      g.drawPoly(0, 0, gleam, '#ffefcf')
      g.restore()
    }
  }
  g.drawRoundRect(-10, -11, 20, 24, 7, 7, 7, 7, shade, '#fff2ca', 3)
  g.drawRoundRect(-7, -9, 14, 18, 5, 5, 5, 5, silk)
  g.drawLine(-4, -5, 3, -5, '#fff1cf', 3)
  g.restore()
  for (let j = 0; j < 6; j++) {
    const t = (age - 230 - 35 * j) / 395
    if (t <= 0 || t >= 1) continue
    const a = (j * Math.PI) / 3 + 0.34,
      r = 27 + ease(t) * 39
    pic(g, 'shine', x + Math.cos(a) * r, y - 10 + Math.sin(a) * r, 23 * wave(t), 29 * wave(t), 1, '#fff4ac')
  }
}
export class YarnSpool {
  angle = 0
  speed = 0
  wraps = 0
  pending = 0
  private fullAge = 0
  private wound = 0
  private thickness = 0
  flash = 0
  power = 0
  constructor(
    public color: number,
    readonly capacity: number,
  ) {}
  get full() {
    return this.wraps >= this.capacity
  }
  private settledWraps = -1
  invalidate() {
    this.settledWraps = -1
  }
  get x() {
    return spoolX(this.color) + this.speed * 3 * Math.sin(this.angle)
  }
  get y() {
    return layout.spool - this.flash * 5
  }
  get threadY() {
    return this.y + 18 - this.thickness * 36
  }
  wind(power: number, deposit = false) {
    this.power = Math.max(power, this.power)
    if (deposit && !this.full) {
      this.wraps++
      this.flash = 1
    }
  }
  beginUnwind() {
    this.wound = this.thickness = 1
    this.wraps = 0
  }
  unwind(progress: number) {
    this.thickness = this.wound * (1 - clamp(progress))
    if (progress < 1) this.wind(0.7)
    else this.wound = 0
  }
  draw(g: G, dt: number, reduced: boolean, finale = -1, lines?: TileBatch, highlights = g) {
    if (!lines) {
      if (this.settledWraps === this.wraps && !this.power && !this.wound && !this.flash && finale < 0) return
      g.clear()
    }
    this.invalidate()
    this.speed += (this.power - this.speed) * Math.min(1, dt / (this.power ? 55 : 175))
    this.power = 0
    this.angle += dt * 0.023 * this.speed
    this.flash = clamp(this.flash - dt / 215)
    if (!this.wound) {
      const target = this.full ? 1 : 0.78 * (this.wraps / this.capacity)
      this.thickness += (target - this.thickness) * (1 - Math.exp(-dt / 85))
      // Exponential easing has an infinite tail. Once positions are stable
      // below float precision, keep the finished coil and bow until the next wind.
      if (
        !lines &&
        finale < 0 &&
        !this.flash &&
        this.speed < 1e-10 &&
        Math.abs(target - this.thickness) < 1e-10 &&
        (!this.full || reduced || this.fullAge >= 800)
      )
        this.settledWraps = this.wraps
    }
    const x = this.x,
      y = this.y,
      k = this.speed * (reduced ? 0.12 : 1),
      key = 's' + this.color,
      fill = this.thickness,
      w = 33 + fill * 44 + this.flash * 3 + Math.cos(this.angle) * k,
      height = 12 + fill * 36
    pic(g, 'halo', x, y + 37, 105, 33, 0.53, '#743319')
    if (this.full) {
      this.fullAge += dt
      pic(g, 'halo', x, y, 119, 115, 0.86, Config.colors[this.color])
    } else this.fullAge = 0
    if (this.flash) pic(g, 'halo', x, y, 142, 145, this.flash, Config.colors[this.color])
    if (this.flash && !reduced) {
      const p = 1 - this.flash
      const size = 68 + 88 * ease(p)
      pic(g, 'hoop', x, y, size, size * 0.6, 0.72 * this.flash)
      pic(
        g,
        this.full ? 'sewButton' : 'creamThread',
        x + 24 * p,
        y - 36 - 22 * p,
        (this.full ? 48 : 23) * wave(p),
      )
    }
    // Keep the wooden rims fixed while the coil grows from the bottom.
    crop(g, key, x - 34, y - 41, 68, 82, 0, 0.85, 1, 1)
    pic(g, 'axle', x, y + 3.5, 24, 53)
    const band = this.threadY - y
    const scale = height / (0.85 - 0.28)
    crop(g, key, x - w / 2, y + band - scale * 0.28, w, scale, 0, 0.28, 1, 0.85)
    crop(g, key, x - 34, y - 41, 68, 82, 0, 0, 1, 0.24)
    if (k > 0.02) {
      // Advancing diagonal wraps convey rotation about the wooden spindle.
      for (let j = 0; j < 4; j++) {
        const f = (this.angle * 0.18 + j * 0.25) % 1
        const py = y + 30 - height * (0.16 + f * 0.68)
        const alpha = clamp(k * 0.38) * Math.sin(f * Math.PI)
        const dx = w * 0.388,
          y1 = py + height * 0.12,
          y2 = py - height * 0.14
        if (lines) lines.drawLine(x - dx, y1, x + dx, y2, '#fffcda', 2.4, alpha)
        else g.drawLine(x - dx, y1, x + dx, y2, wrapColors[Math.round(255 * alpha)], 2.4)
      }
      for (let i = 0; i < 3; i++) {
        const a = this.angle + i * 2.0944
        pic(
          highlights,
          'halo',
          x + Math.cos(a) * 29,
          y - 30 + Math.sin(a) * 7,
          13,
          7,
          clamp(k * 0.88),
          '#fff5be',
        )
        if (Math.sin(a) > 0)
          pic(
            highlights,
            'halo',
            x + Math.cos(a) * w * 0.35,
            y + 30 - height / 2,
            16,
            height,
            clamp(k * 0.45),
          )
      }
    }
    if (this.full) {
      const beat = reduced ? 0 : wave((finale - this.color * 66) / 270)
      tieBow(g, x, y - 10 * beat, this.color, reduced ? 900 : this.fullAge)
      if (beat > 0) {
        pic(g, 'halo', x, y - 18, 128, 118, beat * 0.75, '#ffdc5c')
        pic(g, 'shine', x + 25, y - 35 - 14 * beat, 51 * beat)
      }
    } else if (this.wound && this.thickness > 0.9 && !reduced)
      tieBow(highlights, x, y, this.color, 900, (1 - this.thickness) * 10)
  }
}

// All six coils turn together while knitting. Reuse their layers in paint order
// so the renderer can draw the 24 diagonal wraps in a single submission.
export function drawUnwinding(
  spools: YarnSpool[],
  layers: Laya.Sprite[],
  dt: number,
  reduced: boolean,
  lines: TileBatch,
) {
  for (const layer of layers) if (layer.graphics.cmds.length) layer.graphics.clear()
  for (const spool of spools) spool.draw(layers[0].graphics, dt, reduced, -1, lines, layers[2].graphics)
  lines.flush(layers[1].graphics, textures.solid)
}
