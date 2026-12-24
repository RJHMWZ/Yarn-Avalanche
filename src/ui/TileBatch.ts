import { textures } from './Art'

// Tile shadows, yarn and highlights share one atlas. Keep their original paint
// order, including the interleaved highlights and partially unravelled stitches.
const capacity = 64 * 6
type Mesh = {
  xy: Float32Array
  uv: Float32Array
  rgba: Float32Array
  indices: Uint16Array
}

export class TileBatch {
  private xy = new Float32Array(capacity * 8)
  private uv = new Float32Array(capacity * 8)
  private rgba = new Float32Array(capacity * 16)
  private indices = new Uint16Array(capacity * 6)
  private views: Mesh[] = []
  private count = 0

  constructor() {
    for (let i = 0; i < capacity; i++) {
      const v = i * 4
      this.indices.set([v, v + 1, v + 2, v, v + 2, v + 3], 6 * i)
    }
  }
  drawTexture(
    tex: Laya.Texture,
    x: number,
    y: number,
    w: number,
    h: number,
    matrix: Laya.Matrix,
    alpha: number,
    tint?: string,
    blend?: string,
    uv: ArrayLike<number> = tex.uv,
  ) {
    const q = this.count++
    const v = q * 8
    const p = this.xy
    p[v] = p[v + 6] = x
    p[v + 1] = p[v + 3] = y
    p[v + 2] = p[v + 4] = x + w
    p[v + 5] = p[v + 7] = y + h
    this.uv.set(uv, v)
    const rgb = tint ? parseInt(tint.slice(1), 16) : 0xffffff
    for (let i = v * 2; i < v * 2 + 16; i += 4) {
      this.rgba[i] = (rgb >> 16) / 255
      this.rgba[i + 1] = ((rgb >> 8) & 255) / 255
      this.rgba[i + 2] = (rgb & 255) / 255
      this.rgba[i + 3] = alpha
    }
  }
  flush(g: Laya.Graphics) {
    const n = this.count
    if (!n) return
    const view =
      this.views[n] ??
      (this.views[n] = {
        xy: this.xy.subarray(0, n * 8),
        uv: this.uv.subarray(0, n * 8),
        rgba: this.rgba.subarray(0, n * 16),
        indices: this.indices.subarray(0, n * 6),
      })
    const cmd = g.drawTriangles(textures.tileAtlas, 0, 0, view.xy, view.uv, view.indices)
    cmd.colors = view.rgba
    this.count = 0
  }
}
