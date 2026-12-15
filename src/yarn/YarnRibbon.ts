import { G, textures, pic } from '../ui/Art'
import { Config, clamp } from '../core/GameConfig'
// Reused triangle strips. Arc length drives the diagonal twist along each strand.
class Ribbon {
  v: Float32Array
  u: Float32Array
  idx: Uint16Array
  constructor(public n: number) {
    this.v = new Float32Array((n + 1) * 4)
    this.u = new Float32Array(this.v.length)
    this.idx = new Uint16Array(n * 6)
    for (let i = 0; i < n; i++) {
      let j = i * 2
      this.idx.set([j, j + 1, j + 2, j + 2, j + 1, j + 3], i * 6)
    }
  }
  draw(
    g: G,
    x: number,
    y: number,
    X: number,
    Y: number,
    bend: number,
    side: number,
    color: string,
    width: number,
    time: number,
    start: number,
    end: number,
  ) {
    const tex = textures.rope,
      uv = tex.uv
    let px = x,
      py = y
    for (let i = 0; i <= this.n; i++) {
      const t = start + ((end - start) * i) / this.n,
        q = 1 - t
      const ax = clamp(x + (X - x) * t + 3 * t * q * (bend * (1 - 2 * t) + side), 34, 716),
        ay = y + (Y - y) * (3 - 2 * t) * t * t - 170 * q * q * t + 75 * t * t * q
      const dx = ax - px,
        dy = ay - py,
        len = Math.sqrt(dx * dx + dy * dy) || 1
      const w = (width * (0.8 + 0.2 * Math.sin(t * 3.14))) / 2
      const nx = i ? (-dy / len) * w : w,
        ny = i ? (dx / len) * w : 0,
        j = i * 4
      this.v[j] = ax + nx
      this.v[j + 1] = ay + ny
      this.v[j + 2] = ax - nx
      this.v[j + 3] = ay - ny
      const f = 0.12 + 0.76 * t - (time % 80) / 800
      this.u[j] = this.u[j + 2] = uv[0] + (uv[2] - uv[0]) * f
      this.u[j + 1] = uv[1]
      this.u[j + 3] = uv[5]
      px = ax
      py = ay
    }
    g.drawTriangles(tex, 0, 0, this.v, this.u, this.idx, null, 1, color)
    if (end < 1) {
      const size = width * (1.7 + 0.7 * Math.sin(Math.PI * end))
      pic(g, 'halo', px, py, size * 3, size * 3, 0.85, color)
      g.drawCircle(px, py, size * 0.42, color)
      g.drawCircle(px - size * 0.08, py - size * 0.09, size * 0.19, '#fff6d6')
    }
  }
}
export class YarnRibbon {
  pool: Ribbon[] = []
  cursor = 0
  begin() {
    this.cursor = 0
  }
  thread(
    g: G,
    x: number,
    y: number,
    X: number,
    Y: number,
    bend: number,
    side: number,
    c: number,
    w: number,
    time: number,
    quality: number,
    start = 0,
    end = 1,
  ) {
    start = clamp(start)
    end = clamp(end)
    if (end - start < 0.01) return
    const n = Config.quality[quality].samples
    let r = this.pool[this.cursor]
    if (!r || r.n !== n) this.pool[this.cursor] = r = new Ribbon(n)
    this.cursor++
    r.draw(g, x, y, X, Y, bend, side, Config.colors[c], w, time, start, end)
  }
}
