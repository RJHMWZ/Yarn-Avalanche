// Original award-show textures, baked once. No runtime gradients or filters.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const canvas = createCanvas(512, 1024)
const g = canvas.getContext('2d')
g.lineJoin = g.lineCap = 'round'
function ramp(gradient, colors) {
  colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c))
  return gradient
}
const vertical = (y, h, ...colors) => ramp(g.createLinearGradient(0, y, 0, y + h), colors)
function paint(p, fill, stroke, width) {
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
function box(x, y, w, h, r, ...colors) {
  const p = new Path2D()
  p.roundRect(x, y, w, h, r)
  paint(p, ...colors)
}
function oval(x, y, w, h, ...colors) {
  const p = new Path2D()
  p.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  paint(p, ...colors)
}
function path(d, ...colors) {
  paint(new Path2D(d), ...colors)
}
// Radial marquee and a pair of theatre curtains.
g.save()
g.beginPath()
g.rect(0, 0, 512, 380)
g.clip()
box(
  0,
  0,
  512,
  380,
  0,
  ramp(g.createRadialGradient(256, 213, 0, 256, 213, 315), [
    '#ffc36d',
    '#ec529f',
    '#722abc',
    '#35136c',
    '#1a0d3d',
  ]),
)
g.save()
g.translate(256, 217)
for (let i = 0; i < 26; i++) {
  g.rotate(Math.PI / 13)
  path('M0 0 L-27 -350 L18 -350Z', '#ffdf9024')
}
g.restore()
for (const side of [1, -1]) {
  g.save()
  g.translate(side === 1 ? 0 : 512, 0)
  g.scale(side, 1)
  for (let i = 0; i < 4; i++) {
    g.save()
    g.translate(-33 * i, 0)
    path(
      'M0 0 H122 Q99 82 24 136 Q41 230 30 352 H0Z',
      vertical(0, 332, '#eb3487', '#941777', '#501968', '#330e4b'),
      '#481353',
      4,
    )
    path('M112 0 Q92 73 18 131 M16 144 Q27 192 26 270', null, '#ff7ca2', 3)
    g.restore()
  }
  box(-8, 128, 38, 17, 7, vertical(129, 16, '#fff38d', '#ffac2b', '#b94810'), '#532039', 2)
  g.restore()
}
for (let i = 0; i < 48; i++) {
  const x = (i * 173 + 13) % 512,
    y = (i * 87 + 23) % 339
  oval(x, y, (i % 3) + 1, (i % 3) + 1, '#fff5ac99')
}
oval(256, 374, 321, 91, vertical(280, 92, '#cd57ee', '#582596', '#221042'), '#ff84e3', 4)
box(0, 320, 512, 60, 0, vertical(320, 60, '#20103f00', '#20103f'))
g.restore()
function stripe(y, h, colors, outline, seam) {
  box(3, y + 3, 498, h - 6, h * 0.34, vertical(y, h, ...colors), outline, 3)
  g.setLineDash([6, 6])
  box(9, y + 9, 486, h - 18, h * 0.25, null, seam, 1.3)
  g.setLineDash([])
}
stripe(384, 56, ['#563381', '#3d225f'], '#7753aa', '#ad83c078')
stripe(444, 68, ['#7affef', '#16ead0', '#0bb4af'], '#fffda3', '#167985')
const metals = [
  ['#fffbb5', '#ffcd24', '#f4770e', '#852519', '#471435'],
  ['#f5fcff', '#abedff', '#669de8', '#3c4c9b', '#1c1a4d'],
  ['#ffeac0', '#ffa468', '#de5c32', '#962741', '#4e1430'],
]
for (let i = 0; i < 3; i++) {
  const [hi, light, mid, low, base] = metals[i]
  g.save()
  g.translate(i * 170, 520)
  const metal = ramp(g.createLinearGradient(6, 0, 162, 0), [low, mid, hi, light, mid, hi, mid, low])
  box(4, 19, 160, 129, 22, metal, '#270e3a', 5)
  box(10, 28, 148, 111, 18, vertical(28, 110, low, base), hi, 2)
  oval(84, 21, 80, 17, metal, '#351139', 4)
  oval(84, 18, 77, 13, mid, hi, 3)
  oval(84, 20, 65, 9, low)
  for (let j = 0; j < 8; j++) {
    const x = 20 + 18 * j
    oval(x, 128, 3.2, 3.2, hi)
  }
  oval(84, 42, 25, 25, vertical(16, 46, hi, light, mid), base, 3)
  oval(84, 42, 20, 20, null, hi, 2)
  g.restore()
}
g.save()
g.translate(5, 678)
path(
  'M15 72 L4 20 L37 42 L59 6 L82 42 L114 20 L102 72Z',
  vertical(8, 65, '#fffaa2', '#ffdd2d', '#ff810e'),
  '#772338',
  5,
)
path('M12 29 L36 47 L58 13', null, '#fffddd', 5)
box(14, 65, 91, 14, 6, vertical(65, 14, '#fffca3', '#ffae15'), '#863335', 3)
for (const [x, y] of [
  [6, 18],
  [59, 7],
  [112, 18],
])
  oval(x, y, 7, 7, '#ffeb6b', '#993638', 3)
path('M59 32 L70 46 L59 60 L48 46Z', '#ff3475', '#fff6a0', 3)
g.restore()

// The score ticker uses original, heavy, slanted lettering. Keep its bevel and
// counters identical on every device without shipping or rasterizing a font.
const glyphs = {
  0: 'M0 18Q0 0 16 0T32 18V26Q32 44 16 44T0 26Z M12 16V28Q12 34 16 34T20 28V16Q20 10 16 10T12 16Z',
  1: 'M2 9L15 0H25V34H31V44H3V34H12V14L5 18Z',
  2: 'M0 13Q1 0 16 0Q32 0 32 14Q32 24 14 33H32V44H0V35Q1 29 12 22Q20 17 20 14Q20 10 16 10Q12 10 11 16Z',
  3: 'M0 9Q4 0 16 0Q31 0 31 12Q31 19 25 21Q32 23 32 31Q32 44 16 44Q3 44 0 34L10 30Q12 35 16 35Q21 35 21 30Q21 26 14 26H10V18H14Q20 18 20 13Q20 9 16 9Q12 9 10 13Z',
  4: 'M0 24L14 0H28V25H33V35H28V44H17V35H0Z M9 25H18V10Z',
  5: 'M3 0H31V10H13L12 16Q32 11 32 29Q32 44 16 44Q4 44 0 34L10 30Q12 35 16 35Q21 35 21 29Q21 20 10 26L1 24Z',
  6: 'M31 10L21 13Q17 5 12 13L11 18Q30 10 32 28Q33 44 16 44Q0 44 0 23Q0 0 16 0Q28 0 31 10Z M12 29Q12 35 16 35Q21 35 21 29Q21 24 16 24Q12 24 12 29Z',
  7: 'M0 0H32V9Q19 27 18 44H4Q6 27 19 11H0Z',
  8: 'M6 21Q1 18 1 12Q1 0 16 0T31 12Q31 18 26 21Q32 24 32 31Q32 44 16 44T0 31Q0 24 6 21Z M12 13Q12 18 16 18T20 13T16 8T12 13 M11 30Q11 36 16 36T21 30T16 24T11 30',
  9: 'M1 34L11 31Q15 39 20 31L21 26Q2 34 0 16Q-1 0 16 0Q32 0 32 21Q32 44 16 44Q4 44 1 34Z M20 15Q20 9 16 9Q11 9 11 15Q11 20 16 20Q20 20 20 15Z',
  P: 'M0 0H16Q32 0 32 15T16 30H12V44H0Z M12 10V20H15Q21 20 21 15T15 10Z',
  L: 'M0 0H12V33H29V44H0Z',
  A: 'M-2 44L8 0H24L34 44H22L21 37H11L10 44Z M13 28H19L16 10Z',
  C: 'M32 15L21 17Q20 10 16 10Q11 10 11 22Q11 34 16 34Q21 34 21 26L32 28Q31 44 16 44Q0 44 0 22T16 0Q31 0 32 15Z',
  E: 'M0 0H30V10H12V17H27V26H12V34H30V44H0Z',
  S: 'M31 10L21 14Q16 6 12 11Q9 15 20 18Q32 21 32 31Q32 44 16 44Q3 44 0 33L11 29Q16 38 21 33Q24 29 12 26Q0 23 0 13Q0 0 16 0Q28 0 31 10Z',
  '!': 'M0 0H14L12 29H2Z M1 33H13V44H1Z',
  H: 'M0 0H12V16H20V0H32V44H20V27H12V44H0Z',
  M: 'M0 44V0H14L20 20L26 0H40V44H29V21L23 39H17L11 21V44Z',
  I: 'M0 0H12V44H0Z',
  N: 'M0 44V0H11L22 22V0H33V44H22L11 23V44Z',
  R: 'M0 0H17Q32 0 32 14Q32 24 25 27L34 44H21L14 29H12V44H0Z M12 10V20H15Q21 20 21 15T15 10Z',
  K: 'M0 0H12V17L21 0H34L22 20L35 44H21L14 29L12 32V44H0Z',
  U: 'M0 0H12V29Q12 34 16 34T20 29V0H32V29Q32 44 16 44T0 29Z',
}
function lettering(text, x, y, w, h, gold) {
  const group = new Path2D()
  let left = 0
  for (const c of text) {
    if (c !== ' ')
      group.addPath(new Path2D(glyphs[c === 'O' ? '0' : c]), { a: 1, b: 0, c: 0, d: 1, e: left, f: 0 })
    left += ({ '!': 14, I: 12, M: 40, ' ': 12, L: 29 }[c] || 32) + 5
  }
  g.save()
  g.translate(x + 2, y + 2)
  g.scale((w - 4) / (left + 12), (h - 4) / 62)
  g.transform(1, 0, -0.11, 1, 11, 6)
  for (const [dy, width, color] of [
    [5, 10, '#350d45'],
    [0, 10, '#350d45'],
    [3, 5, gold ? '#ed6206' : '#bb65b0'],
    [0, 1.6, gold ? '#fff596' : '#fff'],
  ]) {
    g.save()
    g.translate(0, dy)
    paint(group, null, color, width)
    g.restore()
  }
  g.fillStyle = gold
    ? vertical(0, 44, '#fffddc', '#ffef77', '#ffdf24', '#ffb007', '#ffdd2c')
    : vertical(0, 44, '#fff', '#fff', '#ffe4f6')
  g.fill(group, 'evenodd')
  g.restore()
}
lettering('CHAMPION!', 134, 678, 356, 86, true)
for (let i = 0; i < 10; i++) lettering(String(i), i * 50, 768, 50, 70, true)
lettering('PLACES!', 0, 840, 180, 66, false)
lettering('PLACE!', 180, 840, 152, 66, false)
lettering('RANK UP!', 332, 840, 180, 66, true)

// Mirrored satin ribbon, gilded feather and one rising chevron.
g.save()
g.translate(0, 910)
const ribbon = 'M-8 7 Q90 3 228 16 Q247 18 244 35 L233 90 Q231 109 211 105 Q110 94 -8 100Z'
g.save()
g.translate(0, 4)
path(ribbon, '#811242', '#270b44', 7)
g.restore()
path(ribbon, vertical(7, 95, '#ff98d6', '#ff226e', '#ec0958', '#a7084c'), '#ffbd40', 5)
path('M-8 8 Q90 4 228 17Q243 18 243 30', null, '#fffcb2', 3)
g.setLineDash([5, 6])
path('M-8 16 Q95 11 224 25 Q237 26 235 36 L225 88 Q224 98 211 96 Q110 85 -8 91', null, '#ffb3cd', 1.8)
g.setLineDash([])
g.restore()
g.save()
g.translate(273, 910)
g.scale(0.88, 1)
for (let i = 2; i >= 0; i--) {
  g.save()
  g.translate(-i * 13, i * 24)
  g.scale(1, 1 - i * 0.13)
  const feather = 'M10 21Q92 25 117 5Q118 44 76 53L10 60Z'
  path(feather, vertical(5, 55, '#fffaaa', '#ffda26', '#fa8911', '#da4317'), '#441344', 6)
  path('M14 24Q87 28 113 11Q110 35 20 39Z', '#fff39f')
  path('M16 25 Q92 27 113 10', null, '#fffedf', 3)
  g.restore()
}
g.restore()
g.save()
g.translate(384, 910)
const chevron = 'M6 24L31 6Q36 2 41 6L66 24V43L36 24L6 43Z'
path(chevron, vertical(5, 38, '#efffff', '#44ffdf', '#00d6de'), '#411046', 7)
path('M9 25L36 6L63 25', null, '#fff', 3)
g.restore()
require('sharp')(canvas.toBuffer('image/png'))
  .png({ palette: true, colours: 240, dither: 0.1 })
  .toFile(__dirname + '/../assets/resources/yarn/stage.png')
