import { combo } from '../feedback/ComboSystem'
import { Board, legal, lines, place } from '../board/BoardModel'
import { Piece, shapes } from '../board/PieceGenerator'
import { Config, clamp, ease, back } from '../core/GameConfig'
import { block, layout, slotX, G } from '../ui/Art'
const a = Config.anim
export const unit = (p: Piece) => Math.min(51, 195 / shapes[p.shape].w, 141 / shapes[p.shape].h)
export function drawPiece(g: G, p: Piece, cx: number, cy: number, size: number, shadow = 1) {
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
  gain = 0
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
      if (ok) {
        const next = place(this.board, this.piece, x, y)
        this.hit = lines(next)
        this.gain = s.offsets.length * Config.score.place
        if (this.hit.count)
          this.gain += combo(
            this.hit,
            1,
            next.filter((v) => v >= 0).length === this.hit.cells.length,
            0,
          ).points
      }
    }
    this.valid = ok
    this.x = x
    this.y = y
    this.angle = clamp((cx - this.cx) * 0.12 + (cy - this.cy) * 0.025, -a.tilt, a.tilt)
    this.cx = cx + (ok ? (47 + x * 82 + s.w * 41 - cx) * a.snap : 0)
    this.cy = cy + (ok ? (layout.top + y * 82 + s.h * 41 - cy) * a.snap : 0)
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
      stretch = Math.sin(lift * Math.PI) * 0.05
    n.scale(1 - stretch, 1 + stretch)
    drawPiece(n.graphics, this.piece, 0, 0, u + (82 - u) * k, 1 + 3 * k)
  }
}
