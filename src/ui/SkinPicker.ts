import { block, G, label, layer, pic, skinFrame } from './Art'
import { sheet, dismiss, showSheet } from './Menu'
import { skinNames } from '../core/GameConfig'

const gold = '#ffe894',
  white = '#fffbe7'
export const samples = [0, 4, 3, 5, 4, 1, 2, 3, 0, 5, 1]
const cards = skinNames.map((name, id) => {
  const row = Math.floor(id / 4)
  const count = Math.min(4, skinNames.length - row * 4)
  return { id, name, x: 375 + ((id % 4) - (count - 1) / 2) * 151, y: 508 + row * 192 }
})
const useY = 1100

// The pause menu keeps its direct shortcut to the full-size picker.
export function skinButton(parent: Laya.Sprite, y: number, x = 375) {
  const button = layer(parent)
  button.pos(x, y)
  pic(button.graphics, 'patch3', 0, 0, 255, 91)
  label(button, 22, -4, 34, '#123f63', 144).text = 'Skins'
  block(button.graphics, 3, -67, -4, 43)
  return button
}

export function hitsSkinButton(x: number, y: number, centerY: number, centerX = 375) {
  return Math.abs(x - centerX) < 130 && Math.abs(y - centerY) < 52
}

function caption(parent: Laya.Sprite, title: string, x: number, y: number, size: number, color = white) {
  const t = label(parent, x, y, size, color, 400)
  t.text = title
  t.stroke = Math.max(2, size * 0.08)
  t.strokeColor = '#164887'
  return t
}

// A swatch uses the same full tile texture as the board without changing the equipped fabric.
export function sample(g: G, skin: number, color: number, x: number, y: number, size: number) {
  pic(g, 'shadow', x + 1, y + 3, size * 1.1, size * 1.1, 0.64)
  pic(g, skinFrame(skin, color), x, y, size)
}

export class SkinPicker {
  private readonly panel: Laya.Sprite
  private opened = 0
  private readonly preview: G
  private readonly focus: G
  private readonly title: Laya.Text
  private readonly action: Laya.Text
  private age = 0
  private selection: number
  constructor(
    parent: Laya.Sprite,
    private readonly current: number,
    private readonly reduced: boolean,
    private readonly audition: (id: number) => void,
  ) {
    const panel = (this.panel = sheet(parent, 'Skins'))
    const g = panel.graphics
    for (const x of [250, 500]) pic(g, 'star', x, 139, 43)
    this.title = label(panel, 375, 245, 42, '#225697', 400)
    this.preview = layer(panel).graphics
    for (let x = 95; x < 650; x += 25) g.drawLine(x, 419, x + 13, 419, '#e0b56e', 3)
    this.focus = layer(panel).graphics
    const tiles = layer(panel)
    for (const { id, x, y, name } of cards) {
      sample(tiles.graphics, id, samples[id], x, y, 108)
      label(tiles, x, y + 78, 28, '#225697', 147).text = name
      if (id === current) {
        const mark = tiles.graphics
        pic(mark, 'badge0', x + 42, y + 39, 52, 53)
        mark.drawLines(x + 42, y + 36, [-11, 0, -3, 8, 12, -8], white, 5)
      }
    }
    pic(g, 'patch0', 375, useY, 402, 118)
    this.action = caption(panel, '', 375, useY - 5, 42)
    this.action.color = '#123f63'
    this.action.stroke = 0
    this.select(current)
  }
  private select(id: number) {
    this.selection = id
    this.age = 0
    this.title.text = skinNames[id]
    this.action.text = id === this.current ? 'Done' : 'Use skin'
    const { x, y } = cards[id]
    const g = this.focus
    g.clear()
    pic(g, 'halo', x, y, 202, 210, 0.72, '#ffbc38')
    g.drawRoundRect(x - 59, y - 59, 118, 118, 20, 20, 20, 20, '#f19630', gold, 6)
    this.draw(0)
  }
  // Zero is the classic skin. A negative result closes without saving.
  tap(x: number, y: number): number | null {
    if (dismiss(x, y)) return -1
    if (Math.abs(x - 375) < 210 && Math.abs(y - useY) < 63) return this.selection
    const card = cards.find((c) => Math.abs(c.x - x) < 72 && y > c.y - 70 && y < c.y + 100)
    if (card) {
      this.select(card.id)
      this.audition(card.id)
    }
    return null
  }
  draw(dt: number) {
    if (dt && (this.reduced || this.age >= 520)) return false
    this.opened += dt
    showSheet(this.panel, this.opened, this.reduced)
    this.age = Math.min(520, this.age + dt)
    const g = this.preview
    g.clear()
    for (let i = 0; i < 6; i++) {
      const t = this.reduced ? 1 : Math.max(0, Math.min(1, (this.age - i * 40) / 320))
      sample(g, this.selection, i, 375 + (i - 2.5) * 97, 337 - 8 * Math.sin(t * Math.PI), 94)
    }
    return true
  }
}
