import { label, layout, layer, pic, pill, formatScore, crop, G } from './Art'
import { SaveManager } from '../services/AudioManager'
import { wave, back, clamp } from '../core/GameConfig'
export const menuRows = [
  { key: 'music', title: 'Music', y: 559 },
  { key: 'shake', title: 'Shake', y: 663 },
] as const
export const resumeY = 780
export const navigationY = 870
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
    g.drawCircle(0, 2, 30, '#743919')
    g.drawCircle(0, -2, 30, '#fff4bf')
    g.drawCircle(0, -2, 25, '#f1b962', '#bc7136', 2)
    g.drawCircle(0, -3, 22, '#ffda90', '#fff2c6', 2)
    for (const x of [-8, 8]) for (const y of [-10, 6]) g.drawCircle(x, y, 4, '#8b451d')
    for (const x of [-8, 8]) {
      g.drawLine(x, -10, x, 6, '#914730', 5)
      g.drawLine(x, -11, x, 5, '#ce573a', 3)
    }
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
    if (this.age >= 250 && dt > 0) return
    this.age = Math.min(250, this.age + dt)
    const t = this.age / 250
    this.position = this.from + (Number(this.on) - this.from) * back(t)
    this.knob.pos(-52 + 104 * this.position, -1)
    this.knob.rotation = this.position * 180 - 18
    this.state.alpha = clamp((t - 0.28) / 0.42)
    this.icon.rotation = wave(t) * Math.sin(t * Math.PI * 4) * 11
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
  pending: Laya.Text
  panel: Laya.Sprite
  age = 0
  private runScore = -1
  private sheet: Laya.Sprite
  private puppy: Laya.Sprite
  private switches: ClothSwitch[] = []
  private panelAge = 0
  constructor(
    parent: Laya.Sprite,
    private save: SaveManager,
    level: number,
  ) {
    this.base = layer(parent)
    this.levelText = label(parent, 375, 0, 42, '#fffbe7', 260)
    this.levelText.text = 'Level ' + level
    this.levelText.stroke = 3
    this.levelText.strokeColor = '#09594f'
    this.score = label(parent, 201, 0, 32, '#70331e', 176)
    this.score.text = formatScore(save.data.rankScore)
    this.pending = label(parent, 0, 0, 28, '#087663', 112)
    this.counter = label(parent, 567, 0, 32, '#70331e', 224)
  }
  buildPanel(parent: Laya.Sprite) {
    this.panel = layer(parent)
  }
  hitsPause(x: number, y: number) {
    return Math.hypot(x - this.pauseX, y - this.pauseY) < 54
  }
  layout() {
    const g = this.base.graphics
    g.clear()
    const y = this.pauseY
    pic(g, 'tray', 375, layout.tray, 728, layout.trayHeight)
    pic(g, 'patch0', 375, y, 298, 94)
    this.levelText.y = y - 4
    const row = layout.head + 176
    for (const x of [183, 567]) {
      pill(g, x - 136, row - 36, 272, 78, 'rgba(113,60,28,0.20)')
      pill(g, x - 135, row - 41, 270, 80, '#ac693e')
      pill(g, x - 133, row - 39, 266, 74, '#ffedbd')
      pic(g, 'patch3', x, row + 1, 266, 76, 1, '#ffe2b6')
    }
    pic(g, 'star', 86, row - 3, 41)
    this.counter.y = this.score.y = this.pending.y = row - 3
    pic(g, 'pause', this.pauseX, y, 84, 87)
  }
  update(runScore: number, moves: number, dt: number) {
    this.counter.text = 'Moves ' + moves
    this.counter.color = moves < 5 ? '#c8342b' : '#70331e'
    if (this.runScore !== runScore) {
      this.runScore = runScore
      this.age = 0
      this.pending.visible = runScore > 0
      this.pending.text = '+' + formatScore(runScore)
      const chars = this.score.text.length + (runScore ? this.pending.text.length : 0)
      const size = Math.min(32, Math.floor(310 / chars))
      this.score.fontSize = size
      this.pending.fontSize = Math.min(28, size)
      const gap = runScore ? 12 : 0
      const extraWidth = runScore ? this.pending.textWidth + gap : 0
      this.score.x = 205 - extraWidth / 2
      this.pending.x = 205 + (this.score.textWidth + gap) / 2
    }
    this.age += dt
    const s = 1 + 0.14 * wave(this.age / 235)
    this.pending.scale(s, s)
  }
  toggle(key: Option) {
    this.switches.find((s) => s.key === key)?.toggle(this.save.data[key])
  }
  animatePanel(dt: number) {
    if (!this.sheet) return
    if (this.panelAge < 570) {
      this.panelAge = Math.min(570, this.panelAge + dt)
      const s = 0.88 + 0.12 * back(this.panelAge / 340)
      this.sheet.scale(s, s)
      this.puppy.y = 67 * (1 - back((this.panelAge - 140) / 430))
    }
    for (const control of this.switches) control.draw(dt)
  }
  show(mode: '' | 'settings' | 'pause') {
    this.panel.destroyChildren()
    this.panel.graphics.clear()
    this.sheet = this.puppy = null
    this.switches = []
    if (!mode) return
    this.panel.graphics.drawRect(-1500, -1000, 3750, 3600, 'rgba(28,20,40,0.69)')
    const pause = mode === 'pause'
    const n = (this.sheet = layer(this.panel))
    const cy = pause ? 683 : 647
    n.pivot(375, cy)
    n.pos(375, cy)
    const g = n.graphics
    pic(g, 'panel', 375, cy, 618, pause ? 556 : 484)
    const title = (v: string, y: number, size: number) => {
      const t = label(n, 375, y, size, '#fffbe7')
      t.text = v
      t.stroke = 3
      t.strokeColor = '#12594f'
    }
    this.puppy = layer(n)
    crop(this.puppy.graphics, 'toy7', 263, 250, 224, 224, 0, 0, 1, 0.66)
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
      const t = label(n, 237, y - 2, 39, '#693820', 174)
      t.align = 'left'
      t.pivotX = 0
      t.text = title
      this.switches.push(new ClothSwitch(n, key, y, this.save.data[key]))
    }
    for (let x = 144; x < 604; x += 16) g.drawLine(x, 610, x + 8, 610, '#dfb27d', 2)
    pic(g, 'patch0', 375, resumeY, 435, 113)
    title(pause ? 'Resume' : 'Done', resumeY - 5, 44)
    if (pause) {
      label(n, 270, navigationY, 31, '#793b25', 180).text = 'Restart'
      label(n, 485, navigationY, 31, '#13756a', 180).text = 'Home'
      g.drawLine(375, navigationY - 16, 375, navigationY + 16, '#cb9968', 3)
    }
    this.panelAge = 0
    this.animatePanel(0)
  }
}
