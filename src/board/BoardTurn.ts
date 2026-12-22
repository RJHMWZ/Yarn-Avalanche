import { G, layout, Paint, pic, textures, X, Y } from '../ui/Art'
import { heads } from '../ui/ImpFaces'
import { Board } from './BoardModel'
import { clamp } from '../core/GameConfig'
import { patternFace } from '../character/Pattern'

const duration = 620
const reveal = 470
const bowDelay = 580
export const previewTime = reveal + duration
export const returnTime = bowDelay + duration

class Strip {
  vertices: Float32Array
  uv: Float32Array
  indices: Uint16Array
  constructor(readonly count: number) {
    this.vertices = new Float32Array((count + 1) * 4)
    this.uv = new Float32Array(this.vertices.length)
    this.indices = new Uint16Array(count * 6)
    for (let i = 0; i < count; i++) {
      const j = i * 2
      this.indices.set([j, j + 1, j + 2, j + 2, j + 1, j + 3], i * 6)
    }
  }
}

// Project the frame and its contents on the same plane, without scaling the HUD.
export class BoardTurn {
  private strips: Strip[] = []
  private cursor = 0
  private sin = 0
  private cos = 1
  private center = 0
  private scaleAt(x: number) {
    return 1 / (1 + (x * this.sin + 340 * Math.abs(this.sin)) / 2650)
  }
  private projectX(x: number, scale: number) {
    return 375 + (x * this.cos + 12 * this.sin) * scale
  }
  private paint: Paint = (g, key, x, y, w, h = w, alpha = 1, color) => {
    const count = w > 300 ? 24 : 2
    const index = this.cursor++
    if (this.strips[index]?.count !== count) this.strips[index] = new Strip(count)
    const { vertices, uv, indices } = this.strips[index]
    const texture = textures[key],
      bounds = texture.uv
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        local = x - 375 + (u - 0.5) * w,
        s = this.scaleAt(local),
        j = i * 4
      vertices[j] = vertices[j + 2] = this.projectX(local, s)
      vertices[j + 1] = this.center + (y - this.center - h / 2) * s
      vertices[j + 3] = this.center + (y - this.center + h / 2) * s
      uv[j] = uv[j + 2] = bounds[0] + (bounds[2] - bounds[0]) * u
      uv[j + 1] = bounds[1]
      uv[j + 3] = bounds[5]
    }
    g.drawTriangles(texture, 0, 0, vertices, uv, indices, null, alpha, color)
  }
  private shape(g: G, half: number, radius: number, color: string, thickness = 0) {
    const points: number[] = []
    for (let i = 0; i < 4; i++) {
      const cx = (i === 0 || i === 3 ? 1 : -1) * (half - radius)
      const cy = (i < 2 ? 1 : -1) * (half - radius)
      for (let j = 0; j <= 6; j++) {
        const a = ((i + j / 6) * Math.PI) / 2
        const x = cx + radius * Math.cos(a),
          s = this.scaleAt(x)
        const shift = cx * this.sin < 0 ? thickness * this.sin : 0
        points.push(this.projectX(x, s) - shift, this.center + (cy + radius * Math.sin(a)) * s)
      }
    }
    g.drawPoly(0, 0, points, color)
  }
  draw(g: G, board: Board, id: number, elapsed: number, opening: boolean, reduced: boolean) {
    const t = clamp((elapsed - (opening ? reveal : bowDelay)) / duration)
    // Ease into the turn and carry a little angular velocity past the landing.
    const u = Math.min(1, t / 0.8),
      settle = (t - 0.8) / 0.2
    const angle =
      t < 0.8 ? Math.PI * u * u * (2.6 - 1.6 * u) : Math.PI + Math.PI * 0.4 * settle * (1 - settle) ** 2
    const first = angle < Math.PI / 2
    const pattern = opening === first
    if (reduced || t === 0 || t === 1) return pattern ? 'pattern' : 'tiles'
    this.cursor = 0
    this.center = layout.top + 328
    this.sin = Math.sin(angle) * (first ? 1 : -1) * (opening ? 1 : -1)
    this.cos = Math.abs(Math.cos(angle))
    const depth = Math.abs(this.sin)
    pic(g, 'halo', 375, this.center + 325, 710 * this.cos + 85, 88, depth * 0.65, '#6c331a')
    // The spine remains visible even when both faces are edge-on.
    if (depth > 0.02) {
      this.shape(g, 345, 46, '#123b45', 24)
      this.shape(g, 344, 46, '#27878a', 19)
      this.shape(g, 344, 46, '#155661', 15)
      this.shape(g, 344, 46, '#207179', 7)
    }
    if (this.cos > 0.003) {
      this.paint(g, 'board', 375, this.center, 736)
      if (pattern) {
        this.shape(g, 333, 34, '#12364b')
        patternFace(g, id, 0, 0, false, this.paint, (x, y, u, v) => {
          const a = this.scaleAt(x - 375),
            b = this.scaleAt(u - 375)
          return g.drawLine(
            this.projectX(x - 375, a),
            this.center + (y - this.center) * a,
            this.projectX(u - 375, b),
            this.center + (v - this.center) * b,
            '#a4dad7',
            3 * this.cos,
          )
        })
      } else {
        for (let i = 0; i < 64; i++) {
          if (board[i] < 0) continue
          this.paint(g, 'shadow', X(i) + 1, Y(i) + 3, 90, 90, 0.64)
          this.paint(g, 'b' + board[i], X(i), Y(i), 84)
          if (heads(board).indexOf(i) >= 0) this.paint(g, 'imp' + board[i], X(i), Y(i), 72)
        }
      }
      this.shape(g, 346, 43, 'rgba(2,24,43,' + depth * depth * 0.38 + ')')
    }
    return 'turn'
  }
}
