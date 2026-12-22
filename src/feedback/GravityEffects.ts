import type { Direction } from '../board/GravitySystem'
import { clamp } from '../core/GameConfig'
import { G, layout, pic } from '../ui/Art'

const quarter = Math.PI / 2
const angle = (dir: Direction) => ({ up: 0, right: 1, down: 2, left: 3 })[dir] * quarter
const smooth = (u: number) => u * u * (3 - 2 * u)

// Draw in board space. Local "up" is always the edge that will catch the yarn.
function orient(g: G, rotation: number) {
  g.save()
  g.translate(375, layout.top + 328)
  g.rotate(rotation)
}

function edge(g: G, rotation: number, alpha: number) {
  if (alpha <= 0) return
  orient(g, rotation)
  g.alpha(alpha)
  pic(g, 'halo', 0, -322, 820, 166, 0.84, '#00ffec')
  g.drawRoundRect(-274, -343, 548, 20, 10, 10, 10, 10, '#106078', '#092643', 4)
  g.drawRoundRect(-271, -341, 542, 14, 7, 7, 7, 7, '#26e5da')
  g.drawLine(-264, -334, 264, -334, '#edffff', 5)
  for (const x of [-266, 266]) {
    pic(g, 'halo', x, -333, 118, 118, 0.95, '#11ffee')
    pic(g, 'shine', x, -333, 57)
  }
  g.restore()
}

// A solid silhouette remains legible on a small phone and over a busy board.
const outline = [0, -68, 57, -9, 54, 0, 23, 0, 23, 54, -23, 54, -23, 0, -54, 0, -57, -9]
const inset = [0, -56, 45, -9, 15, -9, 15, 45, -15, 45, -15, -9, -45, -9]
function arrow(g: G, y: number) {
  pic(g, 'halo', 0, y, 240, 280, 0.94, '#19ffee')
  g.drawPoly(0, y + 4, outline, '#073754', '#071839', 10)
  g.drawPoly(0, y, outline, '#25ddcf', '#064d65', 4)
  g.drawPoly(0, y, inset, '#f4fff3')
  g.drawLines(0, y, [-17, -21, 0, -38, 17, -21], '#9bfbf0', 6)
  for (const i of [0, 15, 30]) g.drawLine(0, y + i, 0, y + i + 8, '#31b9bc', 4)
}

// The cue shares the real fall's clock. Let the perpendicular re-centering finish first.
export const gravityLead = 440
export function showFall(g: G, dir: Direction, t: number, remaining: number, reduced: boolean) {
  if (t <= 0 || remaining <= 0) return
  const fade = clamp((t - 65) / 115)
  edge(g, angle(dir), fade * clamp(remaining / 230))
  const opacity = fade * clamp((gravityLead + 290 - t) / 210)
  if (!opacity) return
  const travel = reduced ? 0.52 : smooth(clamp(t / (gravityLead + 270)))
  const y = -128 - travel * 119
  orient(g, angle(dir))
  g.alpha(opacity)
  arrow(g, y)
  for (const x of [-164, 164]) {
    pic(g, 'halo', x, y, 128, 182, 0.78, '#11ffee')
    pic(g, 'chevron', x, y - 24, 84, 56)
    pic(g, 'chevron', x, y + 16, 72, 48, 0.85)
  }
  g.restore()
}

// A short wake behind the last moving tile in a lane connects the cue to the motion.
export function fallTrail(g: G, dir: Direction, x: number, y: number, distance: number, fade: number) {
  const length = Math.min(131, distance)
  if (length < 10 || fade <= 0) return
  g.save()
  g.translate(x, y)
  g.rotate(angle(dir))
  g.alpha(fade * clamp(length / 70))
  pic(g, 'halo', 0, 36 + length / 3, 105, length * 1.4, 0.61, '#28fff1')
  pic(g, 'dash', -11, 36 + length / 2, 6, length, 0.73, '#9affff')
  pic(g, 'dash', 12, 36 + length / 3, 4, length * 0.7, 0.85, '#bcfff1')
  g.restore()
}

// A single sweep when the board is revealed or Undo restores another direction.
export const directionDuration = 900
export function pointGravity(g: G, dir: Direction, progress: number, reduced: boolean) {
  const fade = clamp(progress / 0.13) * clamp((1 - progress) / 0.23)
  const travel = reduced ? 1 : smooth(clamp((progress - 0.06) / 0.62))
  edge(g, angle(dir), fade)
  orient(g, angle(dir))
  g.alpha(fade)
  arrow(g, -119 - travel * 121)
  g.restore()
}

export const turnDuration = 1050
// Hold the old edge through the refill, trace one quarter turn and land on the new edge.
export function showTurn(g: G, from: Direction, progress: number, reduced: boolean) {
  const start = angle(from)
  const u = reduced ? 1 : smooth(clamp((progress - 0.2) / 0.49))
  const fade = clamp(progress / 0.1) * clamp((1 - progress) / 0.17)
  const radius = 212
  edge(g, start, fade * (1 - u))
  edge(g, start + quarter, fade * u)
  orient(g, start)
  g.alpha(fade * clamp((0.95 - progress) / 0.22))
  for (let i = 0; i <= 16; i++) {
    const a = quarter * i / 16
    const lit = i / 16 <= u
    g.drawCircle(radius * Math.sin(a), -radius * Math.cos(a), lit ? 7 : 5,
      lit ? '#bbfff9' : '#449aac', '#0a3657', 2)
  }
  g.restore()
  orient(g, start + u * quarter)
  g.alpha(fade)
  arrow(g, -radius - (reduced ? 0 : 32 * smooth(clamp((progress - 0.68) / 0.17))))
  g.restore()
}

// While aiming, leave the cells and tray clear. Only the receiving edge lights up.
export function inspectGravity(g: G, dir: Direction, age: number, clears: boolean) {
  edge(g, angle(dir), clamp(age / 95) * (clears ? 1 : 0.52))
}
