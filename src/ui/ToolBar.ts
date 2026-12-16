import { label, layout, layer, pic, woundBall } from './Art'
import type { ToolEffects } from '../feedback/ToolEffects'
export const toolX = (i: number) => 85 + 145 * i
const badges = [2, 1, 4, 0, 3]
export class ToolBar {
  node: Laya.Sprite
  values: Laya.Text[] = []
  badges: Laya.Sprite[] = []
  private shuffle: Laya.Sprite
  constructor(parent: Laya.Sprite, bonusMoves: number) {
    const n = (this.node = layer(parent))
    for (let i = 0; i < badges.length; i++) {
      const b = layer(n)
      this.badges.push(b)
      pic(b.graphics, 'badge' + badges[i], 0, 0, 105, 108)
      if (i === 4) {
        const g = b.graphics
        g.drawCurves(0, 0, [10, -17, 24, -14, 21, -25, 19, -35, 30, -31], '#824221', 8)
        g.drawCurves(0, 0, [10, -17, 24, -14, 21, -25, 19, -35, 30, -31], '#fff7d4', 5)
        g.drawCircle(-5, 1, 31, '#fff6ce')
        woundBall(g, -5, 1, 62)
        pic(g, 'shine', 30, -31, 39)
      } else if (i === 3) {
        const t = label(b, 0, -3, 39)
        t.text = '+' + bonusMoves
        t.stroke = 3
        t.strokeColor = '#14594f'
      } else if (i === 0) {
        this.shuffle = layer(b)
        this.shuffle.y = -3
        pic(this.shuffle.graphics, 'icon1', 0, 0, 64, 59)
      } else pic(b.graphics, 'icon' + (i + 1), 0, -3, 64, 59)
      b.graphics.drawCircle(36, 33, 21, '#fff7d4')
      b.graphics.drawCircle(36, 33, 18, '#874321')
      this.values.push(label(b, 36, 33, 24, '#fff8da', 54))
    }
  }
  layout() {
    for (let i = 0; i < badges.length; i++) this.badges[i].pos(toolX(i), layout.tools)
  }
  update(uses: number[], selected: number, undo: boolean, effects: ToolEffects) {
    this.shuffle.rotation = effects.exchangeTurn * 360
    this.values.forEach((t, i) => {
      t.text = String(uses[i])
      this.badges[i].alpha = uses[i] && (i !== 2 || undo) ? 1 : 0.49
      const s = (i === selected ? 1.1 : 1) + effects.pulse(i) * 0.16
      this.badges[i].scale(s, s)
    })
  }
}
