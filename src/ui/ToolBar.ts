import { wave } from '../core/GameConfig'
import { label, layout, layer, pic } from './Art'
import type { ToolEffects } from '../feedback/ToolEffects'
export const toolX = (i: number) => 85 + 145 * i
const tint = ['#38e5ff', '#ff794e', '#e698ff', '#59ffb1', '#ffb52b']

export class ToolBar {
  node: Laya.Sprite
  values: Laya.Text[] = []
  badges: Laya.Sprite[] = []
  private faces: Laya.Sprite[] = []
  private lights: Laya.Sprite[] = []
  private counts: number[] = []
  private shadows: Laya.Sprite
  private counters: Laya.Sprite
  constructor(parent: Laya.Sprite, bonusMoves: number) {
    const n = (this.node = layer(parent))
    // Batch the static shadows behind the moving faces and the counters above them.
    this.shadows = layer(n)
    for (let i = 0; i < tint.length; i++) {
      const b = layer(n)
      this.badges.push(b)
      pic(this.shadows.graphics, 'shadow', toolX(i), 27, 129, 75, 0.85)
      const glow = layer(b)
      this.lights.push(glow)
      pic(glow.graphics, 'halo', 0, -3, 178, 163, 1, tint[i])
      pic(glow.graphics, 'shine', -46, -27, 35)
      pic(glow.graphics, 'shine', 41, -37, 27)
      const face = layer(b)
      this.faces.push(face)
      pic(face.graphics, 'tool' + i, 0, 0, 110)
      if (i === 3) {
        const t = label(face, 0, 12, 39, '#fffadf', 80)
        t.text = '+' + bonusMoves
        t.stroke = 2
        t.strokeColor = '#063c33'
      }
    }
    this.counters = layer(n)
    for (let i = 0; i < tint.length; i++) {
      const x = toolX(i) + 39
      this.counters.graphics.drawCircle(x, 1, 22, '#210c37')
      this.counters.graphics.drawCircle(x, 0, 19, '#ffe797')
      this.counters.graphics.drawCircle(x, 0, 16, '#341045')
      this.values.push(label(this.counters, x, 0, 22, '#fffbe9', 46))
    }
  }
  layout() {
    this.shadows.y = layout.tools
    this.counters.y = layout.tools + 34
    this.badges.forEach((b, i) => b.pos(toolX(i), layout.tools))
  }
  update(
    uses: number[],
    selected: number,
    undo: boolean,
    effects: ToolEffects,
    now: number,
    reduced: boolean,
  ) {
    this.values.forEach((t, i) => {
      const active = i === selected
      const pulse = reduced ? 0 : effects.pulse(i)
      const ready = uses[i] > 0 && (i !== 2 || undo)
      const face = this.faces[i]
      const beat = ready && !reduced && selected < 0 ? wave(((now + i * 1310) % 6700) / 420) : 0
      const scale = 1 + (active ? 0.06 : 0) + pulse * 0.08
      if (this.counts[i] !== uses[i]) {
        this.counts[i] = uses[i]
        t.text = String(uses[i])
        t.color = uses[i] ? '#fffbe9' : '#d39cba'
      }
      face.alpha = ready || pulse > 0.001 ? 1 : 0.46
      face.y = -2 - beat * 4
      face.scale(scale - beat * 0.04, scale + beat * 0.06)
      face.rotation =
        i === 0 && !reduced && effects.exchangeTurn
          ? effects.exchangeTurn * 360
          : (beat * 6 + pulse * 10) * (i % 2 ? -1 : 1)
      this.lights[i].alpha = active ? 1 : pulse > 0.001 ? pulse : 0
    })
  }
}
