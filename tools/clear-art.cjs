// Small pre-baked sprites for the moving seams. No runtime blur, masks or font dependencies.
const { createCanvas, Path2D, GlobalFonts } = require('@napi-rs/canvas')
const sharp = require('sharp')
const canvas = createCanvas(1024, 1024)
const g = canvas.getContext('2d')
g.lineCap = g.lineJoin = 'round'
const tau = 2 * Math.PI
function ramp(gradient, ...colors) {
  colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c))
  return gradient
}
function vertical(a, b, ...colors) {
  return ramp(g.createLinearGradient(0, a, 0, b), ...colors)
}
function radial(r, ...colors) {
  return ramp(g.createRadialGradient(0, 0, 0, 0, 0, r), ...colors)
}
function paint(p, fill, stroke, width) {
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke(p)
  }
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
}
function disc(x, y, r, fill) {
  const p = new Path2D()
  p.arc(x, y, r, 0, tau)
  paint(p, fill)
}
function at(x, y, fn) {
  g.save()
  g.translate(x, y)
  fn()
  g.restore()
}
// Paint all outlines before the faces so the extruded letters share one dark silhouette.
const palette = [
  ['Yum!', '#fff88c', '#ffbe23', '#ff7533'],
  ['Good!', '#cafffc', '#48ffcd', '#00bfde'],
  ['Great!', '#fbff99', '#ffdc2c', '#ff8112'],
  ['Amazing!', '#fff3ff', '#ff96f7', '#fa4ba0'],
  ['Excellent!', '#fffac1', '#ffdb48', '#fe7d21'],
  ['Perfect!', '#ffffaa', '#ffdd30', '#ff8311'],
]
const font = process.env.YARN_DISPLAY_FONT || 'C:/Windows/Fonts/ariblk.ttf'
if (!GlobalFonts.registerFromPath(font, 'ClearDisplay'))
  throw Error('Set YARN_DISPLAY_FONT to the Arial Black font file')
g.font = '112px ClearDisplay'
for (let n = 0; n < palette.length; n++)
  at(336, 80 + 166 * n, () => {
    const [word, a, b, c] = palette[n]
    const chars = Array.from(word)
    const widths = chars.map((s) => g.measureText(s).width + 1)
    const width = widths.reduce((s, v) => s + v)
    g.scale(Math.min(1.2, 608 / width), 1)
    const layer = (dy, line, ink, face) => {
      let x = -width / 2
      chars.forEach((char, i) => {
        const w = widths[i],
          u = (2 * x + w) / width
        at(x + w / 2, 24 + 17 * u * u + dy, () => {
          g.rotate(u * 0.105 + (i % 2 ? -0.019 : 0.02))
          g.transform(1, 0, -0.065, 1, 0, 0)
          g.textAlign = 'center'
          if (line) {
            g.strokeStyle = ink
            g.lineWidth = line
            g.strokeText(char, 0, 0)
          }
          if (face) {
            g.fillStyle = face
            g.fillText(char, 0, 0)
          }
        })
        x += w
      })
    }
    layer(11, 30, '#421043', '#421043')
    layer(0, 30, '#421043', '#421043')
    layer(8, 21, '#aa3261', '#aa3261')
    layer(0, 21, '#fff3cf', '#fff3cf')
    layer(4, 11, '#ac391a', '#ac391a')
    layer(0, 9, '#73203a', '#73203a')
    layer(0, 2, a, vertical(-80, 8, '#ffffff', a, b, b, c))
  })
// A tiny sewn-on label below the cheer for the second and later waves of one move.
at(60, 80, () => {
  const patch = new Path2D()
  patch.roundRect(-54, -18, 108, 36, 16)
  paint(patch, vertical(-18, 18, '#15c8ca', '#035c98'), '#40134e', 8)
  paint(patch, null, '#fff2ad', 3)
  g.setLineDash([3, 3])
  const seam = new Path2D()
  seam.roundRect(-50, -14, 100, 28, 13)
  paint(seam, null, '#a6ffff', 1)
  g.font = '17px ClearDisplay'
  g.fillStyle = '#ffffff'
  g.fillText('CHAIN', -40, 6)
})
// Double stitched wave with a soft gold edge and a distinct travelling dashed seam.
at(852, 170, () => {
  const glow = g.createRadialGradient(0, 0, 77, 0, 0, 166)
  ;[
    [0, '#ffb30000'],
    [0.43, '#ff9a181f'],
    [0.69, '#ff941ea0'],
    [0.77, '#fffda8f0'],
    [0.85, '#ffb71185'],
    [1, '#ff940000'],
  ].forEach(([k, c]) => glow.addColorStop(k, c))
  disc(0, 0, 166, glow)
  for (const [r, w, c] of [
    [145, 4, '#fffde3'],
    [134, 3, '#ffdf55'],
    [119, 4, '#fffab2'],
  ]) {
    const p = new Path2D()
    p.arc(0, 0, r, 0, tau)
    if (r === 119) g.setLineDash([8, 10])
    paint(p, null, c, w)
  }
})
at(852, 386, () => {
  g.scale(1, 0.25)
  disc(0, 0, 164, radial(164, '#ffffdc', '#ffdf68ee', '#ff922cb0', '#ff590000'))
  paint(new Path2D('M-161 0Q-6 -10 156 0Q-6 21 -161 0Z'), '#fffef3')
})
function twinkle(r, fill, stroke, width) {
  const p = new Path2D()
  p.moveTo(0, -r)
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    p.quadraticCurveTo(
      r * 0.1 * (Math.sin(a) + Math.cos(a)),
      r * 0.1 * (Math.sin(a) - Math.cos(a)),
      r * Math.cos(a),
      r * Math.sin(a),
    )
  }
  paint(p, fill, stroke, width)
}
at(775, 529, () => {
  disc(0, 0, 91, radial(91, '#fffef6', '#fff9a2', '#ffc22b9c', '#ff642000'))
  at(0, 0, () => {
    g.rotate(0.785)
    twinkle(58, '#fffad2', '#ffb011', 4)
  })
  twinkle(88, '#ffffff', '#ffed8a', 4)
  disc(0, 0, 23, '#fff')
})
at(945, 480, () => {
  const p = new Path2D()
  for (let i = 0; i <= 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 === 0 ? 34 : 19
    p.lineTo(r * Math.sin(a), -r * Math.cos(a))
  }
  p.closePath()
  paint(p, '#ff9317', '#813053', 11)
  paint(p, vertical(-24, 27, '#ffffd9', '#ffe139', '#ff8610'), '#fffbc2', 6)
  paint(new Path2D('M-15 -6L-5 -9L0 -22'), null, '#fff', 4)
})
at(940, 574, () => {
  const p = new Path2D(
    'M-30 24C-48 15 -42 -7 -30 -10 C-31 -31 -13 -35 -4 -29 C6 -46 35 -32 30 -13 C48 -8 45 16 33 20 C29 34 13 36 6 30 C-2 44 -23 37 -30 24',
  )
  paint(p, vertical(-10, 36, '#ffffff', '#ffefdb', '#f4aec2'), '#fff7e5', 3)
  paint(new Path2D('M-20 -12Q-9 -23 -3 -12M8 -21Q15 -25 20 -18'), null, '#ffeacc', 4)
})
at(762, 661, () => {
  const p = new Path2D('M-64 16C-27 20 -23 -28 -8 -22C14 -15 -30 24 9 18C33 14 38 -16 65 -18')
  paint(p, null, '#ffffff', 12)
  paint(p, null, '#cdb1b5', 4)
})
at(927, 665, () => {
  g.scale(1, 0.24)
  disc(0, 0, 75, radial(75, '#ffffffff', '#ffffffbf', '#ffffff00'))
  paint(new Path2D('M-74 0L42 -12Q70 0 42 12Z'), '#ffffff')
})
at(852, 858, () => {
  for (let j = 0; j < 24; j++) {
    const r = 114 + ((j * 43) % 50)
    const p = new Path2D('M-6 0L-13 -' + r + 'L14 -' + (r - 8) + 'L6 0Z')
    paint(p, vertical(0, -r, '#fffecf', '#ffdf64ad', '#ffb21700'))
    g.rotate(tau / 24)
  }
})
sharp(canvas.toBuffer('image/png'))
  .png({ palette: true, colours: 252, dither: 0 })
  .toFile(__dirname + '/../assets/resources/yarn/clear.png')
