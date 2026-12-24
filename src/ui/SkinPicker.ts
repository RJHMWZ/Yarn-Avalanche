import { block, G, label, layer, pic, skinFrame } from './Art'
import { skinNames } from '../core/GameConfig'

const gold = '#ffe894',
  white = '#fffbe7'
const samples = [0, 4, 3, 5, 4, 1, 2, 3, 0, 5, 1]
const cards = skinNames.map((name, id) => {
  const row = Math.floor(id / 4)
  const count = Math.min(4, skinNames.length - row * 4)
  return { id, name, x: 375 + ((id % 4) - (count - 1) / 2) * 151, y: 508 + row * 192 }
})
const closeX = 651,
  closeY = 172,
  useY = 1100

// The home and pause menus share the button and its touch area.
export function skinButton(parent: Laya.Sprite, y: number) {
  const button = layer(parent)
  button.pos(375, y)
  pic(button.graphics, 'patch3', 0, 0, 319, 96)
  label(button, 0, -5, 38, '#1b528f', 180).text = 'Skins'
  for (const side of [-1, 1]) {
    const tile = layer(button)
    tile.pos(side * 104, -4)
    tile.rotation = 10 * side
    const color = side < 0 ? 0 : 3
    block(tile.graphics, color, 0, 0, 56)
  }
  return button
}

export function hitsSkinButton(x: number, y: number, centerY: number) {
  return Math.abs(x - 375) < 167 && Math.abs(y - centerY) < 52
}

function caption(parent: Laya.Sprite, title: string, x: number, y: number, size: number, color = white) {
  const t = label(parent, x, y, size, color, 400)
  t.text = title
  t.stroke = Math.max(2, size * 0.08)
  t.strokeColor = '#164887'
  return t
}

// A swatch uses the same full tile texture as the board without changing the equipped fabric.
function sample(g: G, skin: number, color: number, x: number, y: number, size: number) {
  pic(g, 'shadow', x + 1, y + 3, size * 1.1, size * 1.1, 0.64)
  pic(g, skinFrame(skin, color), x, y, size)
}

export class SkinPicker {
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
    const panel = layer(parent)
    const g = panel.graphics
    g.drawRect(-1300, -1400, 3400, 4100, 'rgba(10,42,91,0.70)')
    pic(g, 'panel', 375, 674, 696, 1110)
    pic(g, 'patch2', 375, 143, 382, 115)
    for (const x of [250, 500]) pic(g, 'star', x, 139, 43)
    caption(panel, 'Skins', 375, 138, 48)
    pic(g, 'badge1', closeX, closeY, 88, 90)
    for (const s of [-1, 1])
      g.drawLine(closeX - 14, closeY - 3 + s * 14, closeX + 14, closeY - 3 - s * 14, white, 9)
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
    this.action.strokeColor = '#367210'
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
    if (Math.hypot(x - closeX, y - closeY) < 54 || y < 65 || y > 1240) return -1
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
