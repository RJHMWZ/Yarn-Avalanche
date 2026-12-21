import { Direction } from '../board/GravitySystem'
import { Plan, Weave } from '../board/Weave'
import type { Mirror } from '../core/Campaign'
import { G, layout, pic, X, Y } from '../ui/Art'
import { imp } from '../ui/ImpFaces'

const angle = (direction: Direction) => (({ up: 0, right: 1, down: 2, left: 3 })[direction] * Math.PI) / 2

// Travel around a quarter of the board, then point toward the new landing edge.
export function turnArrow(g: G, from: Direction, progress: number) {
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(angle(from))
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 36
    g.drawCircle(274 * Math.sin(a), -274 * Math.cos(a), 5, '#83ffff', '#12445d', 2)
  }
  g.rotate((progress * Math.PI) / 2)
  g.translate(0, -274)
  pic(g, 'halo', 0, 0, 152, 152, 0.96, '#11ffff')
  g.drawCircle(0, 0, 43, '#103955', '#91ffff', 5)
  pic(g, 'chevron', 0, -10, 51, 34)
  pic(g, 'chevron', 0, 12, 44, 30)
  g.restore()
}

function current(g: G, direction: Direction, time: number) {
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(angle(direction))
  const shift = Math.sin(time / 180)
  for (const x of [-348, 348]) for (const y of [-146, 146]) pic(g, 'halo', x, y, 65, 122, 0.83, '#00fff3')
  for (const x of [-348, 348]) {
    for (const y of [-146, 146]) {
      for (let i = -1; i <= 1; i++)
        pic(g, 'chevron', x, y + i * 21 - shift * 7, 39, 26, 0.84 + 0.16 * Math.cos(i + time / 130))
    }
  }
  g.restore()
}

export function gravityGuide(g: G, direction: Direction, flow: number) {
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(angle(direction))
  for (const x of [-212, 212]) {
    const y = 185 - flow * 370
    pic(g, 'halo', x, y, 126, 210, 0.88, '#11faff')
    for (let j = -1; j <= 1; j++) pic(g, 'chevron', x, y + j * 35, 69, 46, 0.87 - j * 0.13)
  }
  g.restore()
}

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
  twinX: [['x', -164], ['x', 164]],
  twinY: [['y', -164], ['y', 164]],
}
const tilt = { x: Math.PI / 2, y: 0, diagonal: Math.PI / 4, anti: -Math.PI / 4 }

function seam(g: G, axis: Axis, t: number, offset = 0) {
  const diagonal = axis === 'diagonal' || axis === 'anti'
  const span = diagonal ? 656 * Math.SQRT2 : 656
  g.save()
  g.translate(375 + (axis === 'x' ? offset : 0), layout.top + 328 + (axis === 'y' ? offset : 0))
  g.rotate(tilt[axis])
  // Leave the centre of each diagonal square clear for faces.
  if (diagonal) {
    for (let i = -4; i <= 4; i++) {
      const edge = Math.abs(i) === 4
      const x = (i * span) / 8 - (edge ? Math.sign(i) * 17 : 0)
      const w = edge ? 34 : 68
      g.drawLine(x - w / 2, 0, x + w / 2, 0, '#143657', 7)
      for (let j = 0; j < w; j += 17) g.drawLine(x - w / 2 + j, 0, x - w / 2 + j + 12, 0, '#82ffff', 4)
    }
  } else pic(g, 'mirror', 0, 0, span, 10)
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

export function drawWeave(
  g: G,
  weave: Weave,
  plan: Plan,
  now: number,
  reduced: boolean,
  placing: boolean,
  tray?: { g: G; weave: Weave },
) {
  const t = reduced ? 0 : now
  const { direction, mirror } = weave
  if (direction !== 'down' || weave.spinning) current(g, direction, t)
  const shown = tray?.weave ?? weave
  if (shown.mirror && shown.nextMirror) forecast(tray?.g ?? g, shown.mirror, shown.nextMirror)
  if (mirror) {
    const rotary = mirror === 'point' || mirror === 'pinwheel'
    if (!rotary) for (const [axis, offset] of seams[mirror]) seam(g, axis, t, offset)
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
    if (rotary) {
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
}
