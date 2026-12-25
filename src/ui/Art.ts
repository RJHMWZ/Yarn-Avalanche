import type { TileBatch } from './TileBatch'
import { frames } from './Atlas'
import { effectFrames } from './EffectAtlas'
import { skinNames } from '../core/GameConfig'
export type G = Laya.Graphics
export const formatScore = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
export const layout = {
  movesX: 610,
  get counterY() {
    return this.head + 165
  },
  top: 274,
  spool: 1024,
  tray: 1117,
  trayHeight: 196,
  head: 0,
  tools: 1253,
  mid: 0,
}
export const X = (i: number) => 88 + (i & 7) * 82
export const Y = (i: number) => layout.top + 41 + Math.floor(i / 8) * 82
export const slotX = (i: number) => 145 + i * 230
// The 212 × 132 recess in monster.png is centered at y=93 in the 196px tray.
export const slotY = () => layout.tray - (5 * layout.trayHeight) / 196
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
// Each optional sheet has five complete fabrics in six colours, followed by a
// shadow and a highlight. TileBatch can then draw the entire move in one call.
const sheets: Laya.Texture[] = []
const fx = ['shadow', 'halo']
export function skinFrame(skin: number, color: number) {
  return 'fabric' + skin + '_' + color
}
const outfits = ['impFaces.png', 'faceSkins.png']
const loading: Promise<void>[] = []
function loadSheet(page: number) {
  if (loading[page]) return loading[page]
  const sheet = page + 1
  loading[page] = loadImage(outfits[page])
    .then((atlas) => {
      for (let i = 0; i < 32; i++) {
        const key = i < 30 ? skinFrame(page * 5 + 1 + Math.floor(i / 6), i % 6) : fx[i - 30] + sheet
        textures[key] = Laya.Texture.createFromTexture(
          atlas,
          (i % 8) * 100 + 2,
          Math.floor(i / 8) * 100 + 2,
          96,
          96,
        )
      }
      sheets[sheet] = atlas
    })
    .catch((err) => {
      loading[page] = null
      throw err
    })
  return loading[page]
}
// The wardrobe needs both sheets. A returning player only needs their active fabric.
export async function loadOutfits(skin?: number) {
  if (skin == null) await Promise.all(outfits.map((_, page) => loadSheet(page)))
  else if (skin > 0) await loadSheet(Math.ceil(skin / 5) - 1)
}

// Bind the same six textures to every draw path, including cropped stitches, previews and flips.
export function useSkin(value: number) {
  const id = Number.isInteger(value) && value >= 0 && value < skinNames.length ? value : 0
  const sheet = Math.ceil(id / 5)
  // A failed optional download leaves Classic bound and the saved choice intact.
  if (!sheets[sheet]) return id
  textures.tileAtlas = sheets[sheet]
  for (const key of fx) textures[key] = textures[key + sheet]
  for (let color = 0; color < 6; color++) textures['b' + color] = textures[skinFrame(id, color)]
  return id
}
// Laya caches failed loads too. Only bypass the cache when retrying that file.
const failedImages = new Set<string>()
async function loadImage(name: string) {
  try {
    const image = await Laya.loader.load('resources/yarn/' + name, {
      type: Laya.Loader.IMAGE,
      ignoreCache: failedImages.has(name),
    })
    if (!image) throw Error('Missing texture ' + name)
    failedImages.delete(name)
    return image as Laya.Texture
  } catch (error) {
    failedImages.add(name)
    throw error
  }
}
export async function loadPlayArt() {
  const [toys, strands, fur, stage, clear, board, tray] = await Promise.all(
    ['toys.png', 'strands.png', 'fur.jpg', 'stage.png', 'clear.png', 'board.png', 'monster.png'].map(
      loadImage,
    ),
  )
  textures.board = board
  textures.pockets = Laya.Texture.createFromTexture(tray, 0, 0, 736, 196)
  textures.clearAtlas = clear
  if (Laya.DrawTrianglesCmd && !textures.solid) textures.solid = new Laya.Texture(Laya.Texture2D.whiteTexture)
  for (const key in effectFrames) {
    const [x, y, w, h] = effectFrames[key]
    textures[key] = Laya.Texture.createFromTexture(clear, x, y, w, h)
  }
  textures.fur = fur
  textures.strands = strands
  textures.stage = Laya.Texture.createFromTexture(stage, 0, 0, 512, 380)
  textures.rankRow = Laya.Texture.createFromTexture(stage, 0, 384, 504, 56)
  textures.youRow = Laya.Texture.createFromTexture(stage, 0, 444, 504, 68)
  textures.crown = Laya.Texture.createFromTexture(stage, 0, 678, 128, 85)
  textures.champion = Laya.Texture.createFromTexture(stage, 134, 678, 356, 86)
  for (let i = 0; i < 10; i++)
    textures['digit' + i] = Laya.Texture.createFromTexture(stage, i * 50, 768, 50, 70)
  textures.places = Laya.Texture.createFromTexture(stage, 0, 840, 180, 66)
  textures.place = Laya.Texture.createFromTexture(stage, 180, 840, 152, 66)
  textures.rankUp = Laya.Texture.createFromTexture(stage, 332, 840, 180, 66)
  textures.sash = Laya.Texture.createFromTexture(stage, 0, 910, 250, 114)
  textures.wing = Laya.Texture.createFromTexture(stage, 252, 910, 130, 114)
  textures.chevron = Laya.Texture.createFromTexture(stage, 384, 910, 72, 48)
  for (let i = 0; i < 3; i++)
    textures['drum' + (i + 1)] = Laya.Texture.createFromTexture(stage, i * 170, 520, 168, 152)
  for (let i = 0; i < 50; i++)
    textures['toy' + (i + 1)] = Laya.Texture.createFromTexture(
      toys,
      (i % 10) * 200,
      Math.floor(i / 10) * 200,
      200,
      200,
    )
}
export async function loadArt() {
  const [atlas, cloth, panel, title, patches] = await Promise.all(
    ['sprites.png', 'cloth.jpg', 'panel.png', 'title.png', 'patches.png'].map(loadImage),
  )
  textures.toolBase = Laya.Texture.createFromTexture(patches, 104, 425, 94, 86)
  sheets[0] = atlas
  textures.title = title
  for (let i = 0; i < 4; i++)
    textures['patch' + i] = Laya.Texture.createFromTexture(patches, (i % 2) * 512, (i >> 1) * 140, 512, 140)
  for (let i = 0; i < 3; i++)
    textures['badge' + i] = Laya.Texture.createFromTexture(patches, i * 144, 280, 144, 144)
  textures.gear = Laya.Texture.createFromTexture(patches, 0, 424, 96, 88)
  for (let i = 0; i < 5; i++)
    textures['tool' + i] = Laya.Texture.createFromTexture(patches, 440 + i * 116, 280, 116, 116)
  textures.panel = panel
  textures.cloth = cloth
  for (const key in frames) {
    const a = frames[key]
    textures[key] = Laya.Texture.createFromTexture(atlas, a[0], a[1], a[2], a[3])
  }
  for (let color = 0; color < 6; color++) textures[skinFrame(0, color)] = textures['b' + color]
  for (const key of fx) textures[key + '0'] = textures[key]
  useSkin(0)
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
export type Paint = (
  g: G,
  key: string,
  x: number,
  y: number,
  w: number,
  h?: number,
  a?: number,
  color?: string,
) => void
export function pic(
  g: G | TileBatch,
  key: string,
  x: number,
  y: number,
  w: number,
  h = w,
  a = 1,
  color?: string,
) {
  if (w > 0 && h > 0) g.drawTexture(textures[key], x - w / 2, y - h / 2, w, h, null, a, color)
}
// Cropping keeps each stitch at its original scale as the loose edge moves.
export function crop(
  g: G | TileBatch,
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
// Leave the lower margin of the two-line logo behind the header ribbon.
export function peek(g: G, bottom: number, size: number) {
  pic(g, 'title', 375, bottom - size * 0.28, size * 0.83, size * 0.415)
}
export function block(g: G | TileBatch, c: number, x: number, y: number, w = 82, h = w, a = 1, shadow = 1) {
  if (shadow) pic(g, 'shadow', x + 1, y + 3 * shadow, w * 1.1, h * 1.1, a * 0.64)
  pic(g, 'b' + c, x, y, w * 1.025, h * 1.025, a)
}
export function pill(g: G, x: number, y: number, w: number, h: number, c: string) {
  const r = h / 2
  g.drawRect(x + r, y, w - h, h, c)
  g.drawCircle(x + r, y + r, r, c)
  g.drawCircle(x + w - r, y + r, r, c)
}
