import { turn, clippings, needle } from './GardenMotion'
import { Piece, shapes } from '../board/PieceGenerator'
import { clamp, wave } from '../core/GameConfig'
import { drawPiece, unit } from '../input/DragController'
import { crop, G, layout, pic, slotX, slotY, X, Y } from '../ui/Art'
import { toolX } from '../ui/ToolBar'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { FeedbackSystem } from './FeedbackSystem'

const smooth = (t: number) => t * t * (3 - 2 * t)
const mix = (from: number, to: number, t: number) => from + (to - from) * t

function ball(g: G, c: number, x: number, y: number, size: number, rotation: number) {
  if (size < 1) return
  pic(g, 'shadow', x, y + size * 0.24, size * 1.18, size * 0.84, 0.56)
  g.save()
  g.translate(x, y)
  g.rotate(rotation)
  pic(g, 'ball' + c, 0, 0, size)
  g.restore()
}

// A single moving edge follows the knitted rows across the whole piece.
function knitPiece(g: G, p: Piece, x: number, y: number, fill: number, scale: number) {
  const s = shapes[p.shape],
    u = unit(p, scale)
  if (fill === 1) {
    drawPiece(g, p, x, y, u)
    return y - (s.h * u) / 2
  }
  const edge = y + s.h * u * (0.5 - fill)
  for (const i of s.offsets) {
    const left = x + ((i % 8) - s.w / 2) * u,
      top = y + ((i >> 3) - s.h / 2) * u
    const cut = clamp((edge - top) / u)
    if (cut > 0) pic(g, 'b' + p.color, left + u / 2, top + u / 2, u, u, 0.18)
    if (cut < 1) crop(g, 'b' + p.color, left, top, u, u, 0, cut, 1, 1)
    if (cut > 0 && cut < 1) {
      g.drawLine(left + 3, edge, left + u - 3, edge, '#ffefb4', 3)
      needle(g, left + u * 0.5, edge, u, 0)
    }
  }
  return edge
}

export type ToolMotion = { kind: 'shuffle'; old: Piece[] } | { kind: 'undo'; slot: number; cell: number }

export class ToolEffects {
  constructor(private readonly bonusMoves: number) {}
  motion: ToolMotion
  private bonusAge = 2000
  private pressAge = 2000
  private pressed = -1

  press(i: number) {
    this.pressed = i
    this.pressAge = 0
    if (i === 3) this.bonusAge = 0
  }
  pulse(i: number) {
    if (this.pressed !== i) return 0
    return wave(this.pressAge / 325) + (i === 0 ? wave((this.pressAge - 370) / 355) : 0)
  }
  get exchangeTurn() {
    return this.pressed === 0 ? smooth(clamp((this.pressAge - 278) / 570)) % 1 : 0
  }
  get movePulse() {
    return wave((this.bonusAge - 540) / 490)
  }
  get duration() {
    return this.motion.kind === 'shuffle' ? 1250 : 680
  }
  hides(slot: number) {
    const m = this.motion
    return m && (m.kind === 'shuffle' || (m.kind === 'undo' && m.slot === slot))
  }
  draw(g: G, dt: number, t: number, hand: Piece[], ribbon: YarnRibbon, fx: FeedbackSystem, reduced: boolean) {
    this.pressAge += dt
    const oldAge = this.bonusAge
    this.bonusAge += dt
    if (this.bonusAge < 1020) this.bonus(g, oldAge, ribbon, fx, reduced)
    const m = this.motion
    if (!m) return
    if (m.kind === 'shuffle') this.shuffle(g, t, dt, m.old, hand, ribbon, fx, reduced)
    else {
      const p = hand[m.slot],
        s = shapes[p.shape]
      const x = X(m.cell) + (s.w - 1) * 41,
        y = Y(m.cell) + (s.h - 1) * 41
      const u = smooth(clamp((t - 85) / 490)),
        arc = reduced || u === 1 ? 0 : wave(u)
      const px = mix(x, slotX(m.slot), u) + arc * (x < 375 ? 65 : -65)
      const py = mix(y, slotY(), u) - arc * 72
      const size = mix(82, unit(p, 1 + 0.12 * wave((t - 575) / 105)), u)
      const dest = slotX(m.slot)
      const spoolY = slotY() - 57
      if (u < 1 && !reduced) {
        ribbon.thread(g, px, py, dest, spoolY, 55, 17, 4, 13 * clamp((1 - u) * 7), t, fx.quality)
      }
      drawPiece(g, p, px, py, size, 1)
      const spool = reduced ? 0 : wave(t / 580)
      turn(g, 'rewindSpool', dest, spoolY, 100 * spool, 100 * spool, -0.32 * Math.sin(u * 11))
      if (t - dt < 575 && t >= 575) {
        fx.burst(px, py, p.color, 13, 2)
        fx.audio.play('Place')
      }
    }
  }
  private shuffle(
    g: G,
    t: number,
    dt: number,
    old: Piece[],
    hand: Piece[],
    ribbon: YarnRibbon,
    fx: FeedbackSystem,
    reduced: boolean,
  ) {
    // Gather the old yarn behind the rim of the basket before winding the new hand.
    const hop = reduced ? 0 : smooth(clamp((t - 135) / 235)) * smooth(clamp((920 - t) / 195))
    const bx = 375,
      by = slotY() - 52
    if (t - dt < 545 && t >= 545) {
      fx.audio.play('Shuffle')
      fx.burst(bx, by - 40, 3, 16, 2)
    }
    if (t - dt < 813 && t >= 813) fx.audio.play('Knit')
    if (t - dt < 1090 && t >= 1090) fx.audio.play('Snap')
    for (let i = 0; i < 3; i++) {
      if (!old[i]) continue
      const x = slotX(i),
        y = slotY()
      const a = t - i * 48
      const incoming = a >= 535
      const p = incoming ? hand[i] : old[i]
      const fill = incoming ? clamp((a - 775) / 275) : 1 - clamp((a - 65) / 255)
      const roll = reduced
        ? 1
        : incoming
          ? smooth(clamp((a - 535) / 240))
          : 1 - smooth(clamp((a - 320) / 215))
      const shine = wave((a - 740) / 400)
      const scale = reduced ? 1 : 1 + 0.09 * wave(a / 265) + 0.1 * wave((a - 987) / 155)
      const edge = knitPiece(g, p, x, y, fill, scale)
      if (fill < 1) {
        const spin = reduced ? 0 : wave(roll) * (incoming ? 1 : -1)
        const px = mix(bx, x, roll) + 89 * spin * (i === 1 ? 1 : 0) + 47 * wave(fill)
        const py = mix(by, y, roll) - spin * (i - 1) * 61 - 38 * wave(fill)
        const size = 72 * Math.sqrt(1 - fill) * (0.44 + 0.56 * roll)
        const sx = fill > 0 || reduced ? x + Math.sin(fill * 9) * 26 : bx
        const sy = fill > 0 || reduced ? edge : by
        ribbon.thread(g, sx, sy, px, py, 30, (i - 1) * 42, p.color, 11, t, fx.quality)
        ball(g, p.color, px, py, size, reduced ? 0 : a * 0.014)
      }
      if (a >= 1050 && a - dt < 1050) {
        fx.burst(x, y, p.color, 14, 2)
      }
      if (!reduced && shine > 0) clippings(g, x, y, (a - 885) / 345, 100, 5, i * 2)
    }
    if (hop > 0) {
      const d = hop * (138 + 32 * wave((t - 350) / 380))
      turn(g, 'basket', bx, by + 13, d, d, 0.072 * Math.sin(t * 0.015))
    }
  }
  private bonus(g: G, prev: number, ribbon: YarnRibbon, fx: FeedbackSystem, reduced: boolean) {
    const t = this.bonusAge,
      tx = layout.movesX,
      ty = layout.counterY
    for (let i = 0; i < this.bonusMoves; i++) {
      const a = t - i * 76,
        u = clamp(a / 560)
      if (a >= 560 && prev - i * 76 < 560) {
        fx.burst(tx, ty, 2, 7, 2)
        fx.audio.play('Knit')
      }
      if (u <= 0 || u >= 1) continue
      if (reduced) {
        pic(g, 'moveHeart', tx + (i * 2 - 1) * 34, ty + 62, 67, 67, wave(u))
        continue
      }
      const bend = i % 2 ? -83 : 84
      const x = mix(toolX(3), tx, u) + bend * wave(u),
        y = mix(layout.tools, ty, u)
      ribbon.thread(
        g,
        x,
        y,
        mix(toolX(3), tx, clamp(u - 0.13)) + bend * wave(u - 0.13),
        mix(layout.tools, ty, clamp(u - 0.13)),
        0,
        0,
        2,
        10,
        t,
        fx.quality,
      )
      const size = 58 + 37 * wave(u)
      turn(g, 'moveHeart', x, y, size, size, 0.12 * wave(u) * (i % 2 ? 1 : -1))
    }
    if (!reduced) clippings(g, tx, ty, (t - 530) / 490, 103, 10)
  }
  get pendingMoves() {
    return this.bonusMoves - clamp(1 + Math.floor((this.bonusAge - 560) / 76), 0, this.bonusMoves)
  }
}
