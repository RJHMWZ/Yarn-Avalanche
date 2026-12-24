// Flat UI for the garden theme. Bake highlights, stitches and shadows once, at atlas resolution.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const sharp = require('sharp')
const path = require('node:path')
const dir = path.join(__dirname, '../assets/resources/yarn/')
const ink = '#15498e',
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
function board() {
  const canvas = surface(736, 736)
  box(3, 7, 730, 727, 53, '#255aab')
  box(4, 3, 728, 723, 50, grad(0, 736, '#ffffff', '#e1faff', '#c2e7ff'), ink, 5)
  box(12, 11, 712, 706, 43, grad(11, 700, '#408eec', '#347ede', '#2f71c8'), white, 3)
  seam(22, 21, 692, 686, 34, null, '#e7faff', 2.6)
  box(32, 32, 672, 672, 24, grad(32, 668, '#194781', '#4381d6'), '#204f9a', 5)
  // Keep the origin, pitch and UVs shared with the flip animation.
  for (let y = 40; y < 696; y += 82)
    for (let x = 40; x < 696; x += 82) {
      box(x + 1, y + 1, 80, 80, 12, '#6797df')
      box(x + 1, y, 80, 79, 12, '#214b89')
      box(x + 1, y + 3, 80, 76, 11, grad(y, 78, '#28579a', '#3569ac'))
    }
  return canvas
}
function tray() {
  const canvas = surface(736, 196)
  box(4, 9, 728, 184, 46, '#356dba')
  box(4, 4, 728, 181, 44, grad(0, 185, white, '#dcf6ff', '#89cbfa'), '#2c71bf', 5)
  seam(14, 13, 708, 163, 36, null, '#63aae9', 2.6)
  for (const x of [138, 368, 598]) {
    box(x - 107, 29, 214, 133, 31, white, white, 3)
    box(x - 106, 27, 212, 132, 31, '#18477f')
    box(x - 106, 33, 212, 126, 29, grad(33, 126, '#23548e', '#356bb4'))
  }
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
function sky() {
  const canvas = surface(750, 1500)
  box(0, 0, 750, 1500, 0, grad(0, 1500, '#68bbfc', '#a0e6ff', '#d2f5ff', '#95d5ff', '#72b9f6'))
  for (const [x, y, s] of [
    [12, 94, 0.74],
    [704, 159, 0.89],
    [-5, 471, 1],
    [764, 592, 1],
    [3, 1170, 0.74],
    [748, 1105, 1],
  ]) {
    g.save()
    g.translate(x, y)
    g.scale(s, s)
    draw(
      'M-171 2 Q-173 -24 -113 -30 C-110 -76 -69 -75 -42 -64 C-33 -142 54 -129 62 -70 Q127 -82 126 -34 Q174 -34 177 0 Q8 27 -171 2Z',
      grad(-121, 132, '#ffffff9e', '#ffffff2b'),
    )
    g.restore()
  }
  for (let i = 0; i < 42; i++) {
    g.save()
    g.translate((i * 163 + 24) % 748, (i * 401 + 91) % 1500)
    const s = 0.4 + (i % 5) * 0.12
    g.scale(s, s)
    draw('M0 -13 Q1 -1 10 0 Q1 1 0 13 Q-1 1 -10 0 Q-1 -1 0 -13', '#ffffff94')
    g.restore()
  }
  return canvas
}
function button(type) {
  const fills = [
    ['#bdf44a', '#88e520', '#5fbe0b', '#48a50c'],
    ['#ff9b81', '#ff6263', '#ee4254', '#d6253d'],
    ['#61dfff', '#2bacff', '#1776ee', '#1f5ac4'],
    [white, '#fffced', '#fff4ce', '#ffd689'],
  ]
  const outline = ['#548c09', '#ad2939', ink, '#2870bd'][type]
  box(4, 11, 504, 127, 60, ink)
  box(4, 4, 504, 124, 59, type === 3 ? blue(0, 130) : gold(0, 130), ink, 5)
  box(13, 12, 486, 105, 52, grad(12, 106, ...fills[type]), outline, 3)
  draw('M41 39 Q54 21 81 21 H433 Q465 22 474 42 Q422 31 247 32 Q70 31 41 39Z', '#ffffff70')
  oval(38, 48, 7, 5, '#ffffffaf')
}
function badge(id) {
  oval(72, 77, 69, 69, ink)
  oval(72, 70, 67, 67, gold(3, 135), ink, 4)
  oval(
    72,
    69,
    58,
    58,
    id === 1 ? grad(11, 116, '#ff9992', '#ff4551', '#c82950') : blue(11, 116),
    '#fff5ba',
    3,
  )
  draw('M29 42 Q52 6 92 24', null, '#ffffff80', 6)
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
  box(107, 428, 88, 75, 19, blue(428, 75), ink, 3)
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
  await sharp(path.join(__dirname, 'art/cloth.png'))
    .resize(750, 1500)
    .jpeg({ quality: 89, mozjpeg: true })
    .toFile(dir + 'cloth.jpg')
  await sharp(sky().toBuffer('image/png'))
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(dir + 'fur.jpg')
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
