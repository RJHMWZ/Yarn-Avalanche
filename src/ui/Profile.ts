import { avatarIds, fitName, frameCount, PlayerProfile } from '../core/PlayerProfile'
import { Config, wave } from '../core/GameConfig'
import { NameInput } from '../services/NameInput'
import { label, layer, layout, pic } from './Art'
import { drawAvatar, pencil, portraitSize } from './Avatar'
import { cream, dismiss, ink, sheet, showSheet } from './Menu'

const nameY = 483,
  tabY = 610,
  saveY = 1081
const cellX = (i: number) => 375 + ((i % 4) - 1.5) * 146
const cellY = (i: number) => 753 + Math.floor(i / 4) * 157

export class Profile {
  readonly draft: PlayerProfile
  private panel: Laya.Sprite
  private portrait: Laya.Sprite
  private choices: Laya.Sprite
  private tabs: Laya.Sprite
  private name: Laya.Text
  private frames = false
  private age = 0
  private previewAge = 300
  private invalid = false
  private dirty = true
  readonly input = new NameInput((value) => {
    this.draft.name = value
    this.updateName()
  })
  constructor(
    parent: Laya.Sprite,
    current: PlayerProfile,
    private root: Laya.Sprite,
    private reduced: boolean,
  ) {
    this.draft = { ...current }
    const n = (this.panel = sheet(parent, 'Profile'))
    const g = n.graphics
    this.portrait = layer(n)
    this.portrait.pos(375, 312)
    this.preview()
    g.drawRoundRect(119, nameY - 44, 512, 90, 44, 44, 44, 44, '#d9b87c')
    g.drawRoundRect(119, nameY - 47, 512, 88, 44, 44, 44, 44, '#fffef6', '#ba8e52', 3)
    this.name = label(n, 346, nameY - 3, 38, ink, 392)
    pencil(g, 579, nameY - 3, 64)
    this.updateName()
    this.tabs = layer(n)
    this.choices = layer(n)
    this.paint()
    pic(g, 'patch0', 375, saveY, 424, 118)
    label(n, 375, saveY - 6, 45, ink).text = 'Save'
    this.draw(0)
  }
  private updateName() {
    const value = this.draft.name
    this.invalid = !value
    this.name.text = value || 'Enter a name'
    this.name.fontSize = fitName(this.name.text, 385, 38)
    this.name.color = this.invalid ? '#bd3737' : ink
    this.dirty = true
  }
  private preview() {
    const g = this.portrait.graphics
    g.clear()
    drawAvatar(g, this.draft, 0, 0, 190)
  }
  private paint() {
    const t = this.tabs
    t.destroyChildren()
    const g = t.graphics
    g.clear()
    g.drawRoundRect(88, tabY - 47, 574, 94, 47, 47, 47, 47, '#e7d5aa')
    g.drawRoundRect(91, tabY - 42, 568, 86, 43, 43, 43, 43, '#f3e3c1')
    for (const [i, name] of ['Avatars', 'Frames'].entries()) {
      const x = i ? 516 : 234
      const active = this.frames === !!i
      if (active) pic(g, 'patch2', x, tabY, 288, 93)
      const text = label(t, x, tabY - (active ? 4 : 1), 34, active ? cream : '#785733', 256)
      text.text = name
      if (active) {
        text.stroke = 2
        text.strokeColor = '#17467e'
      }
    }
    const grid = this.choices.graphics
    grid.clear()
    const count = this.frames ? frameCount : avatarIds.length
    for (let i = 0; i < count; i++) {
      const x = cellX(i),
        y = cellY(i)
      const frame = this.frames ? i : 0
      const avatar = this.frames ? this.draft.avatar : avatarIds[i]
      const selected = this.frames ? this.draft.frame === frame : this.draft.avatar === avatar
      if (selected) {
        grid.drawCircle(x, y, 70, '#fff4ae', '#e68e18', 5)
        grid.drawCircle(x, y, 65, null, '#ffca32', 5)
      }
      if (this.frames) drawAvatar(grid, { frame, avatar }, x, y, 110)
      else {
        grid.drawCircle(x, y, 56, '#fffef6', '#ddbc80', 3)
        pic(grid, 'toy' + avatar, x, y, portraitSize(avatar, 105))
      }
      if (selected) {
        pic(grid, 'badge0', x + 43, y + 41, 48, 49)
        grid.drawLines(x + 43, y + 40, [-11, -1, -3, 7, 11, -9], cream, 5)
      }
    }
    this.dirty = true
  }
  resize() {
    this.input.position(
      this.root,
      (Laya.stage || this.root.parent) as Laya.Sprite,
      346,
      nameY - 3 + layout.mid,
    )
  }
  tap(x: number, y: number): 'cancel' | 'save' | 'change' | null {
    if (dismiss(x, y)) return 'cancel'
    if (Math.abs(y - nameY) < 48 && Math.abs(x - 375) < 260) {
      this.age = 245
      this.draw(0)
      this.input.begin(this.draft.name)
      this.resize()
      this.input.focus()
      return null
    }
    this.input.finish()
    if (this.input.open) return null
    if (Math.abs(y - saveY) < 62 && Math.abs(x - 375) < 212) {
      if (this.invalid) return null
      return 'save'
    }
    if (Math.abs(y - tabY) < 48 && Math.abs(x - 375) < 288) {
      if (this.frames === x >= 375) return null
      this.frames = x >= 375
      this.paint()
      return 'change'
    }
    for (let i = 0; i < (this.frames ? frameCount : avatarIds.length); i++) {
      if (Math.hypot(x - cellX(i), y - cellY(i)) > 72) continue
      if (this.frames) this.draft.frame = i
      else this.draft.avatar = avatarIds[i]
      this.previewAge = 0
      this.preview()
      this.paint()
      return 'change'
    }
    return null
  }
  draw(dt: number) {
    const still = this.reduced || !Config.menu.transitions
    if (dt && !this.dirty && (still || (this.age >= 245 && this.previewAge >= 230))) return false
    this.age += dt
    this.previewAge += dt
    showSheet(this.panel, this.age, still)
    const s = still ? 1 : 1 + 0.065 * wave(this.previewAge / 230)
    this.portrait.scale(s, s)
    this.dirty = false
    return true
  }
}
