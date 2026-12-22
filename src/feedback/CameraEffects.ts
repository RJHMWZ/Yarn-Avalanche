import { Config, wave } from '../core/GameConfig'
import { layout } from '../ui/Art'
export function camera(
  n: Laya.Sprite,
  t: number,
  level: number,
  shake: boolean,
  reduced: boolean,
  focus: number,
) {
  const k = level - 1,
    p = wave(t),
    amp = shake && level && !reduced ? Config.anim.shake[k] * p * (1 - t) : 0
  // Only push in during a guided drop. The touch plane and HUD stay at 1:1.
  const scale = reduced ? 1 : 1 + (Config.anim.zoom[k] || 0) * p + 0.037 * focus
  const y = layout.top + 328
  n.pivot(375, y)
  n.pos(375 + amp * Math.sin(t * 32), y + amp * Math.cos(t * 45))
  n.scale(scale, scale)
}
