import { back, clamp, Config, ease } from '../core/GameConfig'
import { G, label, layer, pic, crop, formatScore } from './Art'

export const ink = '#123f63'
export const cream = '#fffbe7'
export const shade = 'rgba(10,42,91,0.70)'
export const closeX = 651
export const closeY = 172

export class ScoreBadge {
  readonly node: Laya.Sprite
  private amount: Laya.Text
  constructor(parent: Laya.Sprite, x: number, y: number, points: number, bonus = false) {
    this.node = layer(parent)
    this.node.pos(x, y)
    pic(this.node.graphics, 'patch3', 0, 0, 244, 78)
    pic(this.node.graphics, 'star', -82, -3, 43)
    this.amount = label(this.node, 21, -3, 32, ink, 176)
    this.set(points, bonus)
  }
  get text() {
    return this.amount.text
  }
  set(points: number, bonus = false) {
    this.amount.text = (bonus ? '+' : '') + formatScore(points)
    this.amount.fontSize = Math.min(32, Math.floor(290 / this.amount.text.length))
  }
}

export function dailyRewardRow(n: Laya.Sprite, y: number, points: number, preview = false) {
  const claimed = !points
  const color = claimed ? '#18715a' : ink
  if (claimed) {
    n.graphics.drawCircle(163, y - 3, 18, color)
    n.graphics.drawLines(163, y - 3, [-10, 0, -3, 7, 10, -7], cream, 5)
  }
  label(n, claimed ? 263 : 244, y - 3, 34, color, 191).text = claimed ? 'Claimed' : preview ? 'First win' : 'Earned'
  new ScoreBadge(n, 475, y, points || Config.winPoints.daily, !claimed)
}

export function menuTitle(n: Laya.Sprite, title: string, y: number, width = 400) {
  pic(n.graphics, 'patch2', 375, y, width, 113)
  const t = label(n, 375, y - 5, 48, cream, width)
  t.text = title
  t.stroke = 3
  t.strokeColor = '#17467e'
}
export function closeButton(g: G, x = closeX, y = closeY) {
  pic(g, 'badge1', x, y, 88, 90)
  for (const s of [-1, 1]) g.drawLine(x - 14, y - 3 + s * 14, x + 14, y - 3 - s * 14, cream, 9)
}
export function dismiss(x: number, y: number) {
  return Math.hypot(x - closeX, y - closeY) < 54 || y < 65 || y > 1240
}
export function sheet(parent: Laya.Sprite, title: string, titleWidth = 400) {
  const dim = layer(parent)
  dim.graphics.drawRect(-1300, -1400, 3400, 4100, shade)
  const n = layer(dim)
  n.pivot(375, 674)
  n.pos(375, 674)
  pic(n.graphics, 'panel', 375, 674, 696, 1110)
  menuTitle(n, title, 143, titleWidth)
  closeButton(n.graphics)
  return n
}
export function showSheet(n: Laya.Sprite, age: number, reduced: boolean) {
  const t = reduced || !Config.menu.transitions ? 1 : clamp(age / 245)
  const s = 0.94 + 0.06 * back(t)
  n.scale(s, s)
  n.y = n.pivotY + 42 * (1 - ease(t))
  n.alpha = 0.65 + 0.35 * ease(t)
}
// Nine slices keep the central yarn illustration clear of both home shortcuts on tall devices.
// Only the plain margins stretch. The curtain uses this exact placement on its first frame.
export function homeCloth(g: G, cx: number, cy: number, w: number, h: number, scale: number) {
  const u = [0, 0.12, 0.88, 1],
    v = [0, 0.3, 0.7, 1]
  const xs = [cx - w / 2, cx - 250 * scale, cx + 250 * scale, cx + w / 2]
  const ys = [cy - h / 2, cy - 263 * scale, cy + 263 * scale, cy + h / 2]
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const width = (xs[col + 1] - xs[col]) / (u[col + 1] - u[col])
      const height = (ys[row + 1] - ys[row]) / (v[row + 1] - v[row])
      crop(
        g,
        'cloth',
        xs[col] - u[col] * width,
        ys[row] - v[row] * height,
        width,
        height,
        u[col],
        v[row],
        u[col + 1],
        v[row + 1],
      )
    }
}

// Lift a hem over the existing level preview. The opening clock never waits for the curtain.
export const hemTime = 320
export function liftHem(node: Laya.Sprite, elapsed: number, screenH: number, offsetY: number) {
  const g = node.graphics
  g.clear()
  const t = clamp(elapsed / hemTime)
  const y = screenH + offsetY
  node.y = -(screenH + 90) * (1 - (1 - t) * (1 - t))
  if (node.numChildren) {
    homeCloth(g, 375, y - screenH / 2, 750, screenH, 1)
  } else {
    pic(g, 'fur', 375, y - screenH / 2, (screenH * 750) / 1334, screenH)
  }
  g.drawRect(-90, y + 5, 930, 12, 'rgba(11,56,91,.21)')
  g.drawRect(-90, y - 36, 930, 48, ink)
  g.drawRect(-90, y - 32, 930, 39, '#ffcd61')
  g.drawRect(-90, y - 30, 930, 31, cream)
  for (let x = -60; x < 830; x += 26) g.drawLine(x, y - 14, x + 14, y - 14, '#e39136', 4)
  const x = -52 + 854 * t
  g.drawLine(-95, y - 14, x, y - 14, '#bf4339', 8)
  g.drawLine(-95, y - 16, x, y - 16, '#ff8c77', 3)
  g.save()
  g.translate(x, y - 14)
  g.rotate(t * Math.PI * 3)
  pic(g, 'ball0', 0, 0, 80)
  g.restore()
}
