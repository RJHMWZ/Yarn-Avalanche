import { label, layout, layer, pic, formatScore, G } from './Art'
import { hitsSkinButton, skinButton, SkinPicker } from './SkinPicker'
import { closeButton, menuTitle, shade, showSheet } from './Menu'
import { SaveManager } from '../services/AudioManager'
import { wave, back, clamp } from '../core/GameConfig'
export const menuRows = [
  { key: 'music', title: 'Music', y: 559 },
  { key: 'shake', title: 'Vibration', y: 663 },
  { key: 'effects', title: 'Sound FX', y: 455 },
] as const
export const resumeY = 780
const pauseSkinsY = resumeY + 118
export const navigationY = pauseSkinsY + 92
type Option = (typeof menuRows)[number]['key']

function optionIcon(g: G, key: Option) {
  pic(g, key === 'music' ? 'badge2' : key === 'effects' ? 'badge0' : 'badge1', 0, 0, 81, 83)
  const white = '#fffbe8'
  if (key === 'music') {
    g.drawPoly(0, -2, [-12, -13, 17, -20, 17, 8, 12, 8, 12, -10, -7, -6, -7, 13, -12, 13], white)
    g.drawCircle(-15, 11, 7, white)
    g.drawCircle(9, 6, 7, white)
  } else if (key === 'effects') {
    g.drawPoly(-6, -3, [-16, -8, -5, -8, 7, -19, 7, 19, -5, 8, -16, 8], white)
    g.drawCurves(0, -3, [9, -10, 18, 0, 9, 10], white, 4)
    g.drawCurves(0, -3, [16, -17, 31, 0, 16, 17], white, 4)
  } else {
    g.drawRoundRect(-11, -21, 22, 38, 4, 4, 4, 4, null, white, 4)
    g.drawLine(-4, 11, 4, 11, white, 3)
    for (const side of [-1, 1]) {
      g.drawCurves(0, -2, [17 * side, -12, 23 * side, 0, 17 * side, 12], white, 3)
    }
  }
}

class ClothSwitch {
  private knob: Laya.Sprite
  private track: Laya.Sprite
  private state: Laya.Text
  private icon: Laya.Sprite
  private position: number
  private from: number
  private age = 250
  constructor(
    parent: Laya.Sprite,
    readonly key: Option,
    y: number,
    private on: boolean,
  ) {
    this.icon = layer(parent)
    this.icon.pos(175, y)
    optionIcon(this.icon.graphics, key)
    this.track = layer(parent)
    this.track.pos(519, y)
    this.state = label(this.track, 0, -3, 30, '#123f63', 85)
    this.knob = layer(this.track)
    const g = this.knob.graphics
    g.drawCircle(0, -2, 26, '#fffdf4', '#246cc4', 4)
    g.drawCircle(0, -2, 21, null, '#a9dfff', 2)
    this.from = this.position = Number(on)
    this.paint()
    this.draw(0)
  }
  private paint() {
    const g = this.track.graphics
    g.clear()
    if (this.on) pic(g, 'patch0', 0, 1, 183, 78)
    else pic(g, 'patch3', 0, 1, 183, 78, 1, '#acc8dc')
    this.state.text = this.on ? 'On' : 'Off'
    this.state.x = this.on ? -29 : 29
  }
  toggle(on: boolean) {
    this.from = this.position
    this.on = on
    this.age = 0
    this.paint()
    this.draw(0)
  }
  draw(dt: number) {
    if (this.age >= 250 && dt > 0) return false
    this.age = Math.min(250, this.age + dt)
    const t = this.age / 250
    this.position = this.from + (Number(this.on) - this.from) * back(t)
    this.knob.pos(-52 + 104 * this.position, -1)
    this.knob.rotation = this.position * 180 - 18
    this.state.alpha = clamp((t - 0.28) / 0.42)
    this.icon.rotation = wave(t) * Math.sin(t * Math.PI * 4) * 11
    return true
  }
}

export class GameHUD {
  readonly pauseX = 80
  get pauseY() {
    return layout.head + 78
  }
  levelText: Laya.Text
  counter: Laya.Text
  base: Laya.Sprite
  score: Laya.Text
  panel: Laya.Sprite
  picker: SkinPicker
  private shownMoves = NaN
  panelOffset = 0
  private sheet: Laya.Sprite
  private switches: ClothSwitch[] = []
  private panelAge = 0
  constructor(
    parent: Laya.Sprite,
    private save: SaveManager,
    level: number,
  ) {
    this.base = layer(parent)
    this.levelText = label(parent, 375, 0, 41, '#123f63', 260)
    this.levelText.text = 'Level ' + level
    this.score = label(parent, 161, 0, 32, '#123f63', 176)
    this.setScore(save.data.rankScore)
    this.counter = label(parent, layout.movesX, 0, 32, '#123f63', 224)
  }
  buildPanel(parent: Laya.Sprite) {
    this.panel = layer(parent)
  }
  hitsPause(x: number, y: number) {
    return Math.hypot(x - this.pauseX, y - this.pauseY) < 54
  }
  hitsClose(x: number, y: number) {
    return Math.hypot(x - 624, y - 353) < 52
  }
  hitsSkins(x: number, y: number) {
    return hitsSkinButton(x, y, pauseSkinsY)
  }
  openSkins(audition: (id: number) => void) {
    this.show('')
    this.picker = new SkinPicker(this.panel, this.save.data.skin, this.save.data.reduced, audition)
  }
  layout() {
    const g = this.base.graphics
    g.clear()
    const y = this.pauseY
    pic(g, 'pockets', 375, layout.tray, 736, layout.trayHeight)
    pic(g, 'patch0', 375, y, 269, 80)
    this.levelText.y = y - 4
    const row = layout.counterY
    for (const x of [140, layout.movesX]) pic(g, 'patch3', x, row, 244, 78)
    pic(g, 'star', 58, row - 3, 43)
    this.counter.y = this.score.y = row - 3
    pic(g, 'pause', this.pauseX, y, 84, 87)
  }
  setScore(points: number) {
    this.score.text = formatScore(points)
    this.score.fontSize = Math.min(32, Math.floor(290 / this.score.text.length))
  }
  update(moves: number) {
    if (this.shownMoves === moves) return
    this.shownMoves = moves
    this.counter.text = 'Moves ' + moves
    this.counter.color = moves < 5 ? '#c8342b' : '#123f63'
  }
  toggle(key: Option) {
    this.switches.find((s) => s.key === key)?.toggle(this.save.data[key])
    if (this.save.data.reduced) this.animatePanel(570)
  }
  animatePanel(dt: number) {
    if (this.picker) return this.picker.draw(dt)
    if (!this.sheet) return false
    let changed = this.panelAge < 570
    if (changed) {
      this.panelAge = Math.min(570, this.panelAge + dt)
      showSheet(this.sheet, this.panelAge, this.save.data.reduced)
    }
    for (const control of this.switches) if (control.draw(dt)) changed = true
    return changed
  }
  show(mode: '' | 'settings' | 'pause') {
    const returning = !!this.picker
    this.picker = null
    this.panel.destroyChildren()
    this.panel.graphics.clear()
    this.sheet = null
    this.switches = []
    this.panelOffset = mode === 'settings' ? 80 : 0
    if (!mode) return
    this.panel.graphics.drawRect(-1500, -1000, 3750, 3600, shade)
    const pause = mode === 'pause'
    const content = layer(this.panel)
    content.y = this.panelOffset
    const n = (this.sheet = layer(content))
    const height = pause ? 777 : 584
    const cy = 304 + height / 2
    n.pivot(375, cy)
    n.pos(375, cy)
    const g = n.graphics
    pic(g, 'panel', 375, cy, 618, height)
    menuTitle(n, pause ? 'Paused' : 'Settings', 334, 380)
    closeButton(g, 624, 353)
    for (const { key, title, y } of menuRows) {
      const t = label(n, 231, y - 2, 36, '#123f63', 194)
      t.align = 'left'
      t.pivotX = 0
      t.text = title
      this.switches.push(new ClothSwitch(n, key, y, this.save.data[key]))
    }
    for (const y of [507, 611]) for (let x = 144; x < 604; x += 16) g.drawLine(x, y, x + 8, y, '#e4b778', 2)
    pic(g, 'patch0', 375, resumeY, 435, 113)
    label(n, 375, resumeY - 5, 44, '#123f63').text = pause ? 'Resume' : 'Done'
    if (pause) {
      skinButton(n, pauseSkinsY)
      label(n, 270, navigationY, 31, '#bf404e', 180).text = 'Restart'
      label(n, 485, navigationY, 31, '#123f63', 180).text = 'Home'
      g.drawLine(375, navigationY - 16, 375, navigationY + 16, '#dba35d', 3)
    }
    this.panelAge = 0
    this.animatePanel(returning || this.save.data.reduced ? 570 : 0)
  }
}
