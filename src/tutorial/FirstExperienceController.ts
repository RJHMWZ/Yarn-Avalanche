import { campaign } from '../core/Campaign'
import { Config, clamp, wave } from '../core/GameConfig'
import { G, crop, layout, pic, slotX, slotY, X, Y } from '../ui/Art'
import { Board, legal } from '../board/BoardModel'
import { Plan, planMove, reflections, Weave } from '../board/Weave'
import { resolveMove } from '../board/CascadeSystem'
import { DropView } from '../board/BoardView'
import { gravityGuide, turnArrow } from '../feedback/WeaveEffects'
import { addHead } from '../ui/ImpFaces'
import { Piece, shapes } from '../board/PieceGenerator'
import { drawPiece, unit } from '../input/DragController'
import { tension } from '../input/PlacementPreview'

// Times in the repeating gesture. Leave a pause between landing and the first fall.
const landedAt = 1410
const fallAt = landedAt + 1130
const mirrorEnd = 2740

export function guideTarget(level: number, step: number) {
  return campaign[level - 1]?.guide?.[step] ?? null
}

// Look for a setup only if none of the visible pieces can clear a line.
// Before the first clear gravity cannot move tiles, so a second piece can
// only lose legal positions. Reuse the first pass to test those positions.
export function suggestMove(board: Board, hand: Piece[], weave: Weave) {
  const moves: { slot: number; cell: number; plan: Plan; value: number }[] = []
  hand.forEach((piece, slot) => {
    if (!piece) return
    for (let cell = 0; cell < 64; cell++) {
      const x = cell % 8, y = cell >> 3
      if (!legal(board, piece, x, y)) continue
      const plan = planMove(board, piece, x, y, weave)
      const vertical = weave.direction === 'down' || weave.direction === 'up'
      const axis = vertical ? y : x
      const depth = weave.direction === 'up' || weave.direction === 'left' ? 7 - axis : axis
      const coverage = shapes[piece.shape].offsets.length + plan.echoes.length
      const value = plan.hit.cells.length * 200 + coverage * 8 + depth
      moves.push({ slot, cell, plan, value })
    }
  })
  moves.sort((a, b) => b.value - a.value)
  if (!moves.length) return null
  let pick = moves[0]
  if (!pick.plan.hit.count && hand.filter(Boolean).length > 1) {
    let setup: typeof pick, fallback: typeof pick
    outer: for (const move of moves) {
      for (const next of moves) {
        if (next.slot === move.slot) continue
        const x = next.cell % 8, y = next.cell >> 3
        if (!legal(move.plan.board, hand[next.slot], x, y)) continue
        if (!fallback) fallback = move
        if (planMove(move.plan.board, hand[next.slot], x, y, weave).hit.count) {
          setup = move
          break outer
        }
      }
    }
    pick = setup || fallback || pick
  }
  return { slot: pick.slot, cell: pick.cell, echoes: pick.plan.echoes }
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
    if (!this.suggestion) this.suggestion = suggestMove(board, hand, weave)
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
  private step = 0
  private hintDelay = 0
  lesson: Plan = null
  private fall: DropView = null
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
    this.hintDelay = 0
    this.lesson = null
    this.fall = null
    this.copies = []
    this.landings = []
  }
  private setStep(step: number, board: Board, hand: Piece[], weave: Weave) {
    this.dismiss()
    this.step = step
    this.hintDelay = this.level === 1 && step === 1 ? 3000 : 0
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
        const x = cell % 8, y = cell >> 3
        if (!legal(board, p, x, y)) continue
        const plan = planMove(board, p, x, y, weave)
        if (plan.board.every((v, i) => v === this.lesson.board[i])) this.landings.push({ x, y })
      }
      if (weave.mirror) {
        // Trace each stitch to its own reflection, including the three copies at a crossing.
        for (const offset of shapes[p.shape].offsets) {
          for (const to of reflections(board, origin, [offset], weave.mirror)) {
            if (this.lesson.echoes.indexOf(to) >= 0) this.copies.push({ from: origin + offset, to })
          }
        }
      }
      if (weave.spinning) {
        addHead(board, this.lesson.board, p, origin, this.lesson.echoes[0])
        const first = resolveMove(this.lesson).rounds[0]
        if (first) this.fall = new DropView(first)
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
  retry() {
    this.hintDelay = 0
    this.resetGesture()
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
      let px = X(from) + dx * u,
        py = Y(from) + dy * u
      const mirror = this.lesson.weave.mirror
      if (mirror === 'point' || mirror === 'pinwheel') {
        // Rotate around the same pivot as the board marker. Keep the three
        // copies equally spaced at the end of the gesture.
        const ox = 375, oy = layout.top + 328
        const start = Math.atan2(Y(from) - oy, X(from) - ox)
        const end = Math.atan2(y - oy, x - ox)
        const theta = start + ((end - start + 2 * Math.PI) % (2 * Math.PI)) * u
        const radius = Math.hypot(X(from) - ox, Y(from) - oy)
        px = ox + radius * Math.cos(theta)
        py = oy + radius * Math.sin(theta)
      }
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
  private showFall(g: G, t: number, remaining: number) {
    const { direction, spinning } = this.lesson.weave
    const progress = clamp(t / 830)
    // Only cover the board for this silent replay. Picking up the real piece cancels it.
    g.save()
    g.alpha(clamp(t / 120) * clamp(remaining / 190))
    pic(g, 'board', 375, layout.top + 328, 736)
    this.fall.draw(g, this.fall.duration * progress, 0)
    if (spinning && t > 850) turnArrow(g, direction, clamp((t - 850) / 730))
    else gravityGuide(g, direction, progress)
    g.restore()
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
    const { direction, spinning } = this.lesson.weave
    const cycle = this.fall ? fallAt + (spinning ? 1930 : 1350) : mirrorEnd + 260
    const t = reduced ? 0 : this.time % cycle
    const u = clamp((t - 410) / (landedAt - 410)),
      f = u * u * (3 - 2 * u)
    const copy = reduced ? 1 : clamp((t - landedAt) / 520)
    const placed = this.copies.length ? copy === 1 : t >= landedAt
    const release = this.fall ? fallAt : mirrorEnd
    const arrived = !dragging && (reduced || (placed && t < release))
    this.demonstration = arrived ? this.lesson : null
    // Keep the frame, the goal and the pause button readable. The board alone recedes.
    if (this.level <= 3) {
      // Show the lines made by both the original and the copy.
      const highlight = (x: number, y: number, w: number, h: number) =>
        g.drawRoundRect(x, y, w, h, 12, 12, 12, 12, '#ffdb661a', '#ffdf7b', 3)
      for (const row of this.lesson.hit.rows) highlight(47, layout.top + row * 82, 656, 82)
      for (const col of this.lesson.hit.cols) highlight(47 + col * 82, layout.top, 82, 656)
      if (arrived) tension(overlay, this.lesson.hit, reduced ? 180 : t - landedAt)
    } else {
      g.drawRoundRect(47, layout.top, 656, 656, 18, 18, 18, 18, dragging ? '#0d072a55' : '#0d072a91')
    }
    if (this.copies.length && t < release) this.showCopies(g, dragging ? 0 : copy, pulse)
    if (arrived) {
      for (const i of this.lesson.hit.cells) {
        pic(g, 'halo', X(i), Y(i), 99, 99, 0.46, '#ffdb66')
        pic(g, 'shine', X(i) - 23, Y(i) - 23, 15 + pulse * 12)
      }
      if (this.fall && reduced) {
        gravityGuide(g, direction, 0.78)
        if (spinning) turnArrow(g, direction, 1)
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
    if (f > 0 && t < release) {
      const size = unit(piece) + (82 - unit(piece)) * f
      overlay.save()
      overlay.alpha(0.9 * clamp((release - t) / 220))
      drawPiece(overlay, piece, px, py, size, 0)
      overlay.restore()
    }
    const tap = reduced ? 0 : wave(t / 395)
    if (tap > 0.01) overlay.drawCircle(sx, sy, 22 + tap * 35, null, '#fff5b0', 6)
    const scale = 1 - tap * 0.18
    const alpha = reduced ? 1 : clamp(t / 105) * clamp((1770 - t) / 240)
    pic(overlay, 'hand', px + 20, py + 44 + Config.anim.lift * f, 118 * scale, 138 * scale, alpha)
    if (this.fall && t > fallAt) this.showFall(overlay, t - fallAt, cycle - t)
  }
  draw(g: G, overlay: G, piece: Piece, dt: number, reduced: boolean, dragging: boolean) {
    if (!this.target || !this.lesson || !piece) return 0
    // Give the player time to recognise the column before tracing the answer.
    if (this.hintDelay > 0) {
      this.hintDelay -= dt
      return dragging ? 0 : reduced ? 0.7 : 0.7 + 0.25 * Math.cos(this.hintDelay / 220)
    }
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
    this.showLesson(g, overlay, piece, cx, cy, pulse, reduced, dragging)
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
