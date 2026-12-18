// Offline monster skin. Keep the playable 656px square and the board turn UVs intact.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const sharp = require('sharp')
const dir = __dirname + '/../assets/resources/yarn/'
const ink = '#210d39'
let seed = 913
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
let g
function surface(w, h) {
  const canvas = createCanvas(w, h)
  g = canvas.getContext('2d')
  g.lineJoin = g.lineCap = 'round'
  return canvas
}
function gradient(y, h, ...colors) {
  const ramp = g.createLinearGradient(0, y, 0, y + h)
  colors.forEach((c, i) => ramp.addColorStop(i / (colors.length - 1), c))
  return ramp
}
function paint(p, color, edge, width) {
  if (color) {
    g.fillStyle = color
    g.fill(p)
  }
  if (edge) {
    g.lineWidth = width
    g.strokeStyle = edge
    g.stroke(p)
  }
}
function box(x, y, w, h, r, ...colors) {
  const p = new Path2D()
  p.roundRect(x, y, w, h, r)
  paint(p, ...colors)
}
function dot(x, y, r, ...colors) {
  const p = new Path2D()
  p.arc(x, y, r, 0, Math.PI * 2)
  paint(p, ...colors)
}
function path(d, ...colors) {
  paint(new Path2D(d), ...colors)
}
function fur() {
  const c = surface(750, 1334)
  box(0, 0, 750, 1334, 0, gradient(0, 1334, '#522198', '#a348dc', '#7126bf', '#9a3ad8', '#481991'))
  for (let y = 1370; y > -80; y -= 37)
    for (let x = -60; x < 820; x += 54) {
      g.save()
      g.translate(x + rand() * 34, y + rand() * 22)
      g.rotate((375 - x) * 0.0014 + rand() * 0.55 - 0.275)
      g.scale(0.85 + rand() * 0.6, 0.75 + rand() * 0.65)
      path(
        'M-35 -15 Q-36 22 -13 46 L-11 31 Q-1 49 15 57 Q10 42 14 29 L23 37 Q41 5 26 -16Z',
        gradient(-16, 70, '#7f42cf00', '#4c099145', '#2a065d75'),
      )
      for (let k = 0; k < 30; k++) {
        const u = rand() * 59 - 30
        path(
          'M' + u + ' -12 q-6 30 ' + rand() * 13 + ' ' + (24 + rand() * 29),
          null,
          rand() < 0.55 ? '#ffd1ff12' : '#24033917',
          rand() * 2 + 0.5,
        )
      }
      g.restore()
    }
  return c
}
function mouth() {
  const c = surface(736, 736)
  box(2, 5, 732, 731, 64, ink)
  box(4, 2, 728, 728, 62, '#8b1155', ink, 4)
  box(6, 4, 724, 719, 59, gradient(0, 728, '#ffaece', '#ff2885', '#f51f68', '#ff7394'))
  box(10, 9, 716, 708, 54, null, '#ff99b8', 4)
  box(16, 15, 704, 704, 49, '#bb124e')
  box(20, 20, 696, 696, 44, ink)
  box(34, 34, 668, 668, 33, '#130d2c', '#550f38', 4)
  for (let y = 40; y < 696; y += 82)
    for (let x = 40; x < 696; x += 82) {
      box(x + 1, y + 1, 80, 80, 16, '#655499')
      box(x + 1, y, 80, 79, 16, gradient(y, 80, '#191538', '#45336b'))
      box(x + 3, y + 5, 76, 73, 14, gradient(y, 74, '#292046', '#392e60'))
    }
  // Crooked fangs of different lengths, leaving a gap between clusters.
  g.translate(368, 368)
  for (let side = 0; side < 4; side++) {
    for (const offset of side === 2 ? [-228, -114, 0, 114, 228] : [-265, -218, -110, 0, 119, 222, 265]) {
      g.save()
      g.translate(offset + (rand() - 0.5) * 9, -357)
      g.rotate((rand() - 0.5) * 0.23)
      g.scale(0.73 + rand() * 0.32, Math.abs(offset) > 240 || side === 2 ? 1 : 0.53 + rand() * 0.38)
      path(
        'M-19 3 Q-22 -4 -4 -5 Q21 -7 20 1 Q19 11 4 26 Q0 30 -4 25 Q-16 15 -19 3Z',
        gradient(-5, 32, '#fff', '#fffadf', '#ecb194'),
        '#581034',
        3,
      )
      path('M-11 1 Q-9 7 -4 11', null, 'white', 4)
      g.restore()
    }
    g.rotate(Math.PI / 2)
  }
  // Slime gathers just inside the corners, clear of the tiles.
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    g.translate(-368, -368)
    path(
      'M12 70 Q0 10 66 11 Q88 24 49 30 Q29 31 33 66 Q36 87 23 90 Q14 91 12 70Z',
      gradient(10, 72, '#eeff43', '#9df51e', '#29cf60'),
      '#272344',
      4,
    )
    path('M18 51 Q16 23 45 19', null, '#fffdb4', 6)
    dot(22, 74, 4, '#eaff98')
    path(
      'M10 566 Q-1 550 20 537 Q37 530 35 557 L29 638 Q28 651 20 650 Q9 649 12 625Z',
      gradient(540, 100, '#dfff47', '#61ef28', '#23be7d'),
      '#272344',
      4,
    )
    path('M17 561 L18 593', null, '#fbffae', 5)
    dot(20, 637, 4, '#eaff98')
    g.restore()
  }
  return c
}
function details() {
  const c = surface(736, 360)
  // The three recessed pockets are aligned with slotX.
  box(5, 5, 726, 188, 50, '#32104e', ink, 6)
  box(6, 3, 724, 181, 48, gradient(0, 186, '#ff99f4', '#e14faa', '#a32ca6'))
  box(11, 9, 714, 169, 44, gradient(0, 178, '#56226c', '#803190'))
  g.setLineDash([9, 9])
  box(17, 15, 702, 157, 39, null, '#ffa1f2', 2.6)
  g.setLineDash([])
  for (const x of [138, 368, 598]) {
    box(x - 109, 24, 218, 141, 34, '#ac56b8')
    box(x - 109, 21, 218, 141, 34, gradient(21, 141, '#220f40', '#4e2268'))
    box(x - 106, 27, 212, 132, 31, gradient(27, 132, '#381750', '#552769'))
  }
  // Eyeball, two pupils and a striped horn.
  g.translate(80, 279)
  const white = g.createRadialGradient(-17, -22, 15, 0, 0, 71)
  ;['#fff', '#fffdf0', '#fff6dd', '#eab3d4'].forEach((color, i) => white.addColorStop(i / 3, color))
  dot(0, 2, 75, '#591459', ink, 7)
  dot(0, -2, 70, white, ink, 5)
  for (let i = 0; i < 2; i++) {
    g.save()
    g.translate(146 + i * 110, 0)
    dot(0, 0, 49, gradient(-48, 96, ...(i ? ['#ff472e', '#ffda1c'] : ['#0ab4ab', '#90ff24'])), ink, 6)
    dot(0, 0, 35, ink)
    dot(-14, -17, 13, 'white')
    dot(13, 10, 6, '#fff')
    g.restore()
  }
  g.translate(320, -70)
  const horn = new Path2D('M20 5 Q57 52 130 61 Q147 103 78 141 Q13 107 8 11 Q8 -4 20 5Z')
  paint(horn, gradient(0, 140, '#fff48b', '#ffc328', '#f07718'), ink, 7)
  g.save()
  g.clip(horn)
  path('M0 42 Q38 43 45 16 L66 26 Q50 60 0 62Z M10 89 Q74 87 81 35 L105 55 Q93 101 29 113Z', '#ff664a')
  path('M18 23 Q27 71 51 90', null, '#fff7bfaa', 8)
  g.restore()
  return c
}
// A radial backdrop behind the logo. Large shapes stay legible at phone size.
function backdrop() {
  const c = surface(750, 1334)
  const glow = g.createRadialGradient(375, 578, 50, 375, 578, 770)
  for (const [stop, color] of [
    [0, '#ffac6d'],
    [0.28, '#ef5eb3'],
    [0.53, '#9838ce'],
    [0.81, '#49208e'],
    [1, '#261161'],
  ])
    glow.addColorStop(stop, color)
  box(0, 0, 750, 1334, 0, glow)
  g.save()
  g.translate(375, 578)
  for (let j = 0; j < 22; j++) {
    g.rotate(Math.PI / 11)
    path('M0 0 L-62 -900 L86 -900Z', '#ffb4f81c')
  }
  g.restore()
  for (let y = 0; y < 1334; y += 14)
    for (let x = y % 28 ? 0 : 7; x < 750; x += 14) {
      const r = 3.4 * Math.sin(Math.hypot(x - 375, y - 578) * 0.009)
      if (r > 0.8) dot(x, y, r, '#34075336')
    }
  for (const side of [1, -1]) {
    g.save()
    g.translate(side > 0 ? 0 : 750, side > 0 ? 0 : -60)
    g.scale(side, 1)
    for (const [x, y, s] of [
      [124, 234, 0.92],
      [41, 397, 0.38],
      [193, 174, 0.33],
      [66, 988, 0.64],
      [136, 1140, 0.39],
      [288, 1180, 0.5],
      [47, 177, 0.3],
    ]) {
      g.save()
      g.translate(x, y)
      g.scale(s, s)
      path('M0 -32 Q2 -3 23 0 Q2 3 0 32 Q-3 3 -23 0 Q-3 -3 0 -32', '#ffdd93')
      g.restore()
    }
    g.restore()
  }
  return c
}
function panel() {
  const c = surface(624, 794)
  box(4, 9, 616, 782, 64, ink, ink, 6)
  box(5, 4, 614, 775, 61, gradient(0, 775, '#ffabdc', '#ff3a96', '#bc1b7d'), ink, 7)
  box(12, 10, 600, 756, 54, null, '#ff88c8', 5)
  box(20, 19, 584, 742, 47, gradient(0, 762, '#512572', '#35174f', '#21113d'), '#801353', 6)
  box(25, 25, 574, 731, 43, null, '#a35dba', 2)
  g.setLineDash([8, 9])
  box(33, 33, 558, 715, 37, null, '#e18bdd', 2.5)
  g.setLineDash([])
  for (const side of [1, -1]) {
    g.save()
    g.translate(312, 0)
    g.scale(side, 1)
    for (const [x, y, s] of [
      [244, 761, 1],
      [202, 761, 0.72],
    ]) {
      g.save()
      g.translate(x, y)
      g.scale(s, s)
      path(
        'M-21 1 Q-20 -8 -5 -30 Q0 -39 6 -31 Q19 -10 21 1 Q21 10 0 10 Q-21 10 -21 1Z',
        gradient(-32, 43, '#fff', '#fff9d7', '#eeb1ae'),
        '#561737',
        3,
      )
      g.restore()
    }
    g.restore()
  }
  return c
}

async function build() {
  for (const [name, draw] of [
    ['cloth', backdrop],
    ['fur', fur],
  ]) {
    await sharp(draw().toBuffer('image/png'))
      .resize(600)
      .jpeg({ quality: 76, mozjpeg: true })
      .toFile(dir + name + '.jpg')
  }
  for (const [name, draw] of [
    ['board', mouth],
    ['monster', details],
    ['panel', panel],
  ]) {
    await sharp(draw().toBuffer('image/png'))
      .png({ palette: true, colours: 256 })
      .toFile(dir + name + '.png')
  }
}
module.exports = build
if (require.main === module) build()
