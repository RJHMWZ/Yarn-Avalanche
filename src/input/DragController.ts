import { head, imp } from '../ui/ImpFaces'
import { Board, legal, lines } from '../board/BoardModel'
import { Plan, planMove, Weave } from '../board/Weave'
import { Piece, shapes } from '../board/PieceGenerator'
import { Config, clamp, ease } from '../core/GameConfig'
import { block, layout, layer, pic, slotX, slotY, G } from '../ui/Art'
const a = Config.anim
// Leave room for the rounded corners, block overdraw and shadow, even at peak bounce.
const pocketHeight = () => (120 * layout.trayHeight) / 196
export function unit(p: Piece, scale = 1) {
  const { w, h } = shapes[p.shape]
  const limit = Math.min((h === 1 ? 192 : 180) / w, pocketHeight() / h)
  return Math.min(limit, Math.min(58, limit * 0.96) * scale)
}
export function trayLift(p: Piece, size: number, lift: number) {
  return clamp((pocketHeight() - shapes[p.shape].h * size) / 2, 0, lift)
}
export function drawPiece(g: G, p: Piece, cx: number, cy: number, size: number, shadow = 1, mood = 0) {
  const s = shapes[p.shape]
  for (const i of s.offsets)
    block(
      g,
      p.color,
      cx + ((i % 8) - (s.w - 1) / 2) * size,
      cy + ((i >> 3) - (s.h - 1) / 2) * size,
      size,
      size,
      1,
      shadow,
    )
  const j = head(p)
  imp(g, p.color, cx + ((j % 8) - (s.w - 1) / 2) * size, cy + ((j >> 3) - (s.h - 1) / 2) * size, size, mood)
}
// Leave each settled piece in its own display list. A blink or tutorial bounce
// only invalidates the slot that changed.
export class TraySlot {
  private g: G
  private piece: Piece
  private size: number
  private hint: number
  private mood: number
  private dim: boolean
  private y: number
  private skin: number
  constructor(
    parent: Laya.Sprite,
    private slot: number,
  ) {
    this.g = layer(parent).graphics
  }
  hide() {
    if (this.piece) this.g.clear()
    this.piece = null
  }
  draw(p: Piece, size: number, hint: number, mood: number, dim: boolean, skin: number) {
    if (
      p === this.piece &&
      size === this.size &&
      hint === this.hint &&
      mood === this.mood &&
      dim === this.dim &&
      skin === this.skin &&
      layout.tray === this.y
    )
      return
    this.piece = p
    this.size = size
    this.hint = hint
    this.mood = mood
    this.dim = dim
    this.y = layout.tray
    this.skin = skin
    const x = slotX(this.slot),
      g = this.g
    g.clear()
    if (hint) pic(g, 'halo', x, layout.tray, 222, 220, hint)
    if (dim) {
      g.save()
      g.alpha(0.23)
    }
    drawPiece(g, p, x, slotY() - trayLift(p, size, hint * 14), size, 1 + hint, mood)
    if (dim) g.restore()
    if (hint) pic(g, 'shine', x + 51, layout.tray - 61, 33 * hint)
  }
}

export class DragController {
  private drawnLift = -1
  private drawnMood = -1
  x = 0
  y = 0
  cx = 0
  cy = 0
  angle = 0
  age = 0
  valid = false
  hit: ReturnType<typeof lines> = null
  plan: Plan = null
  clearsBoard = false
  changed = 0
  constructor(
    public piece: Piece,
    public slot: number,
    public id: number,
    private board: Board,
    readonly weave: Weave,
  ) {}
  move(mx: number, my: number, allowed = true) {
    const s = shapes[this.piece.shape]
    const cx = clamp(mx, 47 + s.w * 41, 703 - s.w * 41),
      cy = my - a.lift
    const x = Math.round((cx - 47 - s.w * 41) / 82),
      y = Math.round((cy - layout.top - s.h * 41) / 82)
    const ok = allowed && mx >= 0 && mx <= 750 && legal(this.board, this.piece, x, y)
    const changed = x !== this.x || y !== this.y || ok !== this.valid
    if (changed) {
      this.changed = this.age
      this.hit = null
      this.plan = null
      this.clearsBoard = false
      if (ok) {
        this.plan = planMove(this.board, this.piece, x, y, this.weave)
        this.hit = this.plan.hit
        this.clearsBoard = this.plan.board.every((c, i) => c < 0 || this.hit.cells.indexOf(i) >= 0)
      }
    }
    this.valid = ok
    this.x = x
    this.y = y
    this.angle = !this.age ? 0 : clamp((cx - this.cx) * 0.12 + (cy - this.cy) * 0.025, -a.tilt, a.tilt)
    const snap = this.hit?.count ? 0.55 : a.snap
    this.cx = cx + (ok ? (47 + x * 82 + s.w * 41 - cx) * snap : 0)
    this.cy = cy + (ok ? (layout.top + y * 82 + s.h * 41 - cy) * snap : 0)
    return changed && ok
  }
  draw(n: Laya.Sprite, returnTime = -1) {
    const home = slotX(this.slot),
      lift = ease(this.age / a.pickup),
      k = returnTime >= 0 ? lift * (1 - ease(returnTime / a.return)) : lift
    n.pos(home + (this.cx - home) * k, slotY() + (this.cy - slotY()) * k)
    n.rotation = this.angle * k
    this.angle *= 0.72
    const u = unit(this.piece),
      stretch =
        (returnTime < 0 ? Math.sin(lift * Math.PI) * 0.068 : 0) -
        (this.valid && returnTime < 0
          ? 0.032 * Math.sin(Math.PI * clamp((this.age - this.changed) / 155))
          : 0)
    n.scale(1 - stretch, 1 + stretch)
    const mood = this.hit?.count ? 5 : this.valid ? 0 : 4
    if (k === this.drawnLift && mood === this.drawnMood && n.graphics.cmds.length) return
    this.drawnLift = k
    this.drawnMood = mood
    n.graphics.clear()
    drawPiece(n.graphics, this.piece, 0, 0, u + (82 - u) * k, 1 + 3 * k, mood)
  }
}
