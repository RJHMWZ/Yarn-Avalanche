import { G, layout, pic, textures } from '../ui/Art'
import { back, clamp, ease, wave } from '../core/GameConfig'
import { YarnSpool } from '../yarn/YarnSpool'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { needleTurns } from './NeedleTurns'

export const sewingTime = 4050

export function patternFace(
  g: G,
  id: number,
  progress: number,
  lift: number,
  reduced: boolean,
  paint: typeof pic = pic,
) {
  const y = layout.top + 328
  const key = 'toy' + id
  if (paint === pic) g.drawRoundRect(42, y - 333, 666, 666, 34, 34, 34, 34, '#12364b')
  paint(g, 'halo', 375, y, 820, 820, 0.56, '#23948f')
  for (let i = 0; i < 4; i++) {
    const dx = i % 2 ? 1 : -1,
      dy = i < 2 ? -1 : 1
    paint(g, 'shine', 375 + dx * 278, y + dy * 278, 35, 35, 0.9, '#ffdf88')
  }
  const rise = reduced ? 0 : back(lift / 560)
  const size = 520 + 115 * rise
  const cy = y - 32 * rise
  paint(g, 'halo', 375, y + 220 + rise * 35, 435, 108, 0.7, '#061125')
  if (lift > 0) {
    paint(g, 'halo', 375, cy, 860, 860, 0.64 + 0.35 * wave(lift / 900), '#ffce56')
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * i) / 8
      const r = 235 + 92 * ease(lift / 710)
      const w = 18 + 40 * wave((lift - (i % 3) * 100) / 840)
      paint(g, 'shine', 375 + r * Math.cos(a), cy + r * Math.sin(a), w, w, 1, '#fff5ac')
    }
  }
  if (progress === 1) paint(g, key, 375, cy, size)
  else paint(g, key, 375, cy, size, size, 0.32, '#a5d7df')
}

// The leading edge follows the needle. Adjacent strips share vertices and UVs
// so the new fabric is continuous, including where the needle turns around.
const segments = 96
const vertices = new Float32Array((segments + 1) * 4)
const uv = new Float32Array(vertices.length)
const indices = new Uint16Array(segments * 6)
for (let i = 0; i < segments; i++) {
  const j = i * 2
  indices.set([j, j + 1, j + 2, j + 2, j + 1, j + 3], 6 * i)
}

export function sewPattern(
  g: G,
  id: number,
  t: number,
  spools: YarnSpool[],
  ribbon: YarnRibbon,
  quality: number,
) {
  patternFace(g, id, 0, 0, false)
  const top = layout.top + 68
  const tex = textures['toy' + id],
    bounds = tex.uv
  const duration = sewingTime - 530
  const progress = clamp((t - 300) / duration)
  const path = needleTurns[id - 1]
  const passes = path.length / 2 - 1
  const turn = progress * passes
  const row = Math.min(passes - 1, Math.floor(turn))
  const across = (1 - Math.cos((turn - row) * Math.PI)) / 2
  const start = path[row * 2]
  const span = path[row * 2 + 2] - start
  const x = 115 + (start + span * across) * 2.6
  const slope = Math.sign(span)
  const bottom = path[row * 2 + 1] / 200
  const next = path[row * 2 + 3] / 200
  const edge = (u: number) => {
    const arc = 0.33 * Math.sin(Math.PI * u)
    const stitch = 0.045 * Math.cos(2 * Math.PI * u * 32)
    // Mix two forward-only motions. The arc is tied to fabric height, so
    // completed stitches cannot recede as the needles reverse direction.
    const distance = (u - 0.5) * 520 - (x - 375)
    const advance = clamp(0.5 - (slope * distance) / 150)
    const leading = clamp(advance, Math.max(0, 2 * across - 1), Math.min(1, 2 * across))
    const height = 1 - bottom + (bottom - next) * (0.28 * (turn - row) + 0.72 * leading)
    const v = clamp(1 - height - (wave(height) * (arc + stitch)) / passes)
    // Feather in the transparent margins before the first and after the last turn.
    if (progress === 0) return 1 - (1 - v) * clamp((t - 210) / 90)
    if (progress === 1) return v * clamp((sewingTime - t) / 230)
    return v
  }
  for (let i = 0; i <= segments; i++) {
    const u = i / segments,
      v = edge(u),
      j = i * 4
    vertices[j] = vertices[j + 2] = 115 + 520 * u
    vertices[j + 1] = top + 520 * v
    vertices[j + 3] = top + 520
    uv[j] = uv[j + 2] = bounds[0] + u * (bounds[2] - bounds[0])
    uv[j + 1] = bounds[1] + v * (bounds[5] - bounds[1])
    uv[j + 3] = bounds[5]
  }
  g.drawTriangles(tex, 0, 0, vertices, uv, indices, null, 1)
  const y = top + 520 * clamp(edge((x - 115) / 520), path[path.length - 1] / 200, path[1] / 200)
  const beat = Math.sin(t * 0.041)
  for (const s of spools) {
    const c = s.color,
      local = t - c * 26
    if (local < 0) continue
    s.unwind(local / duration)
    const tail = clamp((local - duration) / 355)
    const side = c < 3 ? -1 : 1
    const spread = clamp((375 - side * (x - 375)) / 350, 0.4, 1)
    ribbon.thread(
      g,
      s.x,
      s.threadY,
      x + (c - 2.5) * 4,
      y,
      -side * 45 * spread,
      ((c - 2.5) * 52 + beat * 7) * spread,
      c,
      13,
      t,
      quality,
      tail,
      ease(local / 240),
    )
  }
  const alpha = clamp(t / 240) * clamp((sewingTime - t) / 210)
  if (alpha <= 0) return
  g.save()
  g.alpha(alpha)
  // Small loops tighten just behind the point where the needles meet.
  for (let i = 1; i <= 4; i++) {
    const offset = i * 12
    if (offset > Math.abs(span * across * 2.6)) continue
    const px = x - slope * offset
    const py = top + 520 * edge((px - 115) / 520)
    g.drawCurves(px, py, [-6, 0, 0, 15 - i, 6, 0], 'rgba(255,234,177,0.8)', 3)
  }
  // Two polished needles cross at the active loop.
  for (const side of [-1, 1]) {
    const hx = clamp(x + side * (75 + beat * 10), 58, 692),
      hy = Math.max(layout.top + 14, y - 72 + side * beat * 16)
    const tx = x - side * 11,
      ty = y + 10
    g.drawLine(hx, hy, tx, ty, '#813f1e', 10)
    g.drawLine(hx, hy - 1, tx, ty - 1, '#e99442', 7)
    g.drawLine(hx, hy - 3, tx, ty - 3, '#ffe7a3', 3)
    g.drawCircle(hx, hy, 10, '#ab5829')
    g.drawCircle(hx - 1, hy - 2, 8, '#ffc570')
    g.drawCircle(hx - 3, hy - 5, 3, '#fff6c7')
  }
  pic(g, 'halo', x, y, 110, 68, 0.9, '#ffda70')
  pic(g, 'shine', x, y, 28 + 9 * beat)
  g.restore()
}
