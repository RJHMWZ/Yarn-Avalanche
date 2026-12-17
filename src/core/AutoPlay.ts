import { demoRoutes } from './DemoRoutes'
import { Config, clamp } from './GameConfig'
import { Piece, shapes } from '../board/PieceGenerator'
import { layout, slotX, slotY } from '../ui/Art'

export const autoTouch = -101
export class AutoPlay {
  private time = 0
  private index = 0
  private route: number[]
  constructor(id: number) {
    this.route = demoRoutes[id - 1]
  }
  get progress() {
    return Math.min(this.index + 1, this.route.length) + '/' + this.route.length
  }
  resetGesture() {
    this.time = 0
  }
  // Clock advances only while thinking or dragging. Wait for actual game phases between moves.
  sample(dt: number, hand: Piece[], held: boolean) {
    const code = this.route[this.index]
    const slot = code >> 6
    if (code === undefined || !hand[slot]) return null
    const piece = shapes[hand[slot].shape]
    const x = 47 + ((code & 7) + piece.w / 2) * 82
    const y = layout.top + (((code >> 3) & 7) + piece.h / 2) * 82 + Config.anim.lift
    const sx = slotX(slot),
      sy = slotY()
    const distance = Math.hypot(x - sx, y - sy)
    const think = 530 + ((code * 31 + this.index * 87) % 350)
    const travel = 415 + distance * 0.42
    this.time += dt
    if (!held) return { action: this.time >= think ? 'pick' : 'wait', x: sx, y: sy }
    const p = clamp((this.time - think - 120) / travel)
    const u = p * p * (3 - 2 * p)
    const arc = Math.sin(Math.PI * u) * (slot === 2 ? -32 : 32)
    if (this.time >= think + 120 + travel + 230) {
      this.index++
      this.resetGesture()
      return { action: 'release', x, y }
    }
    return { action: 'move', x: sx + (x - sx) * u + arc, y: sy + (y - sy) * u }
  }
}
