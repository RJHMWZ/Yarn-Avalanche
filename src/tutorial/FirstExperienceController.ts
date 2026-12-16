import { Config, clamp, wave } from '../core/GameConfig'
import { G, layout, pic, slotX, X, Y } from '../ui/Art'
import { Board, legal, lines, place } from '../board/BoardModel'
import { Piece, shapes } from '../board/PieceGenerator'
import { drawPiece, unit } from '../input/DragController'

export function guideTarget(level: number, step: number) {
  if (level === 2) {
    if (step === 0) return { slot: 0, x: 1, y: 4 }
    if (step === 1) return { slot: 2, x: 7, y: 5 }
  }
  if ((level === 1 || level === 3) && step === 0) return Config.target
  return null
}

export class FirstExperienceController {
  private suggestion: { slot: number; cell: number }
  private idle = 0
  resetIdle() {
    this.idle = 0
    this.suggestion = null
  }
  suggest(g: G, board: Board, hand: Piece[], dt: number) {
    this.idle += dt
    const delay = this.level <= 5 ? 4200 : 7200
    if (this.idle < delay) return
    if (!this.suggestion) {
      let best = -1
      hand.forEach((piece, slot) => {
        if (!piece) return
        for (let cell = 0; cell < 64; cell++) {
          const x = cell % 8,
            y = cell >> 3
          if (!legal(board, piece, x, y)) continue
          const value =
            lines(place(board, piece, x, y)).cells.length * 100 + shapes[piece.shape].offsets.length * 8 + y
          if (value > best) {
            best = value
            this.suggestion = { slot, cell }
          }
        }
      })
    }
    if (!this.suggestion) return
    const { slot, cell } = this.suggestion
    const p = hand[slot]
    const phase = (this.idle - delay) % 4400
    if (!p || phase > 1800) return
    const pulse = Math.sin((Math.PI * phase) / 1800) ** 2
    pic(g, 'halo', slotX(slot), layout.tray, 246, 218, pulse, '#ffde79')
    for (const offset of shapes[p.shape].offsets) {
      pic(g, 'b' + p.color, X(cell + offset), Y(cell + offset), 78, 78, 0.47 * pulse)
      pic(g, 'shine', X(cell + offset) - 28, Y(cell + offset) - 28, 22 * pulse)
    }
  }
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
    const t = (this.time - (this.level === 1 ? 90 : Config.anim.hint)) % 2330
    if (!reduced && t > 0 && t < 1980) {
      const u = clamp((t - 245) / 1030)
      const f = u * u * (3 - 2 * u)
      const px = slotX(slot) + (cx - slotX(slot)) * f
      // A dashed trail follows the gesture and disappears before the hand lifts.
      if (this.level < 3 && f > 0 && f < 1) {
        for (let j = 1; j <= 7; j++) {
          const u = f - j * 0.046
          if (u <= 0) break
          const x = slotX(slot) + (cx - slotX(slot)) * u,
            y = layout.tray + (cy - layout.tray) * u
          overlay.drawLine(x, y, x + (cx - slotX(slot)) * 0.021, y + (cy - layout.tray) * 0.021, '#ffeab1', 5)
        }
      }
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
