import { Config, clamp, wave } from '../core/GameConfig'
import { G, crop, layout, pic, slotX, slotY, X, Y } from '../ui/Art'
import { Board, legal } from '../board/BoardModel'
import { Plan, planMove, Weave } from '../board/Weave'
import { Piece, shapes } from '../board/PieceGenerator'
import { drawPiece, unit } from '../input/DragController'

// Guaranteed openings from Levels.ts. Use the same move for the hand, the input gate and the solver.
const lessons: Record<number, { slot: number; x: number; y: number }> = {
  5: { slot: 1, x: 1, y: 3 },
  9: { slot: 0, x: 1, y: 5 },
  10: { slot: 0, x: 4, y: 6 },
  11: { slot: 0, x: 1, y: 3 },
  13: { slot: 0, x: 1, y: 2 },
  15: { slot: 0, x: 3, y: 5 },
  20: { slot: 1, x: 3, y: 4 },
  25: { slot: 0, x: 3, y: 5 },
  30: { slot: 1, x: 2, y: 2 },
  35: { slot: 0, x: 3, y: 5 },
  40: { slot: 1, x: 3, y: 1 },
  45: { slot: 0, x: 3, y: 5 },
  50: { slot: 1, x: 3, y: 4 },
}

export function guideTarget(level: number, step: number) {
  if (level === 2) {
    if (step === 0) return { slot: 0, x: 1, y: 4 }
    if (step === 1) return { slot: 2, x: 7, y: 5 }
  }
  if ((level === 1 || level === 3) && step === 0) return Config.target
  if (step === 0 && lessons[level]) return lessons[level]
  return null
}

export class FirstExperienceController {
  private suggestion: { slot: number; cell: number; echoes: number[] }
  private idle = 0
  resetIdle() {
    this.idle = 0
    this.suggestion = null
  }
  suggest(g: G, board: Board, hand: Piece[], dt: number, weave: Weave) {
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
          const plan = planMove(board, piece, x, y, weave)
          const value =
            plan.hit.cells.length * 100 +
            (shapes[piece.shape].offsets.length + plan.echoes.length) * 8 +
            y +
            (plan.triggers.length && !weave.deal ? 800 : 0)
          if (value > best) {
            best = value
            this.suggestion = { slot, cell, echoes: plan.echoes }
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
    pic(g, 'halo', slotX(slot), slotY(), 246, 218, pulse, '#ffde79')
    for (const i of this.suggestion.echoes) {
      pic(g, 'b' + p.color, X(i), Y(i), 78, 78, 0.52 * pulse)
      pic(g, 'halo', X(i), Y(i), 106, 106, 0.65 * pulse, '#6cfaff')
    }
    for (const offset of shapes[p.shape].offsets) {
      pic(g, 'b' + p.color, X(cell + offset), Y(cell + offset), 78, 78, 0.47 * pulse)
      pic(g, 'shine', X(cell + offset) - 28, Y(cell + offset) - 28, 22 * pulse)
    }
  }
  time = 0
  lesson: Plan = null
  demonstration: Plan = null
  target: ReturnType<typeof guideTarget>
  constructor(
    readonly level: number,
    board: Board,
    hand: Piece[],
    weave: Weave,
  ) {
    this.setStep(0)
    if (lessons[level]) {
      const { slot, x, y } = this.target
      const p = hand[slot]
      // A custom opening must never leave the player locked to an impossible move.
      if (p && legal(board, p, x, y)) this.lesson = planMove(board, p, x, y, weave)
      else this.setStep(-1)
    }
  }
  setStep(step: number) {
    this.resetGesture()
    this.lesson = null
    this.target = guideTarget(this.level, step)
  }
  resetGesture() {
    this.time = 0
    this.demonstration = null
  }
  get scripted() {
    return this.level <= 2 || !!this.lesson
  }
  private showLesson(
    g: G,
    overlay: G,
    piece: Piece,
    cx: number,
    cy: number,
    pulse: number,
    reduced: boolean,
    dragging: boolean,
  ) {
    const { slot } = this.target
    const sx = slotX(slot),
      sy = slotY()
    const t = reduced ? 0 : this.time % 2680
    const u = clamp((t - 410) / 1000),
      f = u * u * (3 - 2 * u)
    const arrived = !dragging && (reduced || (t >= 1370 && t < 2400))
    this.demonstration = arrived ? this.lesson : null
    // Keep the frame, the goal and the pause button readable. The board alone recedes.
    g.drawRoundRect(47, layout.top, 656, 656, 18, 18, 18, 18, dragging ? '#0d072a55' : '#0d072a91')
    if (arrived) {
      for (const i of this.lesson.hit.cells) {
        pic(g, 'halo', X(i), Y(i), 99, 99, 0.46, '#ffdb66')
        pic(g, 'shine', X(i) - 23, Y(i) - 23, 15 + pulse * 12)
      }
      const { direction, spinning } = this.lesson.weave
      if (direction !== 'down') {
        // Show where the remaining fabric travels after the indicated clear.
        g.save()
        g.translate(375, layout.top + 328)
        if (direction === 'left') g.rotate(-Math.PI / 2)
        const flow = reduced ? 0.5 : clamp((t - 1370) / 900)
        for (const side of [-1, 1]) {
          const x = side * 245,
            y = 168 - flow * 340
          pic(g, 'halo', x, y, 93, 180, 0.7, '#11faff')
          for (let j = -1; j <= 1; j++) pic(g, 'chevron', x, y + j * 34, 63, 42, 0.85 - j * 0.13)
        }
        if (spinning) {
          // The next tray turns gravity clockwise. Trace the turn along the top-right corner.
          for (let j = 0; j < 10; j++) {
            const a = (j * Math.PI) / 20
            g.drawCircle(279 * Math.sin(a), -279 * Math.cos(a), 4, '#a2ffff')
          }
          g.rotate((flow * Math.PI) / 2)
          g.translate(0, -279)
          g.rotate(Math.PI / 2)
          pic(g, 'halo', 0, 0, 95, 100, 0.88, '#57ffff')
          pic(g, 'chevron', 0, 0, 52, 35)
          pic(g, 'chevron', 0, 25, 43, 29)
        }
        g.restore()
      }
    }
    if (dragging) return
    const w = 211,
      h = (132 * layout.trayHeight) / 196
    g.drawRoundRect(sx - w / 2, sy - h / 2, w, h, 34, 34, 34, 34, null, '#ff9e22', 8)
    g.drawRoundRect(sx - w / 2, sy - h / 2, w, h, 34, 34, 34, 34, null, '#fff6a2', 4)
    const dx = cx - sx,
      dy = cy - sy,
      distance = Math.hypot(dx, dy)
    const angle = Math.atan2(dx, -dy)
    // The path leads to the piece centre. The finger finishes below it just like an actual drag.
    g.save()
    g.translate(sx, sy)
    g.rotate(angle)
    for (let d = 88; d < distance - 50; d += 24) {
      const r = 4 + 2 * Math.sin(d / 43 - t / 115)
      g.drawCircle(0, -d, r + 2, '#512152')
      g.drawCircle(0, -d, r, '#fff4ac')
    }
    const tip = distance * (0.43 + 0.11 * pulse)
    pic(g, 'chevron', 0, -tip, 44, 29)
    pic(g, 'chevron', 0, -tip + 23, 37, 25)
    g.restore()
    const px = sx + dx * f,
      py = sy + dy * f
    if (f > 0 && t < 2350) {
      const size = unit(piece) + (82 - unit(piece)) * f
      overlay.save()
      overlay.alpha(0.85 * clamp((2350 - t) / 280))
      drawPiece(overlay, piece, px, py, size, 0)
      overlay.restore()
    }
    const tap = reduced ? 0 : wave(t / 395)
    if (tap > 0.01) overlay.drawCircle(sx, sy, 22 + tap * 35, null, '#fff5b0', 6)
    const scale = 1 - tap * 0.18
    const alpha = reduced ? 1 : clamp(t / 105) * clamp((2210 - t) / 260)
    pic(overlay, 'hand', px + 18, py + 41 + Config.anim.lift * f, 106 * scale, 124 * scale, alpha)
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
    if (this.lesson) this.showLesson(g, overlay, piece, cx, cy, pulse, reduced, dragging)
    if (this.level === 1) {
      // Trace the four corners of the first hole, keeping the lesson hand above the light.
      const t = reduced ? 0 : this.time * 0.004
      for (let j = 0; j < 4; j++) {
        const x = left + (j === 1 || j === 2 ? width : 0),
          y = top + (j >= 2 ? height : 0)
        const s = 36 + 19 * Math.cos(t - (j * Math.PI) / 2)
        pic(g, 'flare', x, y, s)
      }
      g.drawRoundRect(left, top, width, height, 9, 9, 9, 9, null, '#ffbc25', 5)
    }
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
    // Crop the stitch strip without stretching the spacing for different shapes.
    crop(g, 'guide', left, top - 4, 656, 8, 0, 0, width / 656, 1)
    crop(g, 'guide', left, top + height - 4, 656, 8, 0, 0, width / 656, 1)
    g.save()
    g.translate(left, top)
    g.rotate(Math.PI / 2)
    crop(g, 'guide', 0, -4, 656, 8, 0, 0, height / 656, 1)
    crop(g, 'guide', 0, -width - 4, 656, 8, 0, 0, height / 656, 1)
    g.restore()
    pic(g, 'shine', left + width, top, 25 + pulse * 17)
    if (dragging) return 0
    if (this.lesson) return 0.55 + 0.45 * pulse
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
            y = slotY() + (cy - slotY()) * u
          overlay.drawLine(x, y, x + (cx - slotX(slot)) * 0.021, y + (cy - slotY()) * 0.021, '#ffeab1', 5)
        }
      }
      const py = slotY() + (cy - slotY()) * f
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
