import { Config, wave } from '../core/GameConfig'
import { layout } from '../ui/Art'
export function camera(
  n: Laya.Sprite,
  t: number,
  level: number,
  shake: boolean,
  reduced: boolean,
  intro: number,
) {
  const k = level - 1,
    p = wave(t),
    amp = shake && level && !reduced ? Config.anim.shake[k] * p * (1 - t) : 0
  const scale = reduced ? 1 : intro * (1 + (Config.anim.zoom[k] || 0) * p)
  const y = layout.top + 328
  n.pivot(375, y)
  n.pos(375 + amp * Math.sin(t * 32), y + amp * Math.cos(t * 45))
  n.scale(scale, scale)
}
