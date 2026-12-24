// Bake all in-play textile effects together. Each frame has its own safe gutter.
const { createCanvas, Path2D, GlobalFonts } = require('@napi-rs/canvas')
const sharp = require('sharp')
const fs = require('node:fs')
const path = require('node:path')
const canvas = createCanvas(1024, 1024)
const g = canvas.getContext('2d')
g.lineCap = g.lineJoin = 'round'
const frames = {}
const blue = '#123f63',
  cream = '#fffbe6'
let props
function frame(name, x, y, w, h, fn) {
  for (const [key, [l, t, a, b]] of Object.entries(frames))
    if (x < l + a && l < x + w && y < t + b && t < y + h) throw Error(name + ' overlaps ' + key)
  if (x + w > 1024 || y + h > 1024) throw Error('Overflow ' + name)
  frames[name] = [x, y, w, h]
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.translate(x + w / 2, y + h / 2)
  fn()
  g.restore()
}
function linear(y, b, ...colors) {
  const f = g.createLinearGradient(0, y, 0, b)
  colors.forEach((v, i) => f.addColorStop(i / (colors.length - 1), v))
  return f
}
function draw(shape, fill, stroke, width) {
  const p = typeof shape === 'string' ? new Path2D(shape) : shape
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke(p)
  }
}
function type(s, x, y, px, fill, stroke, width) {
  g.font = px + 'px GardenRound'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.strokeText(s, x, y)
  }
  g.fillStyle = fill
  g.fillText(s, x, y)
}
function symbol(id, x, y, d) {
  g.drawImage(props[id], x - d / 2, y - d / 2, d, d)
}
function ribbon(word, n) {
  const peak = n === 5
  const edge = peak ? '#b95a13' : blue
  const fabric = peak
    ? ['#fff6af', '#ffdd57', '#ffb52b']
    : n < 2
      ? ['#41d4b8', '#10ac99', '#087d81']
      : ['#60b3da', '#398ab8', '#236895']
  const face = 'M-189 -33 Q0 -68 189 -33 L183 49 Q0 20 -183 49Z'
  for (const side of [1, -1]) {
    g.save()
    g.scale(side, 1)
    draw('M138 -14 L245 -6 L219 26 L239 55 L149 43 Z', linear(-10, 49, ...fabric), edge, 5)
    draw('M139 25 L183 48 L153 27Z', edge, edge, 4)
    g.restore()
  }
  draw(face, linear(-44, 46, ...fabric), edge, 6)
  g.setLineDash([6, 6])
  draw('M-180 -25 Q0 -60 180 -25 M-176 39 Q0 12 176 39', null, peak ? '#fffef0' : '#dcfff9', 2.8)
  g.setLineDash([])
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    g.translate(177, 1)
    g.scale(0.31, 0.31)
    button()
    g.restore()
  }
  const size = [63, 62, 62, 55, 51, 61][n]
  const ink = peak ? '#834010' : n < 2 ? '#086a69' : '#174d93'
  type(word, 0, -1, size, ink, ink, 6)
  type(word, 0, -4, size, cream, ink, 4)
}
function seamLoop() {
  for (let i = 0; i < 2; i++) {
    const p = new Path2D()
    p.arc(0, 0, 102 - i * 8, 0, Math.PI * 2)
    if (i) g.setLineDash([7, 7])
    draw(p, null, i ? '#fffdf2' : '#ffd45b', i ? 3.5 : 5)
  }
}
function button() {
  for (const radius of [68, 52]) {
    const ring = new Path2D()
    ring.arc(0, 0, radius, 0, 2 * Math.PI)
    draw(ring, linear(-68, 68, '#fff5bd', '#ffcb48', '#ec8a18'), '#985310', 4)
  }
  for (const x of [-21, 21]) {
    const hole = new Path2D()
    hole.arc(x, 0, 11, 0, 2 * Math.PI)
    draw(hole, '#8c4e12')
  }
  draw('M-21 0 L21 0', null, cream, 10)
}
function clipping(color) {
  draw('M-10 22 C-18 2 16 -5 10 -22', null, color, 13)
  draw('M-11 21 C-17 2 15 -5 9 -22', null, '#ffffff80', 3)
}
function littleStar() {
  draw('M0 -45 Q4 -5 35 0 Q5 4 0 45 Q-5 4 -35 0 Q-4 -5 0 -45', cream, '#ffcd52', 3)
}
async function build() {
  props = await require('./garden-props.cjs')()
  const font = process.env.YARN_DISPLAY_FONT || 'C:/Windows/Fonts/ARLRDBD.TTF'
  if (
    !GlobalFonts.registerFromPath(font, 'GardenRound') &&
    !GlobalFonts.registerFromPath('C:/Windows/Fonts/ariblk.ttf', 'GardenRound')
  )
    throw Error('Set YARN_DISPLAY_FONT to a rounded bold font')
  const words = ['Nice!', 'Good!', 'Great!', 'Amazing!', 'Excellent!', 'Perfect!']
  words.forEach((word, i) => frame(word, 0, 124 * i, 512, 124, () => ribbon(word, i)))
  const propsToPack = {
    basket: 2,
    glove: 9,
    feltArrow: 10,
    rewindSpool: 11,
    scissorArm: 12,
    moveHeart: 7,
  }
  Object.entries(propsToPack).forEach(([name, id], i) => {
    frame(name, 514 + (i % 3) * 168, 2 + Math.floor(i / 3) * 168, 166, 166, () => {
      symbol(id, 0, 0, 162)
      if (name === 'moveHeart') type('+1', 0, -4, 63, cream, '#26651c', 7)
    })
  })
  frame('sewButton', 514, 338, 166, 166, button)
  frame('chain', 0, 752, 220, 72, () => {
    const p = new Path2D()
    p.roundRect(-104, -30, 208, 60, 27)
    draw(p, linear(-30, 30, '#4caff9', '#1c65b9'), blue, 5)
    g.setLineDash([5, 5])
    const q = new Path2D()
    q.roundRect(-97, -23, 194, 46, 20)
    draw(q, null, '#daefff', 2)
    type('Chain', -26, 0, 34, cream)
  })
  for (let i = 0; i < 10; i++)
    frame('count' + i, i * 46, 829, 46, 59, () => type(String(i), 0, 0, 46, '#ffec7e', blue, 4))
  frame('needle', 226, 752, 264, 58, () => {
    draw(
      'M-104 -9 L89 -7 L127 0 L89 7 L-104 9Z',
      linear(-9, 9, '#fff9d6', '#ffcc65', '#ce6c23'),
      '#a3541b',
      3,
    )
    draw('M-91 -4 L89 -3', null, '#fffbc7', 3)
    const p = new Path2D()
    p.arc(-106, 0, 20, 0, Math.PI * 2)
    draw(p, linear(-18, 19, '#fff4a2', '#eda12e', '#a84a13'), '#8a4319', 3)
    draw('M-117 -7 Q-111 -15 -101 -12', null, '#fffbe6', 4)
  })
  frame('hoop', 516, 512, 218, 218, seamLoop)
  frame('flare', 743, 512, 100, 100, littleStar)
  frame('creamThread', 851, 512, 60, 64, () => clipping('#ffe594'))
  frame('coralThread', 917, 512, 60, 64, () => clipping('#ff8590'))
  frame('curl', 748, 625, 148, 62, () => {
    const p = 'M-66 16C-27 20 -23 -28 -8 -22C14 -15 -30 24 9 18C33 14 38 -16 65 -18'
    draw(p, null, '#d6d0cf', 9)
    draw(p, null, '#ffffff', 5)
  })
  frame('stitch', 914, 599, 96, 40, () => {
    draw('M-44 0 Q-12 -17 44 0 Q-20 19 -44 0', linear(-6, 7, '#fff', '#fff8b4', '#ffca45'), '#a56924', 2)
  })
  // Keep opaque green in the central stripe so the direction remains visible over every colour.
  frame('hem', 2, 905, 560, 34, () => {
    const p = new Path2D()
    p.roundRect(-274, -12, 548, 24, 12)
    draw(p, linear(-12, 12, '#83fff3', '#4cdbcf', '#27cdbd'), '#0d6184', 4)
    g.setLineDash([10, 9])
    draw('M-259 -5 H259 M-259 5 H259', null, '#e7fff8', 2)
  })
  frame('fold', 2, 950, 664, 18, () => {
    draw('M-327 0 H327', null, '#134f8b', 10)
    draw('M-327 0 H327', null, '#38c9c5', 6)
    for (let x = -323; x < 320; x += 16) draw('M' + x + ' 3 l7 -6', null, '#edfff3', 3)
  })
  frame('sewnLine', 2, 975, 664, 22, () => {
    draw('M-327 0 H327', null, '#ba7219', 8)
    draw('M-327 0 H327', null, '#ffca43', 5)
    g.setLineDash([9, 8])
    draw('M-327 0 H327', null, '#fffbea', 3.5)
  })
  await sharp(canvas.toBuffer('image/png'))
    .png({ palette: true, colours: 256, dither: 0.08, compressionLevel: 9 })
    .toFile(path.join(__dirname, '../assets/resources/yarn/clear.png'))
  const lines = Object.entries(frames).map(([k, r]) => "  '" + k + "': [" + r.join(', ') + '],')
  fs.writeFileSync(
    path.join(__dirname, '../src/ui/EffectAtlas.ts'),
    '// Generated by tools/clear-art.cjs\nexport const effectFrames: Record<string, number[]> = {\n' +
      lines.join('\n') +
      '\n}\n',
  )
}
build().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
