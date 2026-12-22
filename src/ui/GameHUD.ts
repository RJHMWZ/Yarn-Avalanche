import { label, layout, layer, pic, pill, formatScore, peek, G } from './Art'
import { hitsSkinButton, skinButton, SkinPicker } from './SkinPicker'
import { SaveManager } from '../services/AudioManager'
import { wave, back, clamp } from '../core/GameConfig'
export const menuRows = [
  { key: 'music', title: 'Music', y: 559 },
  { key: 'shake', title: 'Shake', y: 663 },
] as const
export const resumeY = 780
const pauseSkinsY = resumeY + 118
export const navigationY = pauseSkinsY + 92
type Option = (typeof menuRows)[number]['key']

function optionIcon(g: G, key: Option) {
  pic(g, key === 'music' ? 'badge2' : 'badge1', 0, 0, 81, 83)
  const white = '#fffbe8'
  if (key === 'music') {
    g.drawPoly(0, -2, [-12, -13, 17, -20, 17, 8, 12, 8, 12, -10, -7, -6, -7, 13, -12, 13], white)
    g.drawCircle(-15, 11, 7, white)
    g.drawCircle(9, 6, 7, white)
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
    this.state = label(this.track, 0, -3, 30, '#fffce8', 85)
    this.state.stroke = 2
    this.knob = layer(this.track)
    const g = this.knob.graphics
    pic(g, 'eye', 0, -2, 61)
    pic(g, 'iris', 0, -2, 34)
    this.from = this.position = Number(on)
    this.paint()
    this.draw(0)
  }
  private paint() {
    const g = this.track.graphics
    g.clear()
    if (this.on) pic(g, 'patch0', 0, 1, 183, 78)
    else pic(g, 'patch3', 0, 1, 183, 78, 1, '#b7866c')
    this.state.text = this.on ? 'On' : 'Off'
    this.state.strokeColor = this.on ? '#075b52' : '#70402a'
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
  private eyes: Laya.Sprite
  private gazeX = NaN
  private gazeY = NaN
  private gazeTop = NaN
  private shownMoves = NaN
  private sheet: Laya.Sprite
  private mascot: Laya.Sprite
  private switches: ClothSwitch[] = []
  private panelAge = 0
  constructor(
    parent: Laya.Sprite,
    private save: SaveManager,
    level: number,
  ) {
    this.base = layer(parent)
    this.eyes = layer(parent)
    this.levelText = label(parent, 375, 0, 42, '#fffbe7', 260)
    this.levelText.text = 'Level ' + level
    this.levelText.stroke = 3
    this.levelText.strokeColor = '#09594f'
    this.score = label(parent, 161, 0, 32, '#70331e', 176)
    this.setScore(save.data.rankScore)
    this.counter = label(parent, layout.movesX, 0, 32, '#70331e', 224)
  }
  buildPanel(parent: Laya.Sprite) {
    this.panel = layer(parent)
  }
  hitsPause(x: number, y: number) {
    return Math.hypot(x - this.pauseX, y - this.pauseY) < 54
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
    for (const side of [-1, 1]) {
      g.save()
      g.translate(375, y + 9)
      g.scale(side, 1)
      pic(g, 'horn', -171, 0, 124, 133)
      g.restore()
    }
    pic(g, 'patch0', 375, y - 24, 252, 82)
    this.levelText.y = y - 28
    const row = layout.head + 176
    for (const x of [140, layout.movesX]) {
      pill(g, x - 125, row - 42, 250, 84, '#250e42')
      pill(g, x - 120, row - 38, 240, 74, '#ac693e')
      pill(g, x - 119, row - 38, 238, 69, '#ffedbd')
      pic(g, 'patch3', x, row - 1, 238, 70, 1, '#ffe2b6')
    }
    pic(g, 'star', 54, row - 3, 39)
    this.counter.y = this.score.y = row - 3
    pic(g, 'pause', this.pauseX, y, 84, 87)
  }
  // The face sits behind the lip so its eyes can pop up without covering a cell.
  watch(now: number, x: number, y: number, excited: boolean, reduced: boolean) {
    const blink = reduced || excited ? 0 : wave(((now + 830) % 4100) / 145)
    const still = !excited && blink < 0.0001
    if (still && this.gazeX === x && this.gazeY === y && this.gazeTop === layout.top) return
    this.gazeX = still ? x : NaN
    this.gazeY = y
    this.gazeTop = layout.top
    const g = this.eyes.graphics
    g.clear()
    const pop = reduced || !excited ? 0 : 1 + 0.12 * Math.sin(now * 0.026)
    for (const side of [1, -1]) {
      const cx = side < 0 ? 330 : 434
      const cy = layout.top - (side < 0 ? 90 : 80) - 9 * pop
      const size = (side < 0 ? 140 : 112) + 12 * pop
      const open = 1 - 0.93 * blink
      const dx = x - cx,
        dy = Math.max(60, y - cy)
      const reach = (size * 0.14) / Math.hypot(dx, dy)
      const iris = size * (excited ? 0.32 : 0.46)
      pic(g, 'eye', cx, cy, size, size * open)
      pic(
        g,
        excited ? 'frenzy' : 'iris',
        cx + dx * reach - side * 6,
        cy + dy * reach * open,
        iris,
        iris * open,
      )
    }
  }
  setScore(points: number) {
    this.score.text = formatScore(points)
    this.score.fontSize = Math.min(32, Math.floor(290 / this.score.text.length))
  }
  update(moves: number) {
    if (this.shownMoves === moves) return
    this.shownMoves = moves
    this.counter.text = 'Moves ' + moves
    this.counter.color = moves < 5 ? '#c8342b' : '#70331e'
  }
  toggle(key: Option) {
    this.switches.find((s) => s.key === key)?.toggle(this.save.data[key])
  }
  animatePanel(dt: number) {
    if (this.picker) return this.picker.draw(dt)
    if (!this.sheet) return false
    let changed = this.panelAge < 570
    if (changed) {
      this.panelAge = Math.min(570, this.panelAge + dt)
      const s = 0.88 + 0.12 * back(this.panelAge / 340)
      this.sheet.scale(s, s)
      this.mascot.y = 67 * (1 - back((this.panelAge - 140) / 430))
    }
    for (const control of this.switches) if (control.draw(dt)) changed = true
    return changed
  }
  show(mode: '' | 'settings' | 'pause') {
    const returning = !!this.picker
    this.picker = null
    this.panel.destroyChildren()
    this.panel.graphics.clear()
    this.sheet = this.mascot = null
    this.switches = []
    if (!mode) return
    this.panel.graphics.drawRect(-1500, -1000, 3750, 3600, 'rgba(19,8,39,0.82)')
    const pause = mode === 'pause'
    const n = (this.sheet = layer(this.panel))
    const height = pause ? 674 : 484
    const cy = 405 + height / 2
    n.pivot(375, cy)
    n.pos(375, cy)
    const g = n.graphics
    pic(g, 'panel', 375, cy, 618, height)
    const title = (v: string, y: number, size: number) => {
      const t = label(n, 375, y, size, '#fffbe7')
      t.text = v
      t.stroke = 3
      t.strokeColor = '#12594f'
    }
    this.mascot = layer(n)
    peek(this.mascot.graphics, 421, 425)
    for (const side of [-1, 1]) {
      const x = 375 + side * 221
      pic(g, 'ball' + (side < 0 ? 0 : 3), x, 407, 78)
      pic(g, 'ball' + (side < 0 ? 1 : 2), x - side * 53, 390, 60)
      pic(g, 'star', 375 + side * 127, 340, 44)
      pic(g, 'shine', 375 + side * 176, 322, 22)
    }
    pic(layer(n).graphics, 'patch0', 375, 440, 439, 120)
    title(pause ? 'Paused' : 'Settings', 434, 53)
    for (const { key, title, y } of menuRows) {
      const t = label(n, 237, y - 2, 39, '#fff6d9', 174)
      t.align = 'left'
      t.pivotX = 0
      t.text = title
      this.switches.push(new ClothSwitch(n, key, y, this.save.data[key]))
    }
    for (let x = 144; x < 604; x += 16) g.drawLine(x, 610, x + 8, 610, '#9c68b2', 2)
    pic(g, 'patch0', 375, resumeY, 435, 113)
    title(pause ? 'Resume' : 'Done', resumeY - 5, 44)
    if (pause) {
      skinButton(n, pauseSkinsY)
      label(n, 270, navigationY, 31, '#ffb5db', 180).text = 'Restart'
      label(n, 485, navigationY, 31, '#80ffe0', 180).text = 'Home'
      g.drawLine(375, navigationY - 16, 375, navigationY + 16, '#9c68b2', 3)
    }
    this.panelAge = 0
    this.animatePanel(returning ? 570 : 0)
  }
}
