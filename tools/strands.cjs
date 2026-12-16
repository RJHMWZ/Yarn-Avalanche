// Bake the spiral grooves, loose fibres and contact shadows once, off the game thread.
const { createCanvas } = require('@napi-rs/canvas')
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
const palette = [
  ['#77162c', '#ed3449', '#ffb5a0'],
  ['#9b450c', '#ffb51f', '#fff5aa'],
  ['#095533', '#2cc471', '#c2ffac'],
  ['#0a437f', '#299feb', '#b6f7ff'],
  ['#54247a', '#a358dd', '#ffcffd'],
  ['#9a2d12', '#ff7520', '#ffde8a'],
]
const scale = 4,
  period = 192,
  height = 24
const width = period * scale,
  h = height * scale
const sheet = createCanvas(width, h * palette.length)
const g = sheet.getContext('2d')
const tau = 2 * Math.PI
const clamp = (x) => Math.min(1, Math.max(0, x))
let seed = 742
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16))
for (const [row, colors] of palette.entries()) {
  const [dark, mid, light] = colors.map(rgb)
  const strip = g.createImageData(width, h)
  for (let x = 0; x < width; x++) {
    const a = (tau * x) / width
    const drift = 0.23 * Math.sin(5 * a + row) + 0.15 * Math.sin(13 * a) + 0.11 * Math.cos(27 * a)
    const radius = 6.35 + 0.21 * Math.sin(7 * a) + 0.13 * Math.cos(23 * a)
    for (let y = 0; y < h; y++) {
      const v = ((y + 0.5) / scale - 12 - drift) / radius
      const angle = Math.asin(Math.max(-1, Math.min(1, v)))
      const twist = a * 16 + angle * 2.21 + 0.31 * Math.sin(9 * a + row) + 0.2 * Math.cos(21 * a)
      const ridge = 0.5 + 0.5 * Math.cos(twist)
      const edge = 0.81 + 0.19 * ridge ** 0.55 + 0.04 * (rand() - 0.5)
      const d = edge - Math.abs(v)
      const k = (y * width + x) * 4
      if (d < -0.36) continue
      const fibres = 0.042 * Math.sin(9 * twist - 12 * angle) + 0.05 * Math.cos(15 * twist - 14 * angle)
      const groove = (1 - ridge) ** 3
      const sheen = 0.33 * Math.cos(twist + 0.88) + 0.24 * Math.cos(angle + 0.53)
      const tone = clamp(
        0.42 +
          sheen * 0.66 -
          0.29 * groove -
          0.38 * Math.abs(v) ** 3 -
          0.12 * v +
          fibres +
          (rand() - 0.5) * 0.29,
      )
      for (let j = 0; j < 3; j++)
        strip.data[k + j] =
          tone < 0.5 ? dark[j] + (mid[j] - dark[j]) * 2 * tone : mid[j] + (light[j] - mid[j]) * (tone * 2 - 1)
      strip.data[k + 3] = 255 * (d > 0 ? 1 : 0.42 * Math.exp(d * 8))
    }
  }
  g.putImageData(strip, 0, row * h)
  g.save()
  g.scale(scale, scale)
  g.translate(0, row * height + 12)
  g.lineCap = 'round'
  // Repeat the paths at the tile boundary so the passing yarn has no visible seam.
  for (let i = 0; i < 1250; i++) {
    const loose = i < 480
    const sign = rand() < 0.5 ? -1 : 1
    const x = rand() * period,
      y = sign * (loose ? 4.5 + rand() * 1.9 : rand() * 5.8)
    const rise = sign * (loose ? 1.1 + rand() * 4.25 : rand() * 1.3)
    const dx = (rand() < 0.5 ? -1 : 1) * (1 + rand() * (loose ? 6 : 3))
    g.lineWidth = 0.17 + rand() * 0.38
    g.globalAlpha = 0.19 + rand() * 0.54
    g.strokeStyle = colors[rand() < 0.28 ? 0 : 2]
    for (const offset of [-period, 0, period]) {
      const u = x + offset
      g.beginPath()
      g.moveTo(u, y)
      g.bezierCurveTo(u + dx * 0.4, y + rise * 0.1, u + dx * 0.68, y + rise * 1.25, u + dx, y + rise * 0.76)
      g.stroke()
    }
  }
  g.restore()
}
async function bake() {
  const tile = await sharp(sheet.toBuffer('image/png'))
    .resize(period, height * palette.length)
    .png()
    .toBuffer()
  const file = path.join(__dirname, '../assets/resources/yarn/strands.png')
  await sharp({
    create: { width: period * 8, height: height * palette.length, channels: 4, background: '#00000000' },
  })
    .composite([{ input: tile, tile: true }])
    .png({ palette: true, colours: 256, dither: 0.2 })
    .toFile(file)
}
bake()
