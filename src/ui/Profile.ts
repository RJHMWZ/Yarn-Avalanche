import { avatarIds, fitName, frameCount, PlayerProfile } from '../core/PlayerProfile'
import { Config, wave, skinNames } from '../core/GameConfig'
import { NameInput } from '../services/NameInput'
import { sample, samples } from './SkinPicker'
import { label, layer, layout, pic, loadOutfits } from './Art'
import { drawAvatar, pencil, portraitSize } from './Avatar'
import { cream, dismiss, ink, sheet, showSheet } from './Menu'

const nameY = 483,
  tabY = 610,
  saveY = 1081
const cellX = (i: number) => 375 + ((i % 4) - 1.5) * 146
const cellY = (i: number) => 753 + Math.floor(i / 4) * 157

const tabNames = ['Avatars', 'Frames', 'Skins']
const skinCards = skinNames.map((_, id) => {
  const row = Math.floor(id / 4)
  const count = Math.min(4, skinNames.length - row * 4)
  return { id, x: 375 + ((id % 4) - (count - 1) / 2) * 144, y: 718 + row * 113 }
})
export class Profile {
  readonly draft: PlayerProfile
  private panel: Laya.Sprite
  private portrait: Laya.Sprite
  private choices: Laya.Sprite
  private tabs: Laya.Sprite
  private name: Laya.Text
  tab = 0
  private skinPreview: Laya.Sprite
  private loading = false
  private loaded = false
  private failed = false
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
    public skin: number,
    private audition: (id: number) => void,
  ) {
    this.draft = { ...current }
    const n = (this.panel = sheet(parent, 'Profile'))
    const g = n.graphics
    this.portrait = layer(n)
    this.portrait.pos(375, 312)
    this.preview()
    this.skinPreview = layer(n)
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
  private async fetchSkins() {
    if (this.loaded || this.loading) return
    this.loading = true
    this.failed = false
    this.paint()
    try {
      await loadOutfits()
      this.loaded = true
    } catch {
      this.failed = true
    } finally {
      this.loading = false
      if (!this.panel.destroyed && !this.root.destroyed && this.tab === 2) this.paint()
    }
  }
  private paintSkins() {
    const preview = this.skinPreview
    const g = preview.graphics
    g.clear()
    preview.destroyChildren()
    if (!this.loaded) {
      label(preview, 375, 318, 32, ink).text = this.failed ? 'Tap Skins to retry' : 'Loading…'
      return
    }
    label(preview, 375, 263, 37, ink).text = skinNames[this.skin]
    for (let i = 0; i < 6; i++) sample(g, this.skin, i, 375 + (i - 2.5) * 91, 357, 88)
    const grid = this.choices.graphics
    for (const { id, x, y } of skinCards) {
      if (id === this.skin)
        grid.drawRoundRect(x - 53, y - 53, 106, 106, 19, 19, 19, 19, '#ffc52d', '#dd8110', 3)
      sample(grid, id, samples[id], x, y, 89)
      if (id === this.skin) {
        pic(grid, 'badge0', x + 43, y + 32, 43, 44)
        grid.drawLines(x + 43, y + 30, [-10, 0, -3, 7, 10, -7], cream, 5)
      }
    }
  }
  private paint() {
    const t = this.tabs
    t.destroyChildren()
    const g = t.graphics
    g.clear()
    g.drawRoundRect(88, tabY - 47, 574, 94, 47, 47, 47, 47, '#e7d5aa')
    g.drawRoundRect(91, tabY - 42, 568, 86, 43, 43, 43, 43, '#f3e3c1')
    for (const [i, name] of tabNames.entries()) {
      const x = 375 + (i - 1) * 190
      const active = this.tab === i
      if (active) pic(g, 'patch2', x, tabY, 194, 93)
      const text = label(t, x, tabY - (active ? 4 : 1), 32, active ? cream : '#785733', 185)
      text.text = name
      if (active) {
        text.stroke = 2
        text.strokeColor = '#17467e'
      }
    }
    const grid = this.choices.graphics
    grid.clear()
    this.dirty = true
    this.portrait.visible = this.tab !== 2
    this.skinPreview.visible = this.tab === 2
    if (this.tab === 2) return this.paintSkins()
    const count = this.tab === 1 ? frameCount : avatarIds.length
    for (let i = 0; i < count; i++) {
      const x = cellX(i),
        y = cellY(i)
      const frame = this.tab === 1 ? i : 0
      const avatar = this.tab === 1 ? this.draft.avatar : avatarIds[i]
      const selected = this.tab === 1 ? this.draft.frame === frame : this.draft.avatar === avatar
      if (selected) {
        grid.drawCircle(x, y, 70, '#fff4ae', '#e68e18', 5)
        grid.drawCircle(x, y, 65, null, '#ffca32', 5)
      }
      if (this.tab === 1) drawAvatar(grid, { frame, avatar }, x, y, 110)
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
      const tab = x < 280 ? 0 : x < 470 ? 1 : 2
      if (this.tab === tab && !(tab === 2 && this.failed)) return null
      this.tab = tab
      if (this.tab === 2 && !this.loaded && !this.loading) this.fetchSkins()
      else this.paint()
      return 'change'
    }
    if (this.tab === 2) {
      if (!this.loaded) return null
      const card = skinCards.find((c) => Math.abs(x - c.x) < 68 && Math.abs(y - c.y) < 56)
      if (!card) return null
      this.skin = card.id
      this.paint()
      this.audition(this.skin)
      return null
    }
    for (let i = 0; i < (this.tab === 1 ? frameCount : avatarIds.length); i++) {
      if (Math.hypot(x - cellX(i), y - cellY(i)) > 72) continue
      if (this.tab === 1) this.draft.frame = i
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
