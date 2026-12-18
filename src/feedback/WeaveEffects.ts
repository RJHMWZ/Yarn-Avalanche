import { Direction } from '../board/GravitySystem'
import { Plan, Trigger, Weave } from '../board/Weave'
import { clamp, ease, wave } from '../core/GameConfig'
import { G, layout, pic, X, Y } from '../ui/Art'
import { imp } from '../ui/ImpFaces'

const icons = { bomb: 'tool4', bolt: 'bolt', chomp: 'tool3' }
const glow = { bomb: '#ff663b', bolt: '#ffe931', chomp: '#5fffa0' }

function current(g: G, direction: Direction, time: number) {
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(({ up: 0, right: 1, down: 2, left: 3 }[direction] * Math.PI) / 2)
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

function seam(g: G, axis: Exclude<Weave['mirror'], 'cross'>, t: number) {
  const diagonal = axis === 'diagonal' || axis === 'anti'
  const span = diagonal ? 656 * Math.SQRT2 : 656
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(({ x: 2, y: 0, diagonal: 1, anti: -1 }[axis] * Math.PI) / 4)
  // Leave the centre of each diagonal square clear for faces and monster icons.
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
  for (const { cell, kind } of weave.nests) {
    const active = plan?.triggers.find((n) => n.cell === cell)
    const pulse = Math.sin(t * 0.007 + cell)
    const x = X(cell),
      y = Y(cell)
    const size = active ? 84 : 62 + 4 * pulse
    if (active) {
      for (const i of active.targets) pic(g, 'halo', X(i), Y(i), 114, 114, 0.52, glow[kind])
      for (const i of active.targets) {
        g.drawRoundRect(X(i) - 38, Y(i) - 38, 76, 76, 12, 12, 12, 12, null, glow[kind], 5)
      }
    }
    pic(g, 'halo', x, y, size * 1.8, size * 1.8, 0.78, glow[kind])
    g.drawCircle(x, y, 35, '#201637', glow[kind], 3)
    pic(g, icons[kind], x, y - 3 * pulse, size)
    if (kind === 'chomp') {
      if (active) pic(g, 'ball' + active.color, x, y + 10, 33)
      else
        for (let j = 0; j < 6; j++) {
          const a = t / 590 + (j * Math.PI) / 3
          pic(g, 'ball' + j, x + Math.sin(a) * 33, y + Math.cos(a) * 33, 16)
        }
    } else pic(g, 'shine', x + 24, y - 26, 23 + pulse * 10)
  }
}

export function drawTriggers(g: G, triggers: Trigger[], t: number, reduced: boolean) {
  if (t > 405) return
  const u = clamp(t / 405),
    fade = 1 - u
  for (const { kind, cell, color, targets } of triggers) {
    const x = X(cell),
      y = Y(cell)
    if (!reduced) {
      if (kind === 'bomb') {
        const radius = 32 + ease(u) * 126
        g.drawCircle(x, y, radius, null, '#ff6835', 15 * fade)
        g.drawCircle(x, y, radius, null, '#fff4bb', 7 * fade)
        for (let j = 0; j < 9; j++) {
          const a = (j * Math.PI * 2) / 9 + u * 0.5
          pic(g, 'shine', x + radius * Math.cos(a), y + radius * Math.sin(a), 45 * fade)
        }
      } else if (kind === 'bolt') {
        for (const side of [-1, 1])
          for (const axis of [0, 1]) {
            let px = x,
              py = y
            for (let j = 1; j <= 18; j++) {
              const d = side * j * 35
              const jitter = 10 * Math.sin(13 * u + j * 2.5)
              const nx = x + (axis ? jitter : d),
                ny = y + (axis ? d : jitter)
              if (nx < 47 || nx > 703 || ny < layout.top || ny > layout.top + 656) break
              g.drawLine(px, py, nx, ny, '#ffad00', 15 * fade)
              g.drawLine(px, py, nx, ny, '#ffffe3', 7 * fade)
              px = nx
              py = ny
            }
          }
      } else {
        for (const i of targets) {
          const a = u * u,
            bend = wave(u) * ((i % 3) - 1) * 43
          pic(g, 'ball' + color, X(i) + (x - X(i)) * a + bend, Y(i) + (y - Y(i)) * a, 39 * wave(u))
        }
      }
    }
    pic(g, 'halo', x, y, 204, 204, fade, glow[kind])
    const size = 81 + (reduced ? 0 : wave(u) * 57)
    pic(g, icons[kind], x, y, size, size, fade)
  }
}
