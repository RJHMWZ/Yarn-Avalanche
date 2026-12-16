import { frames } from './Atlas'
export type G = Laya.Graphics
export const formatScore = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
export const layout = { top: 274, spool: 1024, tray: 1117, trayHeight: 196, head: 0, tools: 1253, mid: 0 }
export const X = (i: number) => 88 + (i & 7) * 82
export const Y = (i: number) => layout.top + 41 + Math.floor(i / 8) * 82
export const slotX = (i: number) => 145 + i * 230
export const spoolX = (i: number) => 90 + 114 * i
export function layer(parent: Laya.Sprite) {
  const n = new Laya.Sprite()
  parent.addChild(n)
  n.mouseEnabled = false
  return n
}
export function label(
  parent: Laya.Sprite,
  x: number,
  y: number,
  size: number,
  color = '#fff8df',
  width = 600,
) {
  const t = new Laya.Text()
  parent.addChild(t)
  t.mouseEnabled = false
  t.font = 'Arial'
  t.bold = true
  t.fontSize = size
  t.color = color
  t.align = 'center'
  t.valign = 'middle'
  t.size(width, 80)
  t.pivot(width / 2, 40)
  t.pos(x, y)
  return t
}
export const textures: Record<string, Laya.Texture> = {}
export async function loadArt() {
  const path = 'resources/yarn/'
  const awards = ['RankingPodium_1', 'RankingPodium_2', 'RankingPodium_3', 'Icon_Trophy_Gold_l']
  const [atlas, board, cloth, panel, toys, title, patches, strands, faces, ...podium] = await Promise.all(
    [
      'sprites.png',
      'board.png',
      'cloth.jpg',
      'panel.png',
      'toys.png',
      'title.png',
      'patches.png',
      'strands.png',
      'impFaces.png',
      ...awards.map((name) => name + '.png'),
    ].map((f) => Laya.loader.load(path + f, Laya.Loader.IMAGE)),
  )
  if (!atlas || !board || !cloth) throw Error('Missing yarn assets')
  if (!toys || !title || !patches || !panel || !strands) throw Error('Missing campaign art')
  awards.forEach((name, i) => {
    if (!podium[i]) throw Error('Missing ' + name)
    textures[name] = podium[i]
  })
  for (let i = 0; i < 36; i++)
    textures['imp' + i] = Laya.Texture.createFromTexture(faces, (i % 6) * 96, Math.floor(i / 6) * 96, 96, 96)
  textures.strands = strands
  textures.title = title
  for (let i = 0; i < 50; i++)
    textures['toy' + (i + 1)] = Laya.Texture.createFromTexture(
      toys,
      (i % 10) * 200,
      Math.floor(i / 10) * 200,
      200,
      200,
    )
  for (let i = 0; i < 4; i++)
    textures['patch' + i] = Laya.Texture.createFromTexture(patches, (i % 2) * 512, (i >> 1) * 140, 512, 140)
  for (let i = 0; i < 6; i++)
    textures['badge' + i] = Laya.Texture.createFromTexture(patches, i * 144, 280, 144, 148)
  for (let i = 0; i < 7; i++)
    textures['icon' + i] = Laya.Texture.createFromTexture(patches, i * 96, 424, 96, 88)
  textures.panel = panel
  textures.board = board
  textures.cloth = cloth
  for (const key in frames) {
    const a = frames[key]
    textures[key] = Laya.Texture.createFromTexture(atlas, a[0], a[1], a[2], a[3])
  }
}
// The heart is only used after a loss. The atlas heart covers slow or failed loads.
export function warmRevival() {
  textures.revive = textures.heart
  Laya.loader
    .load('resources/yarn/revive.png', Laya.Loader.IMAGE)
    .then((image) => {
      if (image) textures.revive = image
    })
    .catch(() => {})
}
export function pic(g: G, key: string, x: number, y: number, w: number, h = w, a = 1, color?: string) {
  if (w > 0 && h > 0) g.drawTexture(textures[key], x - w / 2, y - h / 2, w, h, null, a, color)
}
// Cropping keeps each stitch at its original scale as the loose edge moves.
export function crop(
  g: G,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
  l: number,
  t: number,
  r: number,
  b: number,
  tint?: string,
) {
  if (r <= l || b <= t) return
  const tex = textures[key],
    u = tex.uv
  const a = u[0] + (u[2] - u[0]) * l,
    c = u[0] + (u[2] - u[0]) * r,
    d = u[1] + (u[5] - u[1]) * t,
    e = u[1] + (u[5] - u[1]) * b
  g.drawTexture(tex, x + w * l, y + h * t, w * (r - l), h * (b - t), null, 1, tint, null, [
    a,
    d,
    c,
    d,
    c,
    e,
    a,
    e,
  ])
}
export function block(g: G, c: number, x: number, y: number, w = 82, h = w, a = 1, shadow = 1) {
  if (shadow) pic(g, 'shadow', x + 1, y + 3 * shadow, w * 1.1, h * 1.1, a * 0.64)
  pic(g, 'b' + c, x, y, w * 1.025, h * 1.025, a)
}
export function pill(g: G, x: number, y: number, w: number, h: number, c: string) {
  const r = h / 2
  g.drawRect(x + r, y, w - h, h, c)
  g.drawCircle(x + r, y + r, r, c)
  g.drawCircle(x + w - r, y + r, r, c)
}

export function woundBall(g: G, x: number, y: number, size: number) {
  if (size < 1) return
  g.save()
  g.translate(x, y)
  g.scale(size / 100, size / 100)
  pic(g, 'ball0', 0, 0, 100)
  for (let i = 0; i < 4; i++) {
    const path = [-44 + i * 6, -11 - i * 8, -9 + i * 7, -1 - i * 7, 9 + i * 9, 44 - i * 6]
    g.drawCurves(0, 0, path, '#99172b', 10)
    g.drawCurves(0, -1, path, '#ee3041', 8)
    g.drawCurves(0, -3, path, '#ff8173', 2)
  }
  g.restore()
}
