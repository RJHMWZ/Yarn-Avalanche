import { Plan, Weave } from '../board/Weave'
import type { Mirror } from '../core/Campaign'
import { G, layer, layout, pic, X, Y } from '../ui/Art'
import { imp } from '../ui/ImpFaces'

type Axis = 'x' | 'y' | 'diagonal' | 'anti'
type Rotation = 'point' | 'pinwheel'

// Share the same seam geometry between the board and the tray's miniature boards.
const seams: Record<Exclude<Mirror, Rotation>, [Axis, number?][]> = {
  x: [['x']],
  y: [['y']],
  cross: [['x'], ['y']],
  diagonal: [['diagonal']],
  anti: [['anti']],
  saltire: [['diagonal'], ['anti']],
  twinX: [
    ['x', -164],
    ['x', 164],
  ],
  twinY: [
    ['y', -164],
    ['y', 164],
  ],
}
const tilt = { x: Math.PI / 2, y: 0, diagonal: Math.PI / 4, anti: -Math.PI / 4 }

function seam(g: G, axis: Axis, t: number, offset = 0, part: 'base' | 'lights' | 'both' = 'both') {
  const diagonal = axis === 'diagonal' || axis === 'anti'
  const span = diagonal ? 656 * Math.SQRT2 : 656
  g.save()
  g.translate(375 + (axis === 'x' ? offset : 0), layout.top + 328 + (axis === 'y' ? offset : 0))
  g.rotate(tilt[axis])
  // Leave the centre of each diagonal square clear for faces.
  if (part !== 'lights' && diagonal) {
    for (let i = -4; i <= 4; i++) {
      const edge = Math.abs(i) === 4
      const x = (i * span) / 8 - (edge ? Math.sign(i) * 17 : 0)
      const w = edge ? 34 : 68
      g.drawLine(x - w / 2, 0, x + w / 2, 0, '#143657', 7)
      for (let j = 0; j < w; j += 17) g.drawLine(x - w / 2 + j, 0, x - w / 2 + j + 12, 0, '#82ffff', 4)
    }
  } else if (part !== 'lights') pic(g, 'mirror', 0, 0, span, 10)
  if (part === 'base') {
    g.restore()
    return
  }
  for (const side of [-1, 1]) {
    const x = side * (span / 2 - ((t * 0.16) % span))
    const alpha = diagonal ? Math.cos((8 * Math.PI * x) / span) ** 2 : 0.8
    pic(g, 'halo', x, 0, 90, 40, alpha * 0.72, '#5dfdff')
    pic(g, 'shine', x, 0, 39, 19, alpha)
    const end = side * (span / 2 - (diagonal ? 18 : 1))
    pic(g, 'halo', end, 0, 68, 68, 0.9, '#33e2ff')
    pic(g, 'shine', end, 0, 38)
  }
  g.restore()
}

// The hub fits between the four central faces. Each arrow spans one rotation.
function orbit(g: G, mirror: Rotation, ink: string) {
  const half = mirror === 'point'
  const arc = half ? [-16, -12, -10, -20, 0, -20, 16, -20, 20, -3] : [11, -17, 18, -13, 20, -3]
  g.drawCircle(0, 0, 6, ink)
  for (let i = 0; i < (half ? 2 : 4); i++) {
    g.drawCurves(0, 0, arc, ink, 5)
    g.drawPoly(0, 0, [12, -5, 27, -5, 19, 8], ink)
    g.rotate(half ? Math.PI : Math.PI / 2)
  }
}

function traySymbol(g: G, mirror: Mirror, x: number, y: number, ink: string) {
  g.save()
  g.translate(x, y)
  g.drawRoundRect(-16, -16, 32, 32, 6, 6, 6, 6, '#13203c', ink, 2)
  if (mirror === 'point' || mirror === 'pinwheel') {
    g.scale(0.5, 0.5)
    orbit(g, mirror, ink)
  } else {
    for (const [axis, offset = 0] of seams[mirror]) {
      const d = (offset / 328) * 12
      if (axis === 'x') g.drawLine(d, -12, d, 12, ink, 4)
      else if (axis === 'y') g.drawLine(-12, d, 12, d, ink, 4)
      else {
        const dy = axis === 'diagonal' ? 9 : -9
        g.drawLine(-9, -dy, 9, dy, ink, 4)
      }
    }
  }
  g.restore()
}

function forecast(g: G, current: Mirror, next: Mirror) {
  // On the stitched lower lip, below even a five-cell piece and above Undo.
  // Avoid nested translations, which can reset the origin in Laya WebGL.
  const y = layout.tray + layout.trayHeight * 0.4
  g.drawRoundRect(316, y - 20, 118, 40, 11, 11, 11, 11, '#29143f', '#cf84ed', 2)
  traySymbol(g, current, 339, y, '#82ffff')
  for (const x of [370, 380]) g.drawLines(x, y, [-5, -9, 5, 0, -5, 9], '#fff6ca', 4)
  traySymbol(g, next, 411, y, '#ffda71')
}

// A settling board puts the old mirror below the effects and the new forecast on the tray.
export function settlingWeave(board: G, tray: G, old: Weave, next: Weave, t: number) {
  if (next.mirror && next.nextMirror) forecast(tray, next.mirror, next.nextMirror)
  const { mirror } = old
  if (!mirror) return
  if (mirror === 'point' || mirror === 'pinwheel') echoes(board, mirror, null, t, false)
  else for (const [axis, offset] of seams[mirror]) seam(board, axis, t, offset)
}

// Preserve the order of intersecting seams. Only the lights and the reflected
// piece move. The dashed line and the tray symbols can keep their geometry.
export class WeaveView {
  readonly node: Laya.Sprite
  readonly overlay: G
  private axes: { base: G; lights: G }[] = []
  private previous: Weave
  private top = -1
  private tray = -1
  constructor(parent: Laya.Sprite) {
    this.node = layer(parent)
    for (let i = 0; i < 2; i++)
      this.axes.push({ base: layer(this.node).graphics, lights: layer(this.node).graphics })
    this.overlay = layer(this.node).graphics
  }
  draw(weave: Weave, plan: Plan, t: number, placing: boolean) {
    this.node.visible = true
    const { mirror, nextMirror } = weave
    const axes = mirror && mirror !== 'point' && mirror !== 'pinwheel' ? seams[mirror] : null
    if (this.previous !== weave || this.top !== layout.top || this.tray !== layout.tray) {
      this.previous = weave
      this.top = layout.top
      this.tray = layout.tray
      for (const { base } of this.axes) base.clear()
      if (mirror && nextMirror) forecast(this.axes[0].base, mirror, nextMirror)
      axes?.forEach(([axis, offset], i) => seam(this.axes[i].base, axis, 0, offset, 'base'))
    }
    for (let i = 0; i < this.axes.length; i++) {
      const g = this.axes[i].lights
      if (g.cmds.length) g.clear()
      if (axes?.[i]) seam(g, axes[i][0], t, axes[i][1], 'lights')
    }
    if (this.overlay.cmds.length) this.overlay.clear()
    if (mirror) echoes(this.overlay, mirror, plan, t, placing)
  }
}

function echoes(g: G, mirror: Mirror, plan: Plan, t: number, placing: boolean) {
  if (plan) {
    for (const i of plan.echoes) {
      const x = X(i),
        y = Y(i)
      if (!placing) {
        pic(g, 'b' + plan.board[i], x, y, 80, 80, 0.82)
        pic(g, 'halo', x, y, 119, 119, 0.33, '#51fff7')
      }
      pic(g, 'shine', x + 28, y - 26, 25 + 8 * Math.sin(t / 100))
    }
    for (const i of plan.echoes)
      g.drawRoundRect(X(i) - 38, Y(i) - 38, 76, 76, 12, 12, 12, 12, null, '#82ffff', 4)
    if (plan.echoes.length && !placing) {
      const i = plan.echoes[0]
      imp(g, plan.board[i], X(i), Y(i), 66, 5)
    }
  }
  // Keep the arrow count readable even if a copy touches the central joint.
  if (mirror === 'point' || mirror === 'pinwheel') {
    g.save()
    g.translate(375, layout.top + 328)
    pic(g, 'halo', 0, 0, 114, 114, 0.65 + 0.15 * Math.cos(t / 320), '#25ffff')
    g.drawCircle(0, 0, 30, '#123150', '#65eaf6', 2)
    g.rotate(t * 0.00055)
    orbit(g, mirror, '#8fffff')
    pic(g, 'shine', 0, 0, 25)
    g.restore()
  }
}
