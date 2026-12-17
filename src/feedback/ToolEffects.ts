import { Piece, shapes } from '../board/PieceGenerator'
import { clamp, Config, wave } from '../core/GameConfig'
import { drawPiece, unit } from '../input/DragController'
import { crop, G, layout, pic, slotX, slotY, X, Y } from '../ui/Art'
import { toolX } from '../ui/ToolBar'
import { head, imp } from '../ui/ImpFaces'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { FeedbackSystem } from './FeedbackSystem'

const smooth = (t: number) => t * t * (3 - 2 * t)
const mix = (from: number, to: number, t: number) => from + (to - from) * t

function ball(g: G, c: number, x: number, y: number, size: number, rotation: number) {
  if (size < 1) return
  pic(g, 'shadow', x, y + size * 0.24, size * 1.18, size * 0.84, 0.56)
  pic(g, 'halo', x, y, size * 2, size * 2, 0.48, Config.colors[c])
  g.save()
  g.translate(x, y)
  g.rotate(rotation)
  pic(g, 'ball' + c, 0, 0, size)
  g.restore()
  imp(g, c, x, y, size * 0.89, 4)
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
    if (i === head(p) && cut < 0.5) imp(g, p.color, left + u / 2, top + u / 2, u * (1 - cut * 2), 5)
    if (cut > 0 && cut < 1) {
      g.drawLine(left + 3, edge, left + u - 3, edge, '#ffefb4', 3)
      pic(g, 'shine', left + u * 0.5, edge, 21)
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
      if (u < 1) {
        pic(g, 'halo', x, y, 240, 240, 1 - u, '#bc82ff')
        ribbon.thread(g, x, y, px, py, 56, 24, 4, 21 * clamp((1 - u) * 6), t, fx.quality, u * u, 1)
        pic(g, 'halo', slotX(m.slot), slotY(), 205, 165, arc, '#e1bbff')
      }
      // Rewind chevrons chase the purple monster as it tows the piece back.
      if (arc > 0) {
        for (let j = 1; j <= 2 + fx.quality; j++) {
          const v = u - 0.085 * j
          if (v <= 0) break
          const cx = mix(x, slotX(m.slot), v) + wave(v) * (x < 375 ? 65 : -65)
          const cy = mix(y, slotY(), v) - wave(v) * (72 + s.h * size * 0.5 + 63)
          const r = (27 - 3 * j) * arc
          pic(g, 'halo', cx, cy, r * 5, r * 5, 0.92, '#b867ff')
          g.drawLines(cx, cy, [-r, -r / 2, 0, r / 2, r, -r / 2], '#ffdeff', r * 0.42)
        }
      }
      drawPiece(g, p, px, py, size, 1 + arc * 3, arc > 0.2 ? 4 : 0)
      if (arc > 0) {
        const ty = py - (s.h * size) / 2 - 24 * arc
        pic(g, 'halo', px, ty, 189 * arc, 163 * arc, 0.85, '#ee82ff')
        pic(g, 'tool2', px, ty, 106 * arc)
      }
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
    // Old yarn is pulled into a whirlpool, then spun out in the new colors.
    const hop = reduced ? 0 : smooth(clamp((t - 120) / 230)) * smooth(clamp((950 - t) / 205))
    const bx = mix(toolX(0), 375, hop),
      by = mix(layout.tools, slotY() - 32, hop)
    const pulse = wave((t - 220) / 660)
    if (t < 390)
      for (let i = 0; i < 3; i++) {
        if (!old[i]) continue
        const x = slotX(i),
          y = slotY()
        const a = t * 0.016 + i
        const w = wave(t / 390)
        ribbon.thread(
          g,
          x - 79 * w,
          y + 26 * Math.sin(a),
          x + 79 * w,
          y - 26 * Math.sin(a),
          12,
          0,
          old[i].color,
          10 * w,
          t,
          fx.quality,
        )
      }
    if (hop > 0) {
      pic(g, 'halo', bx, by, 390, 275, pulse, '#67edff')
      const n = 10 + 4 * fx.quality
      for (let j = 0; j < n; j++) {
        const angle = t * 0.009 + (j * Math.PI * 2) / n
        const r = (80 + 6 * (j % (n / 2))) * hop
        const star = j % (n / 2) === 0
        const d = (star ? 48 : 20) * hop
        pic(g, star ? 'star' : 'shine', bx + Math.cos(angle) * r, by + Math.sin(angle) * r * 0.65, d)
      }
    }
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
      const roll = incoming ? smooth(clamp((a - 535) / 240)) : 1 - smooth(clamp((a - 320) / 215))
      const shine = wave((a - 740) / 400)
      const scale = 1 + 0.09 * wave(a / 265) + 0.1 * wave((a - 987) / 155)
      pic(g, 'halo', x, y, 241, layout.trayHeight, shine * 0.95, '#fff6a7')
      const edge = knitPiece(g, p, x, y, fill, scale)
      if (fill < 1) {
        const spin = reduced ? 0 : wave(roll) * (incoming ? 1 : -1)
        const px = mix(bx, x, roll) + 89 * spin * (i === 1 ? 1 : 0) + 47 * wave(fill)
        const py = mix(by, y, roll) - spin * (i - 1) * 61 - 38 * wave(fill)
        const size = 72 * Math.sqrt(1 - fill) * (0.44 + 0.56 * roll)
        const sx = fill > 0 ? x + Math.sin(fill * 9) * 26 : bx
        const sy = fill > 0 ? edge : by
        ribbon.thread(g, sx, sy, px, py, 30, (i - 1) * 42, p.color, 11, t, fx.quality)
        ball(g, p.color, px, py, size, reduced ? 0 : a * 0.014)
      }
      if (a >= 1050 && a - dt < 1050) {
        fx.burst(x, y, p.color, 14, 2)
      }
      if (shine > 0) for (const sign of [-1, 1]) pic(g, 'shine', x + sign * 78, y - sign * 48, shine * 34)
    }
    if (hop > 0) {
      g.save()
      g.translate(bx, by)
      g.rotate(Math.sin(t * 0.025) * 0.24)
      pic(g, 'tool0', 0, 0, hop * (98 + pulse * 63))
      g.restore()
    }
  }
  private bonus(g: G, prev: number, ribbon: YarnRibbon, fx: FeedbackSystem, reduced: boolean) {
    const t = this.bonusAge,
      tx = layout.movesX,
      ty = layout.head + 176
    for (let i = 0; i < this.bonusMoves; i++) {
      const a = t - i * 76,
        u = clamp(a / 560)
      if (a >= 560 && prev - i * 76 < 560) {
        fx.burst(tx, ty, 2, 7, 2)
        fx.audio.play('Knit')
      }
      if (u <= 0 || u >= 1) continue
      const bend = reduced ? 0 : i % 2 ? -83 : 84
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
      const size = 46 + 39 * wave(u)
      pic(g, 'halo', x, y, size * 2, size * 2, 0.9, '#8aff95')
      pic(g, 'bolt', x, y, size)
      if (!reduced) pic(g, 'shine', x - 25, y + 29, 26 * wave(u))
    }
    const light = wave((t - 480) / 540)
    pic(g, 'halo', tx, ty, 325, 144, 0.42 * light, '#a8ffd2')
    if (!reduced && light > 0) {
      for (const side of [-1, 1]) pic(g, 'star', tx + side * (69 + light * 45), ty - light * 48, light * 43)
    }
    for (const side of [-1, 1]) pic(g, 'shine', tx + side * 97, ty + side * 15, light * 40)
  }
  get pendingMoves() {
    return this.bonusMoves - clamp(1 + Math.floor((this.bonusAge - 560) / 76), 0, this.bonusMoves)
  }
}
