// Full-surface yarn materials. Preserve the original file names for existing Laya imports.
// Each sheet has 5 fabrics x 6 colours and two shared effects in the last cells.
const sharp = require('sharp')
const path = require('node:path')
const dir = path.join(__dirname, '../assets/resources/yarn/')
const cells = [0, 1, 3, 4, 5, 7, 8, 9, 10, 11]
const size = 96
const raw = { width: size, height: size, channels: 4 }
const clamp = (x) => Math.min(1, Math.max(0, x))
// Yarn tones sampled from the classic blocks, from deep crevices to soft glints.
const ramps = [
  '7f0713 b10e17 d91c25 f03437 ff6561 ffa79a',
  'ae4706 da7b02 f19e03 ffbd0e ffe349 fffbb3',
  '08672c 1c933a 3cb44d 62d16b 99ef98 d8ffd1',
  '113a85 0863b7 1688dc 32a3f0 6bccff cdfdff',
  '4d1b77 742f9c 924abc ae68e2 d79bff f6d4ff',
  '99300d c8400e e85913 ff802a ffac55 ffe5a3',
].map((r) => r.split(' ').map((hex) => Buffer.from(hex, 'hex')))
const light = (d, i) => Math.round(0.28 * d[i] + 0.56 * d[i + 1] + 0.16 * d[i + 2])

// Cut away the transparent margins independently of each swatch's yarn pile.
async function swatch(sheet, n) {
  const edge = 362
  const input = sheet
    .clone()
    .extract({ left: (n % 4) * edge, top: Math.floor(n / 4) * edge, width: edge, height: edge })
  const rgba = await input.raw().toBuffer()
  let minX = edge,
    minY = edge,
    maxX = 0,
    maxY = 0
  for (let y = 0; y < edge; y++)
    for (let x = 0; x < edge; x++) {
      const i = (y * edge + x) * 4
      rgba[i + 3] = Math.round(255 * clamp((rgba[i + 3] - 55) / 165))
      if (rgba[i + 3] > 175) {
        minX = Math.min(minX, x)
        minY = Math.min(minY, y)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, y)
      }
    }
  if (maxX - minX < 300 || maxY - minY < 300 || minX < 2 || minY < 2 || maxX >= edge - 2 || maxY >= edge - 2)
    throw Error('Check fabric cell ' + n)
  const d = await sharp(rgba, { raw: { width: edge, height: edge, channels: 4 } })
    .extract({ left: minX - 1, top: minY - 1, width: maxX - minX + 3, height: maxY - minY + 3 })
    .resize(94, 94, { fit: 'fill' })
    .extend({ top: 1, bottom: 1, left: 1, right: 1, background: '#00000000' })
    .raw()
    .toBuffer()
  // Normalise brightness across the ten weaves so changing fabric does not change colour identity.
  const histogram = new Uint32Array(256)
  let count = 0
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3] > 190) {
      histogram[light(d, i)]++
      count++
    }
  if (count < 7800) throw Error('Sparse fabric cell ' + n)
  const levels = new Float32Array(256)
  let sum = 0
  for (let i = 0; i < 256; i++) {
    const rank = (sum + histogram[i] / 2) / count
    sum += histogram[i]
    levels[i] = clamp(0.64 * rank + 0.36 * clamp((i - 36) / 196))
  }
  return ramps.map((colors) => {
    const tile = Buffer.from(d)
    for (let i = 0; i < d.length; i += 4) {
      const t = levels[light(d, i)]
      const u = t < 0.08 ? t / 0.08 : t < 0.92 ? 1 + ((t - 0.08) * 3) / 0.84 : 4 + (t - 0.92) / 0.08
      const j = Math.min(4, Math.floor(u))
      for (let k = 0; k < 3; k++)
        tile[i + k] = Math.round(colors[j][k] + (colors[j + 1][k] - colors[j][k]) * (u - j))
    }
    return tile
  })
}
async function build() {
  const sheet = sharp(path.join(__dirname, 'art/fabrics.png')).ensureAlpha()
  const sprites = sharp(dir + 'sprites.png').ensureAlpha()
  const fx = await Promise.all(
    [430, 530].map((left) =>
      sprites.clone().extract({ left, top: 132, width: 96, height: 96 }).raw().toBuffer(),
    ),
  )
  for (const [page, name] of ['impFaces', 'faceSkins'].entries()) {
    const tiles = []
    for (const index of cells.slice(page * 5, page * 5 + 5)) tiles.push(...(await swatch(sheet, index)))
    tiles.push(...fx)
    await sharp({ create: { width: 800, height: 400, channels: 4, background: '#00000000' } })
      .composite(
        tiles.map((input, i) => ({ input, raw, left: (i % 8) * 100 + 2, top: Math.floor(i / 8) * 100 + 2 })),
      )
      .png({ palette: true, colours: 256, dither: 0.12, compressionLevel: 9 })
      .toFile(dir + name + '.png')
  }
}
module.exports = build
if (require.main === module) build()
