import { head, imp } from '../ui/ImpFaces'
import { Board, legal, lines, place } from '../board/BoardModel'
import { Piece, shapes } from '../board/PieceGenerator'
import { Config, clamp, ease, back } from '../core/GameConfig'
import { block, layout, slotX, G } from '../ui/Art'
const a = Config.anim
export const unit = (p: Piece) =>
  Math.min(58, 195 / shapes[p.shape].w, (layout.trayHeight - 36) / shapes[p.shape].h)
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
export class DragController {
  x = 0
  y = 0
  cx = 0
  cy = 0
  angle = 0
  age = 0
  valid = false
  hit: ReturnType<typeof lines> = null
  clearsBoard = false
  changed = 0
  constructor(
    public piece: Piece,
    public slot: number,
    public id: number,
    private board: Board,
  ) {}
  move(mx: number, my: number) {
    const s = shapes[this.piece.shape]
    const cx = clamp(mx, 47 + s.w * 41, 703 - s.w * 41),
      cy = my - a.lift
    const x = Math.round((cx - 47 - s.w * 41) / 82),
      y = Math.round((cy - layout.top - s.h * 41) / 82)
    const ok = mx >= 0 && mx <= 750 && legal(this.board, this.piece, x, y)
    const changed = x !== this.x || y !== this.y || ok !== this.valid
    if (changed) {
      this.changed = this.age
      this.hit = null
      this.clearsBoard = false
      if (ok) {
        const next = place(this.board, this.piece, x, y)
        this.hit = lines(next)
        this.clearsBoard = next.every((c, i) => c < 0 || this.hit.cells.indexOf(i) >= 0)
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
      k = returnTime >= 0 ? lift * (1 - back(returnTime / a.return)) : lift
    n.pos(home + (this.cx - home) * k, layout.tray + (this.cy - layout.tray) * k)
    n.rotation = this.angle * k
    this.angle *= 0.72
    const u = unit(this.piece),
      stretch =
        Math.sin(lift * Math.PI) * 0.068 -
        (this.valid && returnTime < 0
          ? 0.032 * Math.sin(Math.PI * clamp((this.age - this.changed) / 155))
          : 0)
    n.scale(1 - stretch, 1 + stretch)
    drawPiece(
      n.graphics,
      this.piece,
      0,
      0,
      u + (82 - u) * k,
      1 + 3 * k,
      this.hit?.count ? 5 : this.valid ? 0 : 4,
    )
  }
}
