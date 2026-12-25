import { label, layer, layout, pic } from './Art'
import { last } from '../core/Levels'

export type DebugAction = 'play' | 'auto' | 'stop' | 'win' | 'lose'
type Hit = { x: number; y: number; width: number; height: number; run: () => void }

export class DebugPanel {
  private button: Laya.Sprite
  private caption: Laya.Text
  private panel: Laya.Sprite
  private hits: Hit[] = []
  private selected = 1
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
  layout(y: number, progress: string, paused: boolean, home = false) {
    this.button.visible = !paused
    const scale = home ? 0.72 : 1
    this.button.scale(scale, scale)
    this.button.pos(home ? 558 : 655, y)
    this.panel.y = layout.mid
    this.caption.text = progress ? 'II  ' + progress : 'DEBUG'
  }
  tap(
    x: number,
    y: number,
    id: number,
    running: boolean,
    dispatch: (action: DebugAction, level: number) => void,
  ) {
    const n = this.panel
    if (this.opened) {
      const hit = this.hits.find(
        (b) => Math.abs(x - b.x) <= b.width / 2 && Math.abs(y - n.y - b.y) <= b.height / 2,
      )
      if (hit) hit.run()
      else if (Math.abs(x - 375) > 337 || Math.abs(y - n.y - 667) > 515) n.visible = false
      return true
    }
    if (Math.abs(x - this.button.x) > 76 * this.button.scaleX || Math.abs(y - this.button.y) > 45) return false
    n.visible = true
    this.selected = id
    this.hits = []
    n.destroyChildren()
    const g = n.graphics
    g.clear()
    g.drawRect(-1500, -1500, 3750, 4200, 'rgba(20,18,26,0.62)')
    pic(g, 'panel', 375, 667, 674, 1030)
    const button = (
      title: string,
      x: number,
      y: number,
      width: number,
      height: number,
      color: number,
      run: () => void,
    ) => {
      const node = layer(n)
      node.pos(x, y)
      pic(node.graphics, 'patch' + color, 0, 0, width, height)
      const text = label(node, 0, -3, 29, color === 3 ? '#794529' : '#fffdf4', width)
      text.text = title
      this.hits.push({ x, y, width, height, run })
      return { node, text }
    }
    const act = (action: DebugAction) => {
      n.visible = false
      dispatch(action, this.selected)
    }
    const title = label(n, 375, 223, 39)
    button('×', 620, 226, 82, 66, 1, () => {
      n.visible = false
    })
    const play = button('Set level', 229, 991, 274, 82, 2, () => act('play'))
    const stop = () => running && this.selected === id
    const auto = button('Auto play', 521, 991, 274, 82, 0, () => act(stop() ? 'stop' : 'auto'))
    button('Win level', 229, 1084, 274, 82, 3, () => act('win'))
    button('Lose level', 521, 1084, 274, 82, 1, () => act('lose'))

    // Only repaint the old and new selections when switching between numbers.
    const cells: ReturnType<typeof button>[] = []
    const highlight = (level: number, on: boolean) => {
      const { node, text } = cells[level - 1]
      node.graphics.clear()
      pic(node.graphics, on ? 'patch3' : 'patch2', 0, 0, 106, 61)
      text.color = on ? '#794529' : '#fffdf4'
    }
    const select = (level: number) => {
      if (level !== this.selected) highlight(this.selected, false)
      this.selected = level
      highlight(level, true)
      title.text = 'Level ' + level
      play.text.text = 'Play ' + level
      auto.text.text = stop() ? 'Stop auto' : 'Auto play'
    }
    for (let i = 0; i < last; i++) {
      cells.push(
        button(String(i + 1), 143 + (i % 5) * 116, 294 + Math.floor(i / 5) * 68, 106, 61, 2, () =>
          select(i + 1),
        ),
      )
    }
    select(id)
    return true
  }
}
