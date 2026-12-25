import { textures } from './Art'

// One reusable mesh per layer and atlas. Commands retain the arrays until render.
type Mesh = {
  xy: Float32Array
  uv: Float32Array
  rgba: Float32Array
  indices: Uint16Array
}

export class TileBatch {
  private xy: Float32Array
  private uv: Float32Array
  private rgba: Float32Array
  private indices: Uint16Array
  private views: Mesh[] = []
  private count = 0

  constructor(capacity = 64 * 6) {
    this.xy = new Float32Array(capacity * 8)
    this.uv = new Float32Array(capacity * 8)
    this.rgba = new Float32Array(capacity * 16)
    this.indices = new Uint16Array(capacity * 6)
    for (let i = 0; i < capacity; i++) {
      const v = i * 4
      const j = 6 * i
      this.indices[j] = this.indices[j + 3] = v
      this.indices[j + 1] = v + 1
      this.indices[j + 2] = this.indices[j + 4] = v + 2
      this.indices[j + 5] = v + 3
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
    const v = this.append(uv, alpha, tint)
    const p = this.xy
    p[v] = p[v + 6] = x
    p[v + 1] = p[v + 3] = y
    p[v + 2] = p[v + 4] = x + w
    p[v + 5] = p[v + 7] = y + h
  }
  // Axis vectors are half the width and height, in screen coordinates.
  private quad(v: number, x: number, y: number, ux: number, uy: number, vx: number, vy: number) {
    const p = this.xy
    p[v] = x - ux - vx
    p[v + 1] = y - uy - vy
    p[v + 2] = x + ux - vx
    p[v + 3] = y + uy - vy
    p[v + 4] = x + ux + vx
    p[v + 5] = y + uy + vy
    p[v + 6] = x - ux + vx
    p[v + 7] = y - uy + vy
  }
  sprite(
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    angle: number,
    alpha: number,
    tint?: string,
  ) {
    const c = Math.cos(angle) * 0.5,
      s = Math.sin(angle) * 0.5
    this.quad(this.append(textures[key].uv, alpha, tint), x, y, w * c, w * s, -h * s, h * c)
  }
  drawLine(x: number, y: number, endX: number, endY: number, color: string, width: number, alpha = 1) {
    const dx = endX - x,
      dy = endY - y
    const length = Math.sqrt(dx * dx + dy * dy)
    if (!length) return
    const k = width / (length * 2)
    this.quad(
      this.append(textures.solid.uv, alpha, color),
      x + dx / 2,
      y + dy / 2,
      dx / 2,
      dy / 2,
      -dy * k,
      dx * k,
    )
  }
  private append(uv: ArrayLike<number>, alpha: number, tint?: string) {
    const v = this.count++ * 8
    this.uv.set(uv, v)
    const rgb = tint ? parseInt(tint.slice(1), 16) : 0xffffff
    for (let i = v * 2; i < v * 2 + 16; i += 4) {
      this.rgba[i] = (rgb >> 16) / 255
      this.rgba[i + 1] = ((rgb >> 8) & 255) / 255
      this.rgba[i + 2] = (rgb & 255) / 255
      this.rgba[i + 3] = alpha
    }
    return v
  }
  flush(g: Laya.Graphics, atlas = textures.tileAtlas) {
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
    const cmd = g.drawTriangles(atlas, 0, 0, view.xy, view.uv, view.indices)
    cmd.colors = view.rgba
    this.count = 0
  }
}
