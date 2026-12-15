import { Config, clamp, wave } from '../core/GameConfig'
import { G, layout, pic, slotX } from '../ui/Art'
import { Piece, shapes } from '../board/PieceGenerator'
import { drawPiece, unit } from '../input/DragController'

export function guideTarget(level: number, step: number) {
  if (level === 2) {
    if (step === 0) return { slot: 0, x: 1, y: 4 }
    if (step === 1) return { slot: 2, x: 7, y: 6 }
  }
  if ((level === 1 || level === 3) && step === 0) return Config.target
  return null
}

export class FirstExperienceController {
  time = 0
  target: ReturnType<typeof guideTarget>
  constructor(readonly level: number) {
    this.setStep(0)
  }
  setStep(step: number) {
    this.time = 0
    this.target = guideTarget(this.level, step)
  }
  get scripted() {
    return this.level <= 2
  }
  draw(g: G, overlay: G, piece: Piece, dt: number, reduced: boolean, dragging: boolean) {
    if (!this.target || !piece) return 0
    this.time += dt
    const { slot, x, y } = this.target
    const shape = shapes[piece.shape]
    const left = 47 + 82 * x,
      top = layout.top + 82 * y
    const width = shape.w * 82,
      height = shape.h * 82
    const cx = left + width / 2,
      cy = top + height / 2
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.cos(this.time / 205)
    pic(g, 'halo', cx, cy, width + 76, height + 76, 0.28 + 0.27 * pulse, Config.colors[piece.color])
    for (const i of shape.offsets)
      pic(
        g,
        'b' + piece.color,
        left + 41 + 82 * (i % 8),
        top + 41 + 82 * (i >> 3),
        78,
        78,
        0.18 + 0.15 * pulse,
      )
    // Two rows of contrasting thread keep the seam visible over every yarn color.
    for (const side of [0, 1]) {
      for (const [color, size] of [
        ['#79421f', 7],
        ['#fff6aa', 4],
      ] as const) {
        for (let d = 5; d < width; d += 16)
          g.drawLine(left + d, top + side * height, left + d + 9, top + side * height, color, size)
        for (let d = 5; d < height; d += 16)
          g.drawLine(left + side * width, top + d, left + side * width, top + d + 9, color, size)
      }
    }
    pic(g, 'shine', left + width, top, 25 + pulse * 17)
    if (dragging) return 0
    const t = (this.time - Config.anim.hint) % 2550
    if (!reduced && t > 0 && t < 1980) {
      const u = clamp((t - 320) / 1160)
      const f = u * u * (3 - 2 * u)
      const px = slotX(slot) + (cx - slotX(slot)) * f
      const py = layout.tray + (cy - layout.tray) * f
      const alpha = clamp(t / 140) * clamp((1980 - t) / 340)
      if (f > 0) {
        overlay.save()
        overlay.alpha(alpha * 0.72)
        drawPiece(overlay, piece, px, py, unit(piece) + (82 - unit(piece)) * f, 0)
        overlay.restore()
      }
      pic(overlay, 'hand', px + 14, py + 34 + Config.anim.lift * f, 88, 103, alpha)
    }
    return 0.45 + 0.55 * pulse
  }
}
