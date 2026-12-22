import { campaign } from '../core/Campaign'
import { lessons } from '../core/Levels'
import { Config, clamp, wave } from '../core/GameConfig'
import { G, crop, layout, pic, slotX, slotY, X, Y } from '../ui/Art'
import { Board, legal } from '../board/BoardModel'
import { Plan, planMove, reflections, Weave } from '../board/Weave'
import { Piece, shapes } from '../board/PieceGenerator'
import { drawPiece, unit } from '../input/DragController'
import { tension } from '../input/PlacementPreview'

// Repeat only the gesture and mirror demonstration. Gravity follows a real clear.
const landedAt = 1410
const mirrorEnd = 2740

export function guideTarget(level: number, step: number) {
  if (level > lessons) return null
  return campaign[level - 1]?.guide?.[step] ?? null
}

export class FirstExperienceController {
  time = 0
  private step = 0
  lesson: Plan = null
  private copies: { from: number; to: number }[] = []
  private landings: { x: number; y: number }[] = []
  demonstration: Plan = null
  target: ReturnType<typeof guideTarget>
  constructor(
    readonly level: number,
    board: Board,
    hand: Piece[],
    weave: Weave,
  ) {
    this.setStep(0, board, hand, weave)
  }
  advance(board: Board, hand: Piece[], weave: Weave) {
    if (this.target) this.setStep(this.step + 1, board, hand, weave)
  }
  dismiss() {
    this.resetGesture()
    this.target = null
    this.lesson = null
    this.copies = []
    this.landings = []
  }
  private setStep(step: number, board: Board, hand: Piece[], weave: Weave) {
    this.dismiss()
    this.step = step
    this.target = guideTarget(this.level, step)
    if (this.target) {
      const { slot, x, y } = this.target
      const p = hand[slot]
      // A custom opening must never leave the player locked to an impossible move.
      if (!p || !legal(board, p, x, y)) {
        this.dismiss()
        return
      }
      const origin = x + y * 8
      this.lesson = planMove(board, p, x, y, weave)
      // Either side of a gap is a valid answer if it produces exactly the
      // taught board. Cache equivalent placements once, outside the drag loop.
      for (let cell = 0; cell < 64; cell++) {
        const x = cell % 8,
          y = cell >> 3
        if (!legal(board, p, x, y)) continue
        const plan = planMove(board, p, x, y, weave)
        if (plan.board.every((v, i) => v === this.lesson.board[i])) this.landings.push({ x, y })
      }
      if (weave.mirror) {
        for (const offset of shapes[p.shape].offsets) {
          for (const to of reflections(board, origin, [offset], weave.mirror)) {
            if (this.lesson.echoes.indexOf(to) >= 0) this.copies.push({ from: origin + offset, to })
          }
        }
      }
    }
  }
  snap(piece: Piece, mx: number, my: number) {
    const shape = shapes[piece.shape]
    for (const { x, y } of this.landings) {
      const cx = 47 + (x + shape.w / 2) * 82
      const cy = layout.top + (y + shape.h / 2) * 82
      if (Math.abs(mx - cx) < 70 && my >= cy - 26 && my <= cy + Config.anim.lift + 54)
        return { x: cx, y: cy + Config.anim.lift }
    }
    return null
  }
  resetGesture() {
    this.time = 0
    this.demonstration = null
  }
  get scripted() {
    return !!this.lesson
  }
  private showCopies(g: G, progress: number, pulse: number) {
    const u = progress * progress * (3 - 2 * progress)
    for (const { from, to } of this.copies) {
      const x = X(to),
        y = Y(to)
      if (u < 1) {
        g.drawRoundRect(x - 36, y - 36, 72, 72, 14, 14, 14, 14, '#58ecff26', '#72efff', 3)
      }
      if (!u) continue
      const dx = x - X(from),
        dy = y - Y(from)
      const px = X(from) + dx * u,
        py = Y(from) + dy * u
      if (u < 1) {
        const tail = Math.min(u, 64 / Math.hypot(dx, dy), (1 - u) * 4)
        g.drawLine(px - dx * tail, py - dy * tail, px, py, '#91ffff', 5)
      }
      pic(g, 'halo', px, py, 114, 114, 0.65 + pulse * 0.3, '#57ffff')
      if (u < 1) {
        pic(g, 'b' + this.lesson.board[to], px, py, 77, 77, 0.86)
        pic(g, 'shine', px, py, 44)
      }
    }
  }
  private background: Plan
  private backgroundTop: number
  private backgroundCopies: boolean
  private backgroundSlot: boolean
  private outline(g: G, x: number, y: number) {
    const w = 211,
      h = (132 * layout.trayHeight) / 196
    g.drawRoundRect(x - w / 2, y - h / 2, w, h, 34, 34, 34, 34, null, '#ff9e22', 8)
    g.drawRoundRect(x - w / 2, y - h / 2, w, h, 34, 34, 34, 34, null, '#fff6a2', 4)
  }
  private showLesson(
    base: G,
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
    const t = reduced ? 0 : this.time % (mirrorEnd + 260)
    const u = clamp((t - 410) / (landedAt - 410)),
      f = u * u * (3 - 2 * u)
    const copy = reduced ? 1 : clamp((t - landedAt) / 520)
    const placed = this.copies.length ? copy === 1 : t >= landedAt
    const arrived = !dragging && (reduced || (placed && t < mirrorEnd))
    this.demonstration = arrived ? this.lesson : null
    // Keep the outlines until the target changes. Once a copy starts moving
    // the tray border must be drawn after the copy, as it was during the gesture.
    const copies = this.copies.length > 0 && t < mirrorEnd
    const fixedCopies = copies && (dragging || !copy)
    const fixedSlot = !dragging && !arrived && (!copies || fixedCopies)
    if (
      this.background !== this.lesson ||
      this.backgroundTop !== layout.top ||
      this.backgroundCopies !== fixedCopies ||
      this.backgroundSlot !== fixedSlot
    ) {
      this.background = this.lesson
      this.backgroundTop = layout.top
      this.backgroundCopies = fixedCopies
      this.backgroundSlot = fixedSlot
      base.clear()
      const highlight = (x: number, y: number, w: number, h: number) =>
        base.drawRoundRect(x, y, w, h, 12, 12, 12, 12, '#ffdb661a', '#ffdf7b', 3)
      for (const row of this.lesson.hit.rows) highlight(47, layout.top + row * 82, 656, 82)
      for (const col of this.lesson.hit.cols) highlight(47 + col * 82, layout.top, 82, 656)
      if (fixedCopies) this.showCopies(base, 0, pulse)
      if (fixedSlot) this.outline(base, sx, sy)
    }
    if (arrived) tension(overlay, this.lesson.hit, reduced ? 180 : t - landedAt)
    if (copies && !fixedCopies) this.showCopies(g, copy, pulse)
    if (arrived) {
      for (const i of this.lesson.hit.cells) {
        pic(g, 'halo', X(i), Y(i), 99, 99, 0.46, '#ffdb66')
        pic(g, 'shine', X(i) - 23, Y(i) - 23, 15 + pulse * 12)
      }
    }
    if (dragging) return
    if (!fixedSlot) this.outline(g, sx, sy)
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
    // Gold follows the finger. Teal marks the landing edge during a fall.
    for (const y of [-tip, -tip + 22]) {
      const points = [-16, 7, 0, -7, 16, 7]
      g.drawLines(0, y, points, '#512152', 13)
      g.drawLines(0, y, points, '#ffef9c', 7)
    }
    g.restore()
    const px = sx + dx * f,
      py = sy + dy * f
    if (f > 0 && t < mirrorEnd) {
      const size = unit(piece) + (82 - unit(piece)) * f
      overlay.save()
      overlay.alpha(0.9 * clamp((mirrorEnd - t) / 220))
      drawPiece(overlay, piece, px, py, size, 0)
      overlay.restore()
    }
    const tap = reduced ? 0 : wave(t / 395)
    if (tap > 0.01) overlay.drawCircle(sx, sy, 22 + tap * 35, null, '#fff5b0', 6)
    const scale = 1 - tap * 0.18
    const alpha = reduced ? 1 : clamp(t / 105) * clamp((1770 - t) / 240)
    pic(overlay, 'hand', px + 20, py + 44 + Config.anim.lift * f, 118 * scale, 138 * scale, alpha)
  }
  draw(base: G, g: G, overlay: G, piece: Piece, dt: number, reduced: boolean, dragging: boolean) {
    if (!this.target || !this.lesson || !piece) return 0
    if (!dragging) this.time += dt
    const { x, y } = this.target
    const shape = shapes[piece.shape]
    const left = 47 + 82 * x,
      top = layout.top + 82 * y
    const width = shape.w * 82,
      height = shape.h * 82
    const cx = left + width / 2,
      cy = top + height / 2
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.cos(this.time / 205)
    this.showLesson(base, g, overlay, piece, cx, cy, pulse, reduced, dragging)
    {
      // Trace the four corners of the first hole, keeping the lesson hand above the light.
      const t = reduced ? 0 : this.time * 0.004
      for (let j = 0; j < 4; j++) {
        const x = left + (j === 1 || j === 2 ? width : 0),
          y = top + (j >= 2 ? height : 0)
        const s = reduced ? 36 : 36 + 19 * Math.cos(t - (j * Math.PI) / 2)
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
    return 0.55 + 0.45 * pulse
  }
}
