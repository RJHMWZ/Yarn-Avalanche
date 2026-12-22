import { G, layout, Paint, pic, textures } from '../ui/Art'
import { back, clamp, ease, wave } from '../core/GameConfig'
import { YarnSpool } from '../yarn/YarnSpool'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { patterns } from './NeedleTurns'

// Keep only the current level's contour and stitch colors in decoded form.
let active: { id: number; turns: Uint8Array; outline: Uint8Array; colors: string[] }
function pattern(id: number) {
  if (active?.id === id) return active
  const bytes = new Uint8Array(Laya.Base64Tool.decode(patterns[id - 1]))
  const colors: string[] = []
  for (let i = 244; i < bytes.length; i += 3) {
    const rgb = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
    colors.push('#' + (0x1000000 + rgb).toString(16).slice(1))
  }
  return (active = { id, turns: bytes.subarray(0, 20), outline: bytes.subarray(20, 244), colors })
}

export const sewingTime = 3340

// Pupil highlights in local atlas coordinates. Each pair belongs to one eye.
const eyes = [
  [85, 86, 122, 79],
  [102, 82],
  [78, 84, 114, 86],
  [59, 58, 97, 40, 141, 54],
  [84, 73, 111, 74],
  [81, 95, 117, 95],
  [86, 68, 112, 68],
  [100, 83],
  [85, 77, 114, 77],
  [84, 97, 115, 97],
]

export function patternFace(
  g: G,
  id: number,
  progress: number,
  lift: number,
  reduced: boolean,
  paint: Paint = pic,
  seam = (x: number, y: number, u: number, v: number) => g.drawLine(x, y, u, v, '#a4dad7', 3),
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
  if (progress === 1) {
    const hop = reduced ? 0 : wave((lift - 430) / 480)
    const tilt = (id % 2 ? 1 : -1) * (0.043 + 0.012 * (id % 5)) * hop
    const landing = reduced ? 0 : wave((lift - 845) / 205)
    g.save()
    g.translate(375, cy - (14 + (id % 4) * 4) * hop + 9 * landing)
    g.scale(1 + 0.038 * landing, 1 - 0.038 * landing)
    g.rotate(tilt)
    if (!reduced && lift < 690) {
      const glow = wave(lift / 690)
      paint(g, key, 0, 0, size + 24 * glow, size + 24 * glow, 0.72 * glow, '#ffcf64')
    }
    paint(g, key, 0, 0, size)
    const eye = eyes[id - 1]
    if (eye && !reduced)
      for (let i = 0; i < eye.length; i += 2) {
        const sparkle = wave((lift - 535 - i * 46) / 360)
        pic(g, 'shine', ((eye[i] - 102) * size) / 200, ((eye[i + 1] - 103) * size) / 200, 38 * sparkle)
      }
    g.restore()
    if (!reduced) {
      const f = clamp((lift - 470) / 820)
      for (const side of [-1, 1]) {
        const k = wave(f) * (side === 1 ? 58 : 39)
        pic(g, 'heart', 375 + side * (210 + 44 * f), cy - 95 - 150 * f + (side === 1 ? 0 : 42), k, k, wave(f))
      }
    }
  } else {
    paint(g, key, 375, cy, size, size, 0.3, '#000000')
    const path = pattern(id).outline
    const left = 375 - size / 2,
      top = cy - size / 2,
      k = size / 200
    for (let i = 0; i < path.length; i += 4) {
      seam(left + path[i] * k, top + path[i + 1] * k, left + path[i + 2] * k, top + path[i + 3] * k)
    }
  }
}

// The leading edge follows the needle. Adjacent strips share vertices and UVs
// so the new fabric is continuous, including where the needle turns around.
const segments = 96
const curve = (u: number) => 0.33 * Math.sin(Math.PI * u) + 0.045 * Math.cos(2 * Math.PI * u * 32)
const stitches = Float64Array.from({ length: segments + 1 }, (_, i) => curve(i / segments))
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
  const top = layout.top + 68
  const tex = textures['toy' + id],
    bounds = tex.uv
  const duration = sewingTime - 530
  const progress = clamp((t - 300) / duration)
  const { turns: path, colors } = pattern(id)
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
  const edge = (u: number, stitch = curve(u)) => {
    // Mix two forward-only motions. The arc is tied to fabric height, so
    // completed stitches cannot recede as the needles reverse direction.
    const distance = (u - 0.5) * 520 - (x - 375)
    const advance = clamp(0.5 - (slope * distance) / 150)
    const leading = clamp(advance, Math.max(0, 2 * across - 1), Math.min(1, 2 * across))
    const height = 1 - bottom + (bottom - next) * (0.28 * (turn - row) + 0.72 * leading)
    const v = clamp(1 - height - (wave(height) * stitch) / passes)
    // Feather in the transparent margins before the first and after the last turn.
    if (progress === 0) return 1 - (1 - v) * clamp((t - 210) / 90)
    if (progress === 1) return v * clamp((sewingTime - t) / 230)
    return v
  }
  for (let i = 0; i <= segments; i++) {
    const u = i / segments,
      v = edge(u, stitches[i]),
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
  const beat = Math.sin(turn * Math.PI * 10)
  const finish = clamp((t - (sewingTime - 500)) / 350)
  const tension = (1 - finish) * (1 - 0.16 * Math.cos(turn * Math.PI * 2))
  // During the lead-in each tip must stay between its neighbours in the draw order.
  const batch = t >= 240 + (spools.length - 1) * 26
  if (batch) ribbon.beginBatch()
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
      -side * 45 * spread * tension,
      ((c - 2.5) * 52 + beat * 7) * spread * tension,
      c,
      16 + 1.3 * Math.sin(turn * 4 + c),
      t,
      quality,
      tail,
      ease(local / 240),
    )
  }
  if (batch) ribbon.endBatch(g)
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
    const height = (18 - i * 2 + beat * 2) * (1 - finish)
    const loop = [-7, 0, -5, height, 0, height, 6, height, 7, 0]
    const color = colors[row * 6 + clamp(Math.floor(((px - 115) * 6) / 520), 0, 5)]
    g.drawCurves(px, py + 1, loop, '#985324', 6)
    g.drawCurves(px, py, loop, color, 4)
  }
  // Two polished needles cross at the active loop.
  for (const side of [-1, 1]) {
    const hx = clamp(x + side * (75 + beat * 10), 58, 692),
      hy = Math.max(layout.top + 14, y - 72 + side * beat * 16)
    const tx = x - side * (11 + 7 * beat - finish * 25),
      ty = y + 10 - 28 * finish
    g.drawLine(hx, hy, tx, ty, '#813f1e', 10)
    g.drawLine(hx, hy - 1, tx, ty - 1, '#e99442', 7)
    g.drawLine(hx, hy - 3, tx, ty - 3, '#ffe7a3', 3)
    g.drawCircle(hx, hy, 10, '#ab5829')
    g.drawCircle(hx - 1, hy - 2, 8, '#ffc570')
    g.drawCircle(hx - 3, hy - 5, 3, '#fff6c7')
  }
  pic(g, 'halo', x, y, 110, 68, 0.9, '#ffda70')
  pic(g, 'shine', x, y, 28 + 9 * beat + 56 * wave(finish))
  g.restore()
}
