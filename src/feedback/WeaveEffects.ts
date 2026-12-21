import { Direction } from '../board/GravitySystem'
import { Plan, Weave } from '../board/Weave'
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

function seam(g: G, axis: Exclude<Weave['mirror'], 'cross'>, t: number) {
  const diagonal = axis === 'diagonal' || axis === 'anti'
  const span = diagonal ? 656 * Math.SQRT2 : 656
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(({ x: 2, y: 0, diagonal: 1, anti: -1 }[axis] * Math.PI) / 4)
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

export function drawWeave(g: G, weave: Weave, plan: Plan, now: number, reduced: boolean, placing: boolean) {
  const t = reduced ? 0 : now
  const direction = weave.direction
  if (direction !== 'down' || weave.spinning) current(g, direction, t)
  if (weave.mirror) {
    if (weave.mirror === 'cross') {
      seam(g, 'x', t)
      seam(g, 'y', t)
    } else seam(g, weave.mirror, t)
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
  }
}
