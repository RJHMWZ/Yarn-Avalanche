const sharp = require('sharp'),
  { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas')
process.chdir(__dirname)
const dest = '../assets/resources/yarn/'
async function main() {
  await sharp('art/title.png')
    .resize(600, 600, { fit: 'contain', background: '#00000000' })
    .png({ palette: true, colours: 256, compressionLevel: 9, dither: 0.25 })
    .toFile(dest + 'title.png')
  const canvas = createCanvas(2000, 1000),
    g = canvas.getContext('2d')
  // Measured gutters between the 5x5 plush monster cutouts on each source sheet.
  const rows = [
    [0, 252, 498, 744, 992, 1254],
    [0, 251, 499, 747, 993, 1254],
  ]
  const cols = [
    [
      [0, 265, 500, 757, 995, 1254],
      [0, 251, 500, 757, 994, 1254],
      [0, 260, 500, 752, 997, 1254],
      [0, 265, 485, 751, 991, 1254],
      [0, 252, 488, 749, 984, 1254],
    ],
    [
      [0, 256, 503, 744, 1014, 1254],
      [0, 249, 485, 759, 982, 1254],
      [0, 250, 493, 743, 1011, 1254],
      [0, 245, 492, 732, 995, 1254],
      [0, 242, 493, 746, 981, 1254],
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
      if (biggest.length < 15000) throw Error('Missing monster ' + (25 * k + i + 1))
      seen.fill(0)
      for (let j of biggest) seen[j] = 1
      for (let j = 0; j < w * h; j++) {
        const alpha = j * 4 + 3
        d[alpha] = seen[j] ? ((d[alpha] - 72) * 255) / 183 : 0
      }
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
    .png({ palette: true, colours: 128, dither: 0.18, compressionLevel: 9 })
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
  for (let i = 0; i < 3; i++) button(i * 144, 280, 144, 148, i, 67)
  ctx.save()
  ctx.translate(0, 424)
  const gear = new Path2D(
    'M50 19A25 25 0 1 1 49 19 M50 7V18 M50 70V81 M13 44H24 M76 44H87 M24 18L31 25 M69 63L76 70 M24 70L31 63 M69 25L76 18 M50 37A7 7 0 1 1 49 37',
  )
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#fffae8'
  ctx.stroke(gear)
  ctx.restore()
  // Reuse the old badge and icon strip. The bomb spark starts above the 512px grid line.
  for (let i = 0; i < 6; i++) {
    const top = i < 3 ? 0 : i === 4 ? 500 : 512
    const height = i < 3 ? (i === 1 ? 500 : 512) : 1024 - top
    const sprite = await sharp('art/boosters.png')
      .extract({ left: (i % 3) * 512, top, width: 512, height })
      .linear([1, 1, 1, 1.1], [0, 0, 0, -23])
      .resize(112, 112, { fit: 'contain', background: '#00000000' })
      .png()
      .toBuffer()
    ctx.drawImage(await loadImage(sprite), 442 + (i % 5) * 116, i < 5 ? 282 : 398)
  }
  await sharp(sheet.toBuffer('image/png'))
    .png({ palette: true, colours: 128, dither: 0.12, compressionLevel: 9 })
    .toFile(dest + 'patches.png')
}
main()
