import { label, layout, layer, pic, pill } from './Art'
import { Level } from '../core/Levels'
export const toolX = (i: number) => 110 + 177 * i
export class ToolBar {
  node: Laya.Sprite
  values: Laya.Text[] = []
  badges: Laya.Sprite[] = []
  counter: Laya.Text
  levelText: Laya.Text
  stitch: Laya.Text
  constructor(
    parent: Laya.Sprite,
    private level: Level,
  ) {
    const n = (this.node = layer(parent))
    this.counter = label(n, 125, 0, 27, '#783815', 211)
    this.levelText = label(n, 125, 0, 30, '#fff9dd', 211)
    this.levelText.stroke = 4
    this.levelText.strokeColor = '#814222'
    this.levelText.text = 'Level ' + level.id + (level.id > 5 ? '  •  ' + level.tier : '')
    if (level.id > 5) this.levelText.fontSize = 23
    this.stitch = label(n, 631, 0, 30, '#6d321f', 203)
    this.stitch.stroke = 5
    this.stitch.strokeColor = '#fff3d8'
    for (let i = 0; i < 4; i++) {
      const b = layer(n)
      this.badges.push(b)
      pic(b.graphics, 'badge' + [2, 1, 4, 0][i], 0, 0, 105, 108)
      if (i === 3) {
        const t = label(b, 0, -3, 39)
        t.text = '+5'
        t.stroke = 3
        t.strokeColor = '#14594f'
      } else pic(b.graphics, 'icon' + (i + 1), 0, -3, 64, 59)
      b.graphics.drawCircle(38, -30, 21, '#fff7d4')
      b.graphics.drawCircle(38, -30, 18, '#874321')
      this.values.push(label(b, 38, -30, 24, '#fff8da', 54))
      const title = label(b, 0, 62, 25, '#64341d', 166)
      title.stroke = 4
      title.strokeColor = '#fff1d7'
      title.text = ['Shuffle', 'Snip', 'Undo', 'Moves'][i]
    }
  }
  layout() {
    const g = this.node.graphics
    g.clear()
    this.counter.y = layout.head + 157
    this.levelText.y = layout.head + 31
    this.stitch.y = layout.head + 197
    pill(g, 36, layout.head + 136, 178, 43, '#fff3d9')
    pic(g, 'ball2', 540, layout.head + 197, 37)
    for (let i = 0; i < 4; i++) this.badges[i].pos(toolX(i), layout.tools)
  }
  update(moves: number, progress: number, uses: number[], snip: boolean, undo: boolean) {
    this.stitch.text = Math.min(this.level.goal, Math.floor(progress)) + ' / ' + this.level.goal
    this.counter.text = moves + (moves === 1 ? ' move' : ' moves')
    this.counter.color = moves < 5 ? '#d4353c' : '#70331e'
    this.values.forEach((t, i) => {
      t.text = String(uses[i])
      this.badges[i].alpha = uses[i] && (i !== 2 || undo) ? 1 : 0.49
      const s = snip && i === 1 ? 1.1 : 1
      this.badges[i].scale(s, s)
    })
  }
}
