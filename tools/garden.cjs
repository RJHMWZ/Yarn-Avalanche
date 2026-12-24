// Both screens share a woven backdrop, cream binding and indigo felt.
// Bake the weave and the home illustration once, with no new draw calls during play.
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas')
const sharp = require('sharp')
const path = require('node:path')
const dir = path.join(__dirname, '../assets/resources/yarn/')
const ink = '#123f63',
  cream = '#fffae8',
  white = '#ffffff'
let g
function surface(w, h) {
  const canvas = createCanvas(w, h)
  g = canvas.getContext('2d')
  g.lineCap = g.lineJoin = 'round'
  return canvas
}
function grad(y, h, ...colors) {
  const f = g.createLinearGradient(0, y, 0, y + h)
  colors.forEach((color, i) => f.addColorStop(i / (colors.length - 1), color))
  return f
}
function paint(shape, fill, stroke, sw = 2) {
  if (fill) {
    g.fillStyle = fill
    g.fill(shape)
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = sw
    g.stroke(shape)
  }
}
function box(x, y, w, h, r, ...args) {
  const p = new Path2D()
  p.roundRect(x, y, w, h, r)
  paint(p, ...args)
}
function oval(x, y, a, b, ...args) {
  const p = new Path2D()
  p.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
  paint(p, ...args)
}
function draw(d, ...args) {
  paint(new Path2D(d), ...args)
}
function gold(y, h) {
  return grad(y, h, '#fff8b4', '#ffda48', '#ffb62b', '#f28d1c')
}
function blue(y, h) {
  return grad(y, h, '#61daff', '#29a4ff', '#1872e1', '#2156bc')
}
function seam(...args) {
  g.setLineDash([8, 8])
  box(...args)
  g.setLineDash([])
}
function clothGrain(w, h, intensity) {
  // One repeat is small enough to survive both JPEG and palette compression.
  const tile = createCanvas(12, 12),
    p = tile.getContext('2d')
  for (let i = -1; i < 4; i++) {
    p.fillStyle = '#ffffff'
    p.fillRect(i * 4, 0, 1, 12)
    p.fillStyle = '#08335e'
    p.fillRect(0, i * 4, 12, 1)
    for (let j = 0; j < 3; j++) {
      p.fillStyle = '#ffffff'
      p.fillRect(i * 4 + 1, j * 4 + 1, 2, 1)
    }
  }
  g.save()
  g.globalCompositeOperation = 'source-atop'
  g.globalAlpha = intensity
  g.fillStyle = g.createPattern(tile, 'repeat')
  g.fillRect(0, 0, w, h)
  g.restore()
}
function binding(h, r) {
  // Cream canvas piping is shared by the board and hand.
  box(3, 8, 730, h - 10, r + 2, '#295878')
  box(3, 3, 730, h - 12, r, grad(3, h - 10, '#fffff9', '#fff4da', '#f5dcb1'), ink, 4)
  box(7, 7, 722, h - 22, r - 4, null, '#ffffffde', 3)
  seam(16, 16, 704, h - 38, r - 12, null, '#cc945d', 2.7)
}
function board() {
  const canvas = surface(736, 736)
  binding(736, 50)
  box(29, 29, 678, 677, 28, grad(29, 678, '#0d3455', '#2b6086'), '#fff9e8', 4)
  box(34, 34, 668, 668, 23, '#123e61')
  // Keep the origin, pitch and UVs shared with the flip animation.
  for (let y = 40; y < 696; y += 82)
    for (let x = 40; x < 696; x += 82) {
      box(x + 1, y + 1, 80, 80, 12, '#507d98')
      box(x + 1, y, 80, 79, 12, '#0c304e')
      box(x + 1, y + 3, 80, 76, 11, grad(y, 78, '#204d70', '#2b6084'))
    }
  clothGrain(736, 736, 0.032)
  return canvas
}
function tray() {
  const canvas = surface(736, 196)
  binding(196, 44)
  for (const x of [138, 368, 598]) {
    box(x - 107, 29, 214, 133, 31, white, white, 3)
    box(x - 106, 27, 212, 132, 31, '#103954')
    box(x - 106, 33, 212, 126, 29, grad(33, 126, '#204d70', '#2b6084'))
  }
  clothGrain(736, 196, 0.032)
  return canvas
}
function panel() {
  const canvas = surface(624, 794)
  box(4, 11, 616, 780, 65, ink)
  box(4, 4, 616, 775, 60, gold(5, 774), ink, 6)
  box(14, 14, 596, 751, 52, blue(10, 751), '#fff0aa', 4)
  box(28, 31, 568, 719, 39, grad(31, 720, '#fff5d2', '#fffdf7', '#fff3d5'), '#1859ad', 5)
  seam(40, 42, 544, 696, 31, null, '#f3c57e', 2.5)
  return canvas
}
function backdrop(illustration) {
  const canvas = surface(750, 1500)
  box(0, 0, 750, 1500, 0, grad(0, 1500, '#99d3eb', '#c7eafa', '#d7eff8', '#bde4f5', '#8dcae8'))
  clothGrain(750, 1500, 0.038)
  if (illustration) {
    const glow = g.createRadialGradient(375, 876, 0, 375, 876, 269)
    glow.addColorStop(0, '#174c7173')
    glow.addColorStop(0.78, '#174c7118')
    glow.addColorStop(1, '#174c7100')
    g.save()
    g.translate(375, 876)
    g.scale(1, 0.117)
    g.translate(-375, -876)
    oval(375, 876, 269, 269, glow)
    g.restore()
    g.drawImage(illustration, 102, 532, 546, 364)
  }
  return canvas
}
function button(type) {
  const colors = [
    ['#ffe787', '#ffcc39', '#ffaf16', '#bb6713'],
    ['#ff9786', '#f9665b', '#dd474b', '#ae3842'],
    ['#479ecc', '#3086bb', '#236895', '#13476d'],
    ['#fffef9', '#fff9e8', '#fff0ce', '#bb916a'],
  ][type]
  box(3, 9, 506, 129, 63, ink)
  box(3, 3, 506, 128, 62, colors[3], ink, 5)
  box(6, 5, 500, 116, 57, grad(5, 116, ...colors.slice(0, 3)))
  box(10, 9, 492, 108, 54, null, type === 3 ? '#fffffe' : '#fffcdf80', 3)
  if (type === 0) seam(21, 19, 470, 89, 45, null, '#fff6bb', 3)
}
function badge(id) {
  oval(72, 75, 68, 68, ink)
  oval(
    72,
    69,
    66,
    66,
    id === 1 ? grad(6, 131, '#ff9981', '#e14449') : grad(6, 131, '#459bcb', '#236791'),
    ink,
    5,
  )
  oval(72, 69, 59, 59, null, '#fffdea65', 3)
}
let props
// Use the same materials for the buttons and the moving in-game tools.
function icon(i) {
  const size = i === 3 ? 112 : 108
  g.drawImage(props[4 + i], -size / 2, -size / 2, size, size)
}
function controls() {
  const canvas = surface(1024, 512)
  for (let i = 0; i < 4; i++) {
    g.save()
    g.translate((i % 2) * 512, Math.floor(i / 2) * 140)
    button(i)
    g.restore()
  }
  for (let i = 0; i < 3; i++) {
    g.save()
    g.translate(i * 144, 280)
    badge(i)
    g.restore()
  }
  g.save()
  g.translate(48, 468)
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4)
    box(-8, -39, 16, 20, 4, cream)
  }
  oval(0, 0, 31, 31, cream)
  oval(0, 0, 15, 15, '#206bc6')
  oval(0, 0, 10, 10, '#359cf8')
  g.restore()
  box(107, 430, 88, 78, 19, ink)
  box(107, 428, 88, 75, 19, '#c4925a', ink, 3)
  box(112, 433, 78, 64, 15, grad(433, 64, white, cream, '#ffedbd'), white, 2)
  for (let i = 0; i < 5; i++) {
    g.save()
    g.translate(498 + i * 116, 338)
    icon(i)
    g.restore()
  }
  return canvas
}
// A high-resolution contact sheet for reviewing individual tool symbols outside the UI.
function symbols() {
  const canvas = surface(1392, 928)
  for (let i = 0; i < 6; i++) {
    g.save()
    g.translate((i % 3) * 464 + 232, Math.floor(i / 3) * 464 + 232)
    g.scale(4, 4)
    if (i === 5) g.drawImage(props[2], -56, -56, 112, 112)
    else icon(i)
    g.restore()
  }
  return canvas
}
async function build() {
  props = await require('./garden-props.cjs')()
  await sharp(symbols().toBuffer('image/png'))
    .png({ palette: true, colours: 256, compressionLevel: 9 })
    .toFile(path.join(__dirname, 'art/boosters.png'))
  const hero = await loadImage(path.join(__dirname, 'art/cloth.png'))
  for (const [name, image] of [
    ['cloth', hero],
    ['fur', null],
  ]) {
    await sharp(backdrop(image).toBuffer('image/png'))
      .jpeg({ quality: 91, mozjpeg: true })
      .toFile(dir + name + '.jpg')
  }
  // Keep legacy resource names for existing Laya UUIDs and cached manifests.
  for (const [name, draw] of [
    ['board', board],
    ['monster', tray],
    ['panel', panel],
    ['patches', controls],
  ]) {
    await sharp(draw().toBuffer('image/png'))
      .png({ palette: true, colours: 256, dither: 0.1, compressionLevel: 9 })
      .toFile(dir + name + '.png')
  }
}
module.exports = build
if (require.main === module) build()
