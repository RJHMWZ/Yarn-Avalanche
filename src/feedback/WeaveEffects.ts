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
  for (const x of [-348, 348]) {
    for (const y of [-146, 146]) {
      const shift = Math.sin(time / 180)
      pic(g, 'halo', x, y, 65, 122, 0.83, '#00fff3')
      for (let i = -1; i <= 1; i++)
        pic(g, 'chevron', x, y + i * 21 - shift * 7, 39, 26, 0.84 + 0.16 * Math.cos(i + time / 130))
    }
  }
  g.restore()
}

function seam(g: G, horizontal: boolean, t: number) {
  g.save()
  g.translate(375, layout.top + 328)
  if (horizontal) g.rotate(Math.PI / 2)
  g.drawLine(0, -327, 0, 327, '#151e5b', 8)
  g.drawLine(0, -327, 0, 327, '#16cde9', 4)
  for (let i = -318; i < 328; i += 21) g.drawLine(-2, i, 2, i + 10, '#d3ffff', 3)
  for (const side of [-1, 1]) {
    const y = side * (328 - ((t * 0.22) % 656))
    pic(g, 'halo', 0, y, 58, 143, 0.81, '#5dfdff')
    pic(g, 'shine', 0, y, 25, 63)
    pic(g, 'halo', 0, side * 327, 75, 75, 0.94, '#33e2ff')
    pic(g, 'shine', 0, side * 327, 46)
  }
  g.restore()
}

export function drawWeave(g: G, weave: Weave, plan: Plan, now: number, reduced: boolean, placing: boolean) {
  const t = reduced ? 0 : now
  const direction = weave.direction
  if (direction !== 'down' || weave.spinning) current(g, direction, t)
  if (weave.mirror) {
    seam(g, weave.mirror === 'y', t)
    if (plan) {
      for (const i of plan.echoes) {
        const x = X(i),
          y = Y(i)
        if (!placing) {
          pic(g, 'b' + plan.board[i], x, y, 80, 80, 0.82)
          pic(g, 'halo', x, y, 119, 119, 0.33, '#51fff7')
        }
        g.drawRoundRect(x - 38, y - 38, 76, 76, 12, 12, 12, 12, null, '#82ffff', 4)
        pic(g, 'shine', x + 28, y - 26, 25 + 8 * Math.sin(t / 100))
      }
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
      for (const i of active.targets) {
        pic(g, 'halo', X(i), Y(i), 114, 114, 0.52, glow[kind])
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
