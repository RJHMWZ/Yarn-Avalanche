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
  label(button, 0, -5, 38, '#723b26', 180).text = 'Skins'
  for (const side of [-1, 1]) {
    const tile = layer(button)
    tile.pos(side * 104, -4)
    tile.rotation = 10 * side
    const color = side < 0 ? 0 : 3
    block(tile.graphics, color, 0, 0, 56)
    pic(tile.graphics, 'imp' + color, 0, 0, 50)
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
  t.strokeColor = '#32133e'
  return t
}

// The preview uses the actual tile and animation frames, without changing the active skin.
function sample(g: G, skin: number, color: number, pose: number, x: number, y: number, size: number) {
  block(g, color, x, y, size)
  pic(g, skinFrame(skin, color + pose * 6), x, y, size * 0.89)
}

function previewPose(t: number) {
  if (t <= 1450 || t > 4090) return 0
  if (t <= 2130) return 1 // look left
  if (t <= 2290) return 3 // blink
  if (t <= 3040) return 2 // look right
  if (t <= 3470) return 4 // fall
  return 5 // celebrate
}

export class SkinPicker {
  private readonly preview: G
  private readonly focus: G
  private readonly title: Laya.Text
  private readonly action: Laya.Text
  private age = 0
  private poses = new Int8Array(6)
  private selection: number
  constructor(
    parent: Laya.Sprite,
    private readonly current: number,
    private readonly reduced: boolean,
    private readonly audition: (id: number) => void,
  ) {
    const panel = layer(parent)
    const g = panel.graphics
    g.drawRect(-1300, -1400, 3400, 4100, 'rgba(19,8,39,0.79)')
    pic(g, 'panel', 375, 674, 696, 1110)
    pic(g, 'patch2', 375, 143, 382, 115)
    for (const x of [250, 500]) pic(g, 'star', x, 139, 43)
    caption(panel, 'Skins', 375, 138, 48)
    pic(g, 'badge1', closeX, closeY, 88, 90)
    for (const s of [-1, 1])
      g.drawLine(closeX - 14, closeY - 3 + s * 14, closeX + 14, closeY - 3 - s * 14, white, 9)
    this.title = caption(panel, '', 375, 245, 42, gold)
    this.preview = layer(panel).graphics
    for (let x = 95; x < 650; x += 25) g.drawLine(x, 419, x + 13, 419, '#a564ad', 3)
    this.focus = layer(panel).graphics
    const tiles = layer(panel)
    for (const { id, x, y, name } of cards) {
      sample(tiles.graphics, id, samples[id], 0, x, y, 108)
      caption(tiles, name, x, y + 78, 29)
      if (id === current) {
        const mark = tiles.graphics
        pic(mark, 'badge0', x + 42, y + 39, 52, 53)
        mark.drawLines(x + 42, y + 36, [-11, 0, -3, 8, 12, -8], white, 5)
      }
    }
    pic(g, 'patch0', 375, useY, 402, 118)
    this.action = caption(panel, '', 375, useY - 5, 42)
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
    if (this.reduced && dt) return false
    this.age += dt
    let changed = !dt
    for (let i = 0; i < 6; i++) {
      const pose = this.reduced ? 0 : previewPose((this.age + 4800 - i * 105) % 4800)
      if (pose === 5 || pose !== this.poses[i]) changed = true
      this.poses[i] = pose
    }
    if (!changed) return false
    const g = this.preview
    g.clear()
    for (let i = 0; i < 6; i++) {
      const t = (this.age + 4800 - i * 105) % 4800
      const pose = this.poses[i]
      const hop = pose === 5 ? 10 * Math.sin(((t - 3470) * Math.PI) / 620) : 0
      sample(g, this.selection, i, pose, 375 + (i - 2.5) * 97, 337 - hop, 94)
    }
    return true
  }
}
