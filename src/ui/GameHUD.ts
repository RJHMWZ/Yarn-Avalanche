import { label, layout, layer, pic, pill, formatScore } from './Art'
import { SaveManager } from '../services/AudioManager'
import { wave } from '../core/GameConfig'
export const menuRows = [
  { key: 'music', title: 'Music', y: 580 },
  { key: 'shake', title: 'Shake', y: 670 },
] as const
export const resumeY = 780
export const navigationY = 870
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
  age = 0
  value = 0
  panelMode = ''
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
    this.score = label(parent, 201, 0, 32, '#70331e', 158)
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
    pic(g, 'star', 107, row - 3, 45)
    this.counter.y = this.score.y = row - 3
    pic(g, 'pause', this.pauseX, y, 84, 87)
  }
  update(total: number, moves: number, dt: number) {
    this.counter.text = 'Moves ' + moves
    this.counter.color = moves < 5 ? '#c8342b' : '#70331e'
    if (this.value !== total) {
      this.value = total
      this.age = 0
      this.score.text = formatScore(total)
      this.score.fontSize = Math.min(32, Math.floor(218 / this.score.text.length))
    }
    if (!this.score.text) this.score.text = '0'
    this.age += dt
    const s = 1 + 0.14 * wave(this.age / 235)
    this.score.scale(s, s)
  }
  show(mode: '' | 'settings' | 'pause') {
    if (mode === this.panelMode) return
    this.panelMode = mode
    this.panel.destroyChildren()
    const g = this.panel.graphics
    g.clear()
    if (!mode) return
    const data = this.save.data
    g.drawRect(-1500, -1000, 3750, 3600, 'rgba(18,28,41,0.59)')
    pic(g, 'panel', 375, mode === 'pause' ? 672 : 632, 624, mode === 'pause' ? 550 : 470)
    const text = (v: string, y: number, size = 35, color = '#663925', x = 375) => {
      label(this.panel, x, y, size, color).text = v
    }
    text(mode === 'settings' ? 'Settings' : 'Paused', 482, 54)
    for (const { key, title, y } of menuRows) {
      text(title, y, 32, '#65402b', 267)
      const on = data[key]
      pill(g, 425, y - 27, 153, 54, on ? '#12847a' : '#ab775b')
      text(on ? 'On' : 'Off', y, 27, '#fff9e3', 501)
    }
    pill(g, 167, resumeY - 36, 416, 92, '#105652')
    pill(g, 167, resumeY - 42, 416, 89, '#16957f')
    text(mode === 'settings' ? 'Done' : 'Resume', resumeY, 41, '#fffbe9')
    if (mode === 'pause') {
      text('Restart', navigationY, 31, '#673827', 270)
      text('Home', navigationY, 31, '#13756a', 485)
    }
  }
}
