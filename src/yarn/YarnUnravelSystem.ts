import { Round } from '../board/CascadeSystem'
import { G, X, Y, block, pic, crop } from '../ui/Art'
import { Config, clamp, wave } from '../core/GameConfig'
import { YarnSpool } from './YarnSpool'
import { YarnRibbon } from './YarnRibbon'
import { tension } from '../input/PlacementPreview'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
const a = Config.anim
export class YarnUnravelSystem {
  speed: number
  hold: number
  duration: number
  constructor(
    public round: Round,
    first: boolean,
  ) {
    this.speed = first ? 1.09 : 1 - 0.055 * Math.max(0, round.reward.level - 2)
    this.hold = a.hold + (round.reward.level >= 4 ? 65 : 0)
    this.duration = this.hold + this.speed * (a.step * 7 + a.fly + 62)
  }
  draw(
    g: G,
    thread: G,
    world: Laya.Sprite,
    t: number,
    prev: number,
    spools: YarnSpool[],
    ribbon: YarnRibbon,
    fx: FeedbackSystem,
  ) {
    const { board, hit, reward } = this.round
    const level = reward.level
    for (let i = 0; i < 64; i++) {
      const c = board[i]
      if (c < 0) continue
      const x = X(i),
        y = Y(i),
        h = hit.rows.indexOf(i >> 3) >= 0
      if (!h && hit.cols.indexOf(i % 8) < 0) {
        const p = level > 1 ? wave((t - 95 - Math.hypot(x - 375, y - Y(32)) * 0.4) / 260) : 0
        block(g, c, x, y - 4 * p, 82 + p * level)
        continue
      }
      const spool = spools[c]
      const delay = this.hold + (h ? i % 8 : 7 - (i >> 3)) * a.step * this.speed
      const ms = (t - delay) / this.speed,
        p = clamp(ms / a.tear),
        fly = clamp(ms / a.fly)
      if (ms < a.fly + 54) spool.wind(ms < 0 ? 0.68 : 1 + level * 0.18)
      if (ms < 0) {
        const d = 82 + 6 * clamp(t / this.hold)
        pic(g, 'halo', x, y, 150, 150, 0.9, '#ffe68c')
        block(g, c, x, y, d)
        continue
      }
      if (ms > a.fly + 62) continue
      if (prev < delay) fx.burst(x, y, c, 2 + level, 0)
      if (t >= delay + a.fly * this.speed && prev < delay + a.fly * this.speed) {
        spool.wind(1.5, true)
        fx.burst(spool.x, spool.y - 30, c, 3, 2)
      }
      // Unpick six staggered ribs from left to right or bottom to top.
      if (p < 1) {
        const key = 'b' + c
        for (let j = 0; j < 6; j++) {
          const lo = j / 6,
            hi = (j + 1) / 6,
            f = clamp(p + wave(p) * 0.074 * Math.sin(j * 3.5 + ms * 0.062))
          if (h) crop(g, key, x - 41, y - 41, 82, 82, f, lo, 1, hi)
          else crop(g, key, x - 41, y - 41, 82, 82, lo, 0, hi, 1 - f)
          const ox = h ? x - 41 + 82 * f : x - 34 + j * 13.6,
            oy = h ? y - 34 + j * 13.6 : y + 41 - 82 * f
          g.drawLine(ox, oy, h ? x - 41 + 82 * p : x, h ? y : y + 41 - 82 * p, Config.colors[c], 3)
        }
      }
      const sx = h ? x - 41 + 82 * p : x,
        sy = h ? y : y + 41 - 82 * p
      const bend = (h ? 1 : -1) * (105 + (i % 3) * 49) * (1 - 0.62 * fly)
      const side = (x - 375) * 0.08 + Math.sin(ms * 0.02 + i) * 24
      const ex = (spool.x - world.x) / world.scaleX + world.pivotX
      const ey = (spool.y - 30 - world.y) / world.scaleY + world.pivotY
      ribbon.thread(
        thread,
        sx,
        sy,
        ex,
        ey,
        bend,
        side,
        c,
        hit.cells.length > 20 ? 7 : 10,
        ms,
        fx.quality,
        clamp((ms - a.tear) / (a.fly + 62 - a.tear)) ** 1.55,
        clamp(fly * 1.45),
      )
    }
    if (t < this.hold) tension(thread, hit, t)
  }
}
