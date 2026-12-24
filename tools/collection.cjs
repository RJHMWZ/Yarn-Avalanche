const sharp = require('sharp')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
process.chdir(__dirname)
const dest = '../assets/resources/yarn/'

// On both source sheets the knitted shapes have distinct alpha from the background.
// Label connected regions before cutting cells so off-centre ears and leaves stay intact.
async function cutSheet(file, threshold, g, offset) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const visit = new Uint8Array(w * h)
  const items = new Map()
  for (let i = 0; i < w * h; i++) {
    if (visit[i] || data[i * 4 + 3] < threshold) continue
    const region = [i]
    visit[i] = 1
    let l = w,
      r = 0,
      t = h,
      b = 0
    for (let a = 0; a < region.length; a++) {
      const v = region[a],
        x = v % w,
        y = Math.floor(v / w)
      l = Math.min(l, x)
      r = Math.max(r, x)
      t = Math.min(t, y)
      b = Math.max(b, y)
      for (const p of [v - w, v + w, v - 1, v + 1]) {
        if (p < 0 || p >= w * h || visit[p] || data[p * 4 + 3] < threshold || Math.abs((p % w) - x) > 1)
          continue
        visit[p] = 1
        region.push(p)
      }
    }
    if (region.length < 15000) continue
    const id = Math.floor((2.5 * (t + b)) / h) * 5 + Math.floor((2.5 * (l + r)) / w)
    if (items.has(id) || r - l > 275 || b - t > 275) throw Error('Ambiguous cutout ' + file + ' ' + id)
    items.set(id, { region, l, r, t, b })
  }
  for (let index = 0; index < 25; index++) {
    if (!items.has(index)) throw Error('Missing cutout ' + file + ' ' + index)
    const { region, l, r, t, b } = items.get(index)
    const width = r - l + 1,
      height = b - t + 1
    const out = Buffer.alloc(width * height * 4)
    for (const p of region) {
      const q = 4 * ((Math.floor(p / w) - t) * width + (p % w) - l)
      data.copy(out, q, p * 4, p * 4 + 3)
      out[q + 3] = Math.min(255, (data[p * 4 + 3] - threshold + 1) * 35)
    }
    const cell = await loadImage(
      await sharp(out, { raw: { width, height, channels: 4 } })
        .png()
        .toBuffer(),
    )
    const s = 181 / Math.max(width, height),
      n = index + offset
    g.drawImage(
      cell,
      (n % 10) * 200 + 100 - (width * s) / 2,
      Math.floor(n / 10) * 200 + 100 - (height * s) / 2,
      width * s,
      height * s,
    )
  }
}
async function main() {
  require('node:fs').mkdirSync('../temp', { recursive: true })
  await sharp('art/title.png')
    .resize(720, 360)
    .png({ palette: true, colours: 256, compressionLevel: 9, dither: 0.18 })
    .toFile(dest + 'title.png')
  const canvas = createCanvas(2000, 1000),
    g = canvas.getContext('2d')
  await cutSheet('art/toys1.png', 234, g, 0)
  await cutSheet('art/toys2.png', 120, g, 25)
  await sharp(canvas.toBuffer('image/png'))
    .png({ palette: true, colours: 256, dither: 0.18, compressionLevel: 9 })
    .toFile(dest + 'toys.png')
  await require('./trace-patterns.cjs')()
  await sharp(dest + 'toys.png')
    .resize(1100)
    .flatten({ background: '#5389cb' })
    .png()
    .toFile('../temp/book.png')
}
main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
