import { label, layout, layer, pic, pill } from './Art'
import { SaveManager } from '../services/AudioManager'
import { wave } from '../core/GameConfig'
export class GameHUD {
  gain: Laya.Text
  base: Laya.Sprite
  score: Laya.Text
  panel: Laya.Sprite
  age = 0
  value = 0
  panelMode = ''
  constructor(
    parent: Laya.Sprite,
    private save: SaveManager,
  ) {
    this.base = layer(parent)
    this.score = label(parent, 145, 86, 44, '#fff8e2', 137)
    this.gain = label(parent, 125, 164, 32, '#187768', 198)
    this.gain.stroke = 5
    this.gain.strokeColor = '#fff5d7'
    this.score.stroke = 3
    this.score.strokeColor = '#783811'
  }
  buildPanel(parent: Laya.Sprite) {
    this.panel = layer(parent)
  }
  layout() {
    const g = this.base.graphics
    g.clear()
    const y = layout.head + 88
    pic(g, 'tray', 375, layout.tray, 728, 172)
    pic(g, 'score', 125, y, 204, 88)
    pic(g, 'star', 68, y, 53)
    this.score.y = y
    this.gain.y = y + 118
    pic(g, 'pause', 670, y + 19, 84, 87)
  }
  potential(points: number) {
    this.gain.visible = points > 0
    if (points > 0) this.gain.text = '+' + points
  }
  update(total: number, dt: number) {
    if (this.value !== total) {
      this.value = total
      this.age = 0
      this.score.text = String(total).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      this.score.fontSize = total >= 100000 ? 29 : total >= 10000 ? 34 : 42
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
    pic(g, 'panel', 375, 672, 624, 794)
    const text = (v: string, y: number, size = 35, color = '#663925', x = 375) => {
      label(this.panel, x, y, size, color).text = v
    }
    text(mode === 'settings' ? 'Settings' : 'Paused', 373, 54)
    const vals = [data.music, data.sound, data.shake, data.reduced]
    ;['Music', 'Sound', 'Shake', 'Less motion', 'Effects'].forEach((name, i) => {
      const y = 465 + 76 * i
      text(name, y, 32, '#65402b', 267)
      const on = i === 4 || vals[i]
      pill(g, 425, y - 27, 153, 54, on ? '#12847a' : '#ab775b')
      text(i === 4 ? ['Low', 'Medium', 'High'][data.quality] : on ? 'On' : 'Off', y, 27, '#fff9e3', 501)
    })
    pill(g, 167, 861, 416, 92, '#105652')
    pill(g, 167, 855, 416, 89, '#16957f')
    text(mode === 'settings' ? 'Done' : 'Resume', 897, 41, '#fffbe9')
    if (mode === 'pause') {
      text('Restart', 987, 31, '#673827', 270)
      text('Home', 987, 31, '#13756a', 485)
    }
  }
}
