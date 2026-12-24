// Split the original 4 x 3 illustration once during the offline art build.
const { loadImage, createCanvas } = require('@napi-rs/canvas')
const sharp = require('sharp')
const path = require('node:path')
async function props() {
  const edge = 362
  const sheet = sharp(path.join(__dirname, 'art/garden-fx.png')).ensureAlpha()
  const images = []
  for (let n = 0; n < 12; n++) {
    const { data } = await sheet
      .clone()
      .extract({ left: (n % 4) * edge, top: Math.floor(n / 4) * edge, width: edge, height: edge })
      .raw()
      .toBuffer({ resolveWithObject: true })
    // Remove stray matte pixels, keeping the translucent wool edges.
    for (let j = 3; j < data.length; j += 4)
      data[j] = Math.round(255 * Math.min(1, Math.max(0, (data[j] - 40) / 203)))
    const image = await loadImage(
      await sharp(data, { raw: { width: edge, height: edge, channels: 4 } })
        .png()
        .toBuffer(),
    )
    images.push(image)
  }
  // One blade and the opposing handle rotate about the same rivet in the cut animation.
  const arm = createCanvas(edge, edge),
    g = arm.getContext('2d')
  g.translate(181, 181)
  g.beginPath()
  g.moveTo(-181, -181)
  g.lineTo(0, -181)
  g.lineTo(0, -24)
  g.lineTo(18, 0)
  g.lineTo(181, 0)
  g.lineTo(181, 180)
  g.lineTo(0, 180)
  g.lineTo(0, 25)
  g.lineTo(-16, 0)
  g.lineTo(-181, 0)
  g.closePath()
  g.clip()
  g.rotate(Math.PI / 2)
  g.drawImage(images[5], -181, -171)
  images.push(arm)
  return images
}
module.exports = props
