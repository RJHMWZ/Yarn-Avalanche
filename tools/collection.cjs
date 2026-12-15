const sharp = require('sharp'),
  { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas')
process.chdir(__dirname)
const dest = '../assets/resources/yarn/'
async function main() {
  await sharp('art/title.png')
    .resize(700, 700, { fit: 'contain', background: '#00000000' })
    .png({ palette: true, colours: 256 })
    .toFile(dest + 'title.png')
  const canvas = createCanvas(2000, 1000),
    g = canvas.getContext('2d')
  const rows = [
    [0, 267, 513, 753, 990, 1254],
    [0, 251, 502, 733, 978, 1254],
  ]
  const cols = [
    [
      [0, 249, 510, 749, 983, 1254],
      [0, 245, 504, 734, 1018, 1254],
      [0, 275, 493, 733, 975, 1254],
      [0, 245, 492, 730, 991, 1254],
      [0, 254, 495, 747, 975, 1254],
    ],
    [
      [0, 253, 493, 747, 1000, 1254],
      [0, 245, 510, 752, 985, 1254],
      [0, 244, 492, 764, 990, 1254],
      [0, 260, 490, 738, 1000, 1254],
      [0, 261, 498, 752, 980, 1254],
    ],
  ]
  for (let k = 0; k < 2; k++) {
    const sheet = await loadImage('art/toys' + (k + 1) + '.png')
    for (let i = 0; i < 25; i++) {
      const row = (i / 5) | 0,
        col = i % 5,
        x = cols[k][row][col],
        y = rows[k][row],
        w = cols[k][row][col + 1] - x,
        h = rows[k][row + 1] - y
      const a = createCanvas(w, h),
        c = a.getContext('2d')
      c.drawImage(sheet, x, y, w, h, 0, 0, w, h)
      const im = c.getImageData(0, 0, w, h),
        d = im.data
      // Isolate the largest contiguous cutout to keep nearby sprite edges out of each cell.
      let biggest = [],
        seen = new Uint8Array(w * h)
      for (let j = 0; j < w * h; j++)
        if (!seen[j] && d[4 * j + 3] > 100) {
          const region = [j]
          seen[j] = 1
          for (let z = 0; z < region.length; z++) {
            const u = region[z]
            for (const v of [u - 1, u + 1, u - w, u + w])
              if (!seen[v] && d[4 * v + 3] > 55) {
                region.push(v)
                seen[v] = 1
              }
          }
          if (region.length > biggest.length) biggest = region
        }
      seen.fill(0)
      for (let j of biggest) seen[j] = 1
      for (let j = 0; j < w * h; j++) if (!seen[j]) d[j * 4 + 3] = 0
      c.putImageData(im, 0, 0)
      const s = 193 / Math.max(w, h),
        n = i + 25 * k
      g.drawImage(
        a,
        (n % 10) * 200 + 100 - (w * s) / 2,
        Math.floor(n / 10) * 200 + 100 - (h * s) / 2,
        w * s,
        h * s,
      )
    }
  }
  await sharp(canvas.toBuffer('image/png'))
    .png({ palette: true, colours: 256, dither: 0.45 })
    .toFile(dest + 'toys.png')
  await require('./trace-patterns.cjs')()
  await sharp(canvas.toBuffer('image/png'))
    .resize(900)
    .flatten({ background: '#faf1db' })
    .png()
    .toFile('../temp/book.png')
  const sheet = createCanvas(1024, 512),
    ctx = sheet.getContext('2d')
  const colors = [
    ['#43d1a9', '#008375', '#075452'],
    ['#ff9267', '#ed4659', '#972a3e'],
    ['#74c9ff', '#3686dc', '#295299'],
    ['#ffca57', '#ff8028', '#974514'],
    ['#d6a3ff', '#9460d5', '#623481'],
    ['#fff4d3', '#f7cc96', '#ad653e'],
  ]
  let seed = 546
  function button(x, y, w, h, c, r) {
    const [a, b, d] = colors[c],
      gradient = ctx.createLinearGradient(0, y, 0, y + h)
    gradient.addColorStop(0, a)
    gradient.addColorStop(1, b)
    ctx.save()
    for (const [offset, fill] of [
      [9, d],
      [1, gradient],
    ]) {
      ctx.beginPath()
      ctx.roundRect(x + 3, y + offset, w - 6, h - 14, r)
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.clip()
    for (let i = 0; i < w * h * 0.19; i++) {
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      ctx.fillStyle = rand() < 0.5 ? '#fff2' : '#621d0c16'
      ctx.fillRect(x + rand() * w, y + rand() * h, 1.4, 2.8)
    }
    ctx.beginPath()
    ctx.roundRect(x + 14, y + 12, w - 28, h - 36, r - 10)
    ctx.setLineDash([9, 8])
    ctx.lineCap = 'round'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#54210f55'
    ctx.stroke()
    ctx.translate(0, -2)
    ctx.lineWidth = 2.8
    ctx.strokeStyle = '#fff6cb'
    ctx.stroke()
    ctx.restore()
  }
  button(0, 0, 512, 140, 0, 62)
  button(512, 0, 512, 140, 1, 62)
  button(0, 140, 512, 140, 2, 62)
  button(512, 140, 512, 140, 5, 45)
  for (let i = 0; i < 6; i++) button(i * 144, 280, 144, 148, i, 67)
  function icon(x, str, col = '#fffae8') {
    ctx.save()
    ctx.translate(x, 424)
    const p = new Path2D(str)
    ctx.lineWidth = 8
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = col
    ctx.stroke(p)
    ctx.restore()
  }
  icon(0, 'M33 11L77 68L44 68 M32 11L32 37 M77 68L77 38')
  icon(
    96,
    'M16 23H24C47 23 47 64 69 64H79L67 52 M79 64L67 76 M16 64H24C47 64 47 23 69 23H79L67 11 M79 23L67 35',
  )
  icon(
    192,
    'M22 14L71 56 M74 14L29 56 M34 64A11 11 0 1 1 12 64A11 11 0 1 1 34 64 M84 64A11 11 0 1 1 62 64A11 11 0 1 1 84 64',
  )
  icon(288, 'M34 12L12 32L34 51 M13 32H52Q89 32 76 74Q71 51 49 53')
  icon(384, 'M22 40V27A19 19 0 0 1 60 27V40 M15 40H67V75H15Z M41 55V60', '#865034')
  icon(480, 'M11 43L47 12L83 43 M23 36V73H71V36 M43 72V54H52V72')
  icon(
    576,
    'M50 19A25 25 0 1 1 49 19 M50 7V18 M50 70V81 M13 44H24 M76 44H87 M24 18L31 25 M69 63L76 70 M24 70L31 63 M69 25L76 18 M50 37A7 7 0 1 1 49 37',
  )
  await sharp(sheet.toBuffer('image/png'))
    .png({ palette: true, colours: 192 })
    .toFile(dest + 'patches.png')
}
main()
