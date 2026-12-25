import { G, pic } from '../ui/Art'
import { clamp, wave } from '../core/GameConfig'

export function turn(
  g: G,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha = 1,
  tint?: string,
) {
  if (w <= 0 || h <= 0 || alpha <= 0) return
  if (!angle) return pic(g, key, x, y, w, h, alpha, tint)
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  pic(g, key, 0, 0, w, h, alpha, tint)
  g.restore()
}

// A short outward curl, followed by a slower fall. Use only after committing an action.
export function clippings(
  g: G,
  x: number,
  y: number,
  progress: number,
  radius: number,
  count: number,
  seed = 0,
) {
  const p = clamp(progress)
  if (!p || p >= 1) return
  const fade = clamp((1 - p) * 3)
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1
    const a = seed + (i * 2 * Math.PI) / count + side * p * 0.33
    const d = radius * (0.74 + (0.26 * ((i * 7) % 9)) / 8) * (1 - (1 - p) ** 2)
    const px = x + d * Math.cos(a) + 12 * wave(p) * side
    const py = y + d * 0.77 * Math.sin(a) + radius * (0.6 * p * p - 0.25 * p)
    const w = (i % 4 === 0 ? 32 : 24) * Math.sqrt(wave(p))
    turn(
      g,
      i % 4 === 0 ? 'curl' : i % 2 ? 'creamThread' : 'coralThread',
      px,
      py,
      w,
      w,
      a + side * p * 2.6,
      fade,
    )
  }
}

// Follow a continuous seam with a wooden needle. Its point faces along the local x-axis.
export function needle(g: G, x: number, y: number, length: number, angle: number, alpha = 1) {
  turn(g, 'needle', x, y, length, (length * 58) / 264, angle, alpha)
}

// Warm gold is the player's landing area. Teal is reserved for copies and gravity.
export function hem(g: G, x: number, y: number, w: number, h: number, r: number, valid = true) {
  const shade = valid ? '#ab601e' : '#a82d46',
    fill = valid ? '#ffd44a' : '#ff6b6e'
  g.drawRoundRect(x, y, w, h, r, r, r, r, null, shade, 8)
  g.drawRoundRect(x, y - 1, w, h, r, r, r, r, null, fill, 5)
  g.drawRoundRect(
    x + 3,
    y + 2,
    w - 6,
    h - 6,
    r - 2,
    r - 2,
    r - 2,
    r - 2,
    null,
    valid ? '#fff7ce' : '#ffd7cf',
    2,
  )
}
