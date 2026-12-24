import { turn } from './GardenMotion'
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
  pic(g, 'hem', 0, -333, 560, 34)
  for (const x of [-282, 282]) turn(g, 'leaves', x, -333, 35, 35, Math.sign(x) * 0.72)
  g.restore()
}

function arrow(g: G, y: number) {
  pic(g, 'feltArrow', 0, y, 139)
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
  for (const x of [-158, 158]) pic(g, 'feltArrow', x, y + 10, 75)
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
  for (let i = 0; i < length - 8; i += 25) {
    turn(g, 'stitch', 0, 43 + i, 18, 7, quarter, 1 - i / length)
  }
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
    const a = (quarter * i) / 16
    const lit = i / 16 <= u
    turn(g, 'stitch', radius * Math.sin(a), -radius * Math.cos(a), 17, 8, a, lit ? 1 : 0.46)
  }
  g.restore()
  orient(g, start + u * quarter)
  g.alpha(fade)
  arrow(g, -radius - (reduced ? 0 : 32 * smooth(clamp((progress - 0.68) / 0.17))))
  g.restore()
}

// While aiming, leave the cells and tray clear. Only the receiving edge lights up.
export function inspectGravity(g: G, dir: Direction) {
  edge(g, angle(dir), 1)
}
