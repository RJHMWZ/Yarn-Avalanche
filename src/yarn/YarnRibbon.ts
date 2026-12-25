import { G, textures, pic } from '../ui/Art'
import { Config, clamp } from '../core/GameConfig'
// Reused triangle strips. Arc length drives the diagonal twist along each strand.
class Ribbon {
  private tipSize = 0
  private color = 0
  private golden = false
  v: Float32Array
  u: Float32Array
  path: Float32Array
  distance: Float32Array
  idx: Uint16Array
  constructor(public n: number) {
    this.v = new Float32Array((n + 1) * 4)
    this.u = new Float32Array(this.v.length)
    this.path = new Float32Array((n + 1) * 2)
    this.distance = new Float32Array(n + 1)
    this.idx = new Uint16Array(n * 6)
    for (let i = 0; i < n; i++) {
      const j = i * 2
      this.idx.set([j, j + 1, j + 2, j + 2, j + 1, j + 3], i * 6)
    }
  }
  update(
    x: number,
    y: number,
    X: number,
    Y: number,
    bend: number,
    side: number,
    c: number,
    width: number,
    time: number,
    start: number,
    end: number,
    golden: boolean,
  ) {
    const tex = textures.strands
    const uv = tex.uv
    const { path, distance, n } = this
    for (let i = 0; i <= n; i++) {
      const t = start + ((end - start) * i) / n,
        q = 1 - t
      const j = i * 2
      path[j] = clamp(x + (X - x) * t + 3 * t * q * (bend * (1 - 2 * t) + side), 34, 716)
      path[j + 1] = y + (Y - y) * (3 - 2 * t) * t * t - 170 * q * q * t + 75 * t * t * q
      if (i) {
        const dx = path[j] - path[j - 2],
          dy = path[j + 1] - path[j - 1]
        distance[i] = distance[i - 1] + Math.sqrt(dx * dx + dy * dy)
      }
    }
    // Eight seamless repeats per row; sample by travelled distance, not by curve parameter.
    const repeat = tex.width / 8
    const offset = repeat - ((time * 0.084 + c * 31) % repeat)
    const length = distance[n]
    const density = Math.min(12 / width, (tex.width - repeat - 1) / Math.max(1, length))
    const row = (uv[5] - uv[1]) / Config.colors.length
    for (let i = 0; i <= n; i++) {
      const j = i * 4,
        k = i * 2
      const prev = Math.max(0, k - 2),
        next = Math.min(2 * n, k + 2)
      const dx = path[next] - path[prev],
        dy = path[next + 1] - path[prev + 1]
      // Half of the texture width is soft fringe. Pinch the wool where it enters the stitch.
      const taper = 0.42 + 0.58 * clamp((length - distance[i]) / 145)
      const twist = 1 + 0.067 * Math.sin(distance[i] * 0.135 + time * 0.014 + c)
      const radius = (width * taper * twist) / Math.sqrt(Math.max(0.000001, dx * dx + dy * dy))
      const nx = -dy * radius,
        ny = dx * radius
      this.v[j] = path[k] + nx
      this.v[j + 1] = path[k + 1] + ny
      this.v[j + 2] = path[k] - nx
      this.v[j + 3] = path[k + 1] - ny
      this.u[j] = this.u[j + 2] = uv[0] + ((uv[2] - uv[0]) * (offset + distance[i] * density)) / tex.width
      this.u[j + 1] = uv[1] + row * c
      this.u[j + 3] = uv[1] + row * (c + 1)
    }
    this.tipSize = end < 1 ? width * (1.7 + 0.7 * Math.sin(Math.PI * end)) : 0
    this.golden = golden
    this.color = c
  }
  draw(g: G) {
    g.drawTriangles(textures.strands, 0, 0, this.v, this.u, this.idx, null, 1)
  }
  tip(g: G) {
    const size = this.tipSize
    if (!size) return
    const px = this.path[this.n * 2],
      py = this.path[this.n * 2 + 1]
    pic(g, 'halo', px, py, size * 2.1, size * 2.1, 0.48, this.golden ? '#ffd634' : Config.colors[this.color])
    pic(g, 'ball' + this.color, px, py, size * 0.9)
    if (this.golden) pic(g, 'flare', px, py, size * 0.85)
  }
}
// Concatenate independent strips without joining their endpoints. Keep one growing
// buffer and reuse its views as the number of strands changes during a cascade.
class StrandMesh {
  private positions: Float32Array
  private uvs: Float32Array
  private indices: Uint16Array
  private views: [Float32Array, Float32Array, Uint16Array][] = []
  private samples = 0
  draw(g: G, strips: Ribbon[], first: number, count: number) {
    const { v, idx, n } = strips[first]
    if (this.samples !== n || this.positions.length < count * v.length) {
      this.samples = n
      const capacity = Math.max(8, 2 ** Math.ceil(Math.log2(count)))
      this.positions = new Float32Array(capacity * v.length)
      this.uvs = new Float32Array(this.positions.length)
      this.indices = new Uint16Array(capacity * idx.length)
      for (let i = 0; i < capacity; i++) {
        const base = (i * v.length) / 2
        for (let j = 0; j < idx.length; j++) this.indices[i * idx.length + j] = base + idx[j]
      }
      this.views.length = 0
    }
    for (let i = 0; i < count; i++) {
      this.positions.set(strips[first + i].v, i * v.length)
      this.uvs.set(strips[first + i].u, i * v.length)
    }
    const [xy, uv, indices] =
      this.views[count] ??
      (this.views[count] = [
        this.positions.subarray(0, count * v.length),
        this.uvs.subarray(0, count * v.length),
        this.indices.subarray(0, count * idx.length),
      ])
    g.drawTriangles(textures.strands, 0, 0, xy, uv, indices, null, 1)
  }
}

export class YarnRibbon {
  pool: Ribbon[] = []
  cursor = 0
  private first = -1
  private batchSamples = 0
  private meshes: StrandMesh[] = []
  private used = 0
  // Keep the strand meshes consecutive. Emit the tips together from the sprite atlas.
  beginBatch(samples = 0) {
    this.first = this.cursor
    this.batchSamples = samples
  }
  endBatch(g: G) {
    const count = this.cursor - this.first
    if (count === 1) this.pool[this.first].draw(g)
    if (count > 1) {
      const mesh = this.meshes[this.used] ?? (this.meshes[this.used] = new StrandMesh())
      this.used++
      mesh.draw(g, this.pool, this.first, count)
    }
    for (let i = this.first; i < this.cursor; i++) this.pool[i].tip(g)
    this.first = -1
    this.batchSamples = 0
  }
  begin() {
    this.cursor = this.used = 0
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
    golden = false,
  ) {
    start = clamp(start)
    end = clamp(end)
    if (end - start < 0.01) return
    const n = this.batchSamples || Config.quality[quality].samples
    let r = this.pool[this.cursor]
    if (!r || r.n !== n) this.pool[this.cursor] = r = new Ribbon(n)
    this.cursor++
    r.update(x, y, X, Y, bend, side, c, w, time, start, end, golden)
    if (this.first < 0) {
      r.draw(g)
      r.tip(g)
    }
  }
}
