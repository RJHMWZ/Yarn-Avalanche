import { label, layer, layout, pic } from './Art'
import { clamp } from '../core/GameConfig'
import { last } from '../core/Levels'

export type DebugAction = 'play' | 'auto' | 'moves' | 'tools' | 'win' | 'lose' | 'reset' | 'stop' | 'close'
type Hit = { x: number; y: number; width: number; run: () => void }

export class DebugPanel {
  private button: Laya.Sprite
  private caption: Laya.Text
  private panel: Laya.Sprite
  private hits: Hit[] = []
  private selected = 1
  private speedIndex = 1
  continuous = false
  get speed() {
    return [0.75, 1, 1.5][this.speedIndex]
  }
  get opened() {
    return !!this.panel?.visible
  }
  attach(parent: Laya.Sprite) {
    this.hits = []
    this.button = layer(parent)
    pic(this.button.graphics, 'patch2', 0, 0, 140, 70)
    this.caption = label(this.button, 0, -3, 27, '#fffdf2', 144)
    this.caption.stroke = 3
    this.caption.strokeColor = '#17577f'
    this.panel = layer(parent)
    this.panel.visible = false
  }
  layout(y: number, progress: string, paused: boolean) {
    this.button.visible = !paused
    this.button.pos(655, y)
    this.panel.y = layout.mid
    this.caption.text = progress ? 'II  ' + progress : 'DEBUG'
  }
  tap(
    x: number,
    y: number,
    id: number,
    ready: boolean,
    running: boolean,
    dispatch: (action: DebugAction, level: number) => void,
  ) {
    if (!this.opened) {
      if (Math.abs(x - this.button.x) > 76 || Math.abs(y - this.button.y) > 45) return false
      this.selected = id
      this.panel.visible = true
    } else {
      const hit = this.hits.find(
        (b) => Math.abs(x - b.x) <= b.width / 2 && Math.abs(y - layout.mid - b.y) <= 42,
      )
      if (hit) hit.run()
      else if (Math.abs(x - 375) > 337 || Math.abs(y - layout.mid - 667) > 515) this.panel.visible = false
      return true
    }
    const n = this.panel
    const draw = (confirmReset = false) => {
      n.destroyChildren()
      this.hits = []
      const g = n.graphics
      g.clear()
      g.drawRect(-1500, -1500, 3750, 4200, 'rgba(20,18,26,0.62)')
      pic(g, 'panel', 375, 667, 674, 1030)
      const text = (s: string, x: number, y: number, size = 32, color = '#fff8df', width = 640) => {
        label(n, x, y, size, color, width).text = s
      }
      const button = (
        s: string,
        x: number,
        y: number,
        width: number,
        run: () => void,
        color = 0,
        enabled = true,
      ) => {
        pic(g, 'patch' + color, x, y, width, 83, enabled ? 1 : 0.33)
        text(s, x, y - 3, 29, enabled ? (color === 3 ? '#794529' : '#fffdf4') : '#dab7ce', width)
        if (enabled) this.hits.push({ x, y, width, run })
      }
      const act = (action: DebugAction) => () => {
        n.visible = false
        dispatch(action, this.selected)
      }
      if (confirmReset) {
        text('Reset game data?', 375, 480, 48)
        text('Erase all levels, stars, scores and settings?', 375, 584, 28)
        text('This cannot be undone.', 375, 642, 30, '#ff9fa5')
        button('Cancel', 229, 797, 272, () => draw())
        button('Reset all', 521, 797, 272, act('reset'), 1)
        return
      }
      pic(g, 'patch2', 375, 227, 326, 96)
      text('Debug', 375, 222, 44, '#fffbed')
      text('Level changes and wins update your save', 375, 300, 26, '#e9c0ff')
      text('Level ' + this.selected, 375, 390, 37)
      for (const step of [-10, -1, 1, 10]) {
        const next = clamp(this.selected + step, 1, last)
        button(
          (step > 0 ? '+' : '') + step,
          375 + Math.sign(step) * (Math.abs(step) === 10 ? 238 : 137),
          390,
          94,
          () => {
            this.selected = next
            draw()
          },
          3,
          next !== this.selected,
        )
      }
      button('Set level', 229, 499, 272, act('play'), 2)
      button('Auto play', 521, 499, 272, act('auto'))
      text('Auto play starts from the first move', 375, 564, 24)
      button(
        'Speed  ' + this.speed + 'x',
        229,
        641,
        272,
        () => {
          this.speedIndex = (this.speedIndex + 1) % 3
          draw()
        },
        3,
      )
      button(
        this.continuous ? 'To level 50' : 'One level',
        521,
        641,
        272,
        () => {
          this.continuous = !this.continuous
          draw()
        },
        3,
      )
      text('Current level  ' + id, 375, 732, 30)
      const live = ready && !running
      button('+5 moves', 229, 807, 272, act('moves'), 2, live && id > 2)
      button('Refill tools', 521, 807, 272, act('tools'), 2, live && id > 2)
      button('Win level', 229, 901, 272, act('win'), 0, live)
      button('Lose level', 521, 901, 272, act('lose'), 1, live && id > 2)
      button('Reset data', 375, 1000, 564, () => draw(true), 1)
      if (running) button('Take over', 229, 1097, 272, act('stop'), 2)
      button(running ? 'Resume' : 'Close', running ? 521 : 375, 1097, running ? 272 : 410, act('close'))
    }
    draw()
    return true
  }
}
