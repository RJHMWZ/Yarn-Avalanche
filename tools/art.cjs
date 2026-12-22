const { createCanvas, loadImage } = require('@napi-rs/canvas'),
  fs = require('fs')
process.chdir(__dirname)
const dir = '../assets/resources/yarn/'
let sheet = createCanvas(1024, 512),
  ctx = sheet.getContext('2d'),
  frames = {},
  X = 2,
  Y = 2,
  H = 0,
  seed = 4567
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
function save(name, c) {
  if (X + c.width >= 1024) {
    X = 2
    Y += H + 4
    H = 0
  }
  if (Y + c.height >= sheet.height) throw Error(name + ' too big')
  frames[name] = [X, Y, c.width, c.height]
  ctx.drawImage(c, X, Y)
  X += c.width + 4
  H = Math.max(H, c.height)
}
function make(w, h, fn) {
  let c = createCanvas(w, h),
    g = c.getContext('2d')
  g.lineJoin = 'round'
  g.lineCap = 'round'
  function gradient(y, h, ...colors) {
    let a = g.createLinearGradient(0, y, 0, y + h)
    colors.forEach((v, i) => a.addColorStop(i / (colors.length - 1), v))
    return a
  }
  function rect(x, y, w, h, r, color, stroke = 0) {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    if (stroke) {
      g.lineWidth = stroke
      g.strokeStyle = color
      g.stroke()
    } else {
      g.fillStyle = color
      g.fill()
    }
  }
  function seam(x, y, w, h, r, col) {
    g.setLineDash([8, 8])
    rect(x, y + 1.5, w, h, r, '#3c1b0a80', 3.6)
    rect(x, y, w, h, r, col, 2.6)
    g.setLineDash([])
  }
  function grain(power) {
    let pixels = g.getImageData(0, 0, w, h),
      d = pixels.data
    for (let i = 0; i < d.length; i += 4) {
      const x = (i / 4) % w,
        y = (i / 4 / w) | 0
      const k =
        (rand() +
          rand() -
          1 +
          0.19 * Math.sin(2 * x + y) +
          0.2 * Math.cos(2 * y - x) +
          0.15 * Math.sin(1.43 * x) * Math.cos(1.53 * y)) *
        power
      for (let j = 0; j < 3; j++) d[i + j] += k
    }
    g.putImageData(pixels, 0, 0)
  }
  fn(g, rect, gradient, seam, grain)
  return c
}
async function run() {
  const img = await loadImage('art/yarn.png')
  await require('./monster.cjs')()
  await require('./yarn-faces.cjs')()
  await require('./face-skins.cjs')()
  save(
    'pause',
    make(90, 93, (g, r, grad, seam, grain) => {
      r(1, 5, 88, 88, 44, '#11424c')
      r(1, 1, 88, 88, 44, grad(0, 90, '#44c7af', '#167f80', '#0c5966'))
      seam(9, 9, 72, 72, 36, '#ffecaa')
      for (const x of [28, 49]) {
        r(x, 28, 13, 39, 7, '#174556')
        r(x, 25, 13, 39, 7, '#fff6de')
      }
      grain(16)
    }),
  )
  for (let i = 0; i < 6; i++) {
    save(
      'b' + i,
      make(112, 112, (g) => g.drawImage(img, 209 * i + 3, 723, 204, 207, 0, 0, 112, 112)),
    )
    save(
      's' + i,
      make(94, 126, (g) => g.drawImage(img, 209 * i + 6, 970, 197, 264, 0, 0, 94, 126)),
    )
  }
  save(
    'shadow',
    make(96, 96, (g, r) => {
      g.shadowBlur = 6
      g.shadowColor = '#371705de'
      r(8, 8, 80, 80, 20, '#35140aab')
    }),
  )
  save(
    'halo',
    make(96, 96, (g) => {
      let a = g.createRadialGradient(48, 48, 0, 48, 48, 48)
      a.addColorStop(0, '#fff')
      a.addColorStop(0.32, '#fff6')
      a.addColorStop(1, '#fff0')
      g.fillStyle = a
      g.fillRect(0, 0, 96, 96)
    }),
  )
  for (let [name, n] of [
    ['star', 5],
    ['shine', 4],
    ['heart', 0],
  ]) {
    save(
      name,
      make(64, 64, (g, r, grad) => {
        g.beginPath()
        if (!n) {
          g.moveTo(32, 60)
          g.bezierCurveTo(-27, 21, 18, -10, 32, 14)
          g.bezierCurveTo(46, -10, 91, 21, 32, 60)
        } else
          for (let j = 0; j < n * 2; j++) {
            let t = (j * Math.PI) / n,
              d = j % 2 ? (n === 5 ? 16 : 6) : 28
            g.lineTo(32 + d * Math.sin(t), 32 - d * Math.cos(t))
          }
        g.closePath()
        g.lineWidth = 5
        g.strokeStyle = n === 5 ? '#ac4d10' : n ? '#fffbe1' : '#bd3455'
        g.stroke()
        g.fillStyle =
          n === 5
            ? grad(0, 62, '#ffffa7', '#ffd23d', '#ff8c16')
            : n
              ? 'white'
              : grad(0, 62, '#ffb3ba', '#ff517a', '#df234b')
        g.fill()
        g.strokeStyle = '#fffb'
        g.lineWidth = 1.5
        g.stroke()
      }),
    )
  }
  save(
    'hand',
    make(84, 98, (g, r) => {
      g.translate(8, 6)
      g.beginPath()
      g.moveTo(16, 46)
      g.lineTo(16, 10)
      g.bezierCurveTo(16, -3, 32, -3, 32, 10)
      g.lineTo(32, 34)
      g.quadraticCurveTo(42, 30, 45, 39)
      g.quadraticCurveTo(54, 35, 57, 45)
      g.quadraticCurveTo(70, 41, 66, 65)
      g.lineTo(59, 84)
      g.lineTo(23, 84)
      g.lineTo(0, 53)
      g.quadraticCurveTo(-2, 39, 16, 53)
      g.closePath()
      g.strokeStyle = '#8b5030'
      g.lineWidth = 7
      g.stroke()
      g.fillStyle = '#fff4df'
      g.fill()
    }),
  )
  for (let i = 0; i < 6; i++) {
    save(
      'ball' + i,
      make(40, 40, (g) => {
        g.beginPath()
        g.arc(20, 20, 19, 0, Math.PI * 2)
        g.clip()
        g.drawImage(img, 209 * i + 30, 1032, 150, 145, 0, 0, 40, 40)
        g.strokeStyle = '#fff7'
        g.lineWidth = 1.5
        g.stroke()
      }),
    )
  }
  save(
    'button',
    make(40, 40, (g, r, grad) => {
      r(0, 0, 40, 40, 20, grad(0, 40, 'white', '#aaa'))
      r(5, 5, 30, 30, 15, '#888', 3)
      for (let i = 0; i < 4; i++) r(13 + 9 * (i % 2), 13 + 9 * (i >> 1), 5, 5, 2.5, '#554237')
    }),
  )
  // Bake repeating thread and wooden spindle details once instead of issuing hundreds of strokes per frame.
  save(
    'axle',
    make(24, 53, (g) => {
      g.fillStyle = '#a55526'
      g.fillRect(0, 0, 24, 53)
      g.fillStyle = '#de8b43'
      g.fillRect(2, 1, 18, 51)
      g.fillStyle = '#ffc475'
      g.fillRect(6, 2, 6, 50)
    }),
  )
  // Stack the thin strips in the space beside the spindle.
  const stripX = X
  let stripY = Y
  function strip(name, width, height, paint) {
    if (stripX + width >= sheet.width || stripY + height > Y + H) throw Error('Strip overflow: ' + name)
    frames[name] = [stripX, stripY, width, height]
    ctx.drawImage(make(width, height, paint), stripX, stripY)
    stripY += height + 4
  }
  strip('stitches', 656, 8, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = '#ffbf37'
      g.fillRect(i * 41 + 6, 1, 24, 6)
      g.fillStyle = '#fff9ab'
      g.fillRect(i * 41 + 6, 2, 24, 4)
    }
  })
  strip('guide', 656, 8, (g) => {
    for (let x = 5; x < 656; x += 16) {
      g.fillStyle = '#79421f'
      g.fillRect(x, 0, 9, 8)
      g.fillStyle = '#fff6aa'
      g.fillRect(x, 2, 9, 4)
    }
  })
  strip('mirror', 656, 10, (g) => {
    g.fillStyle = '#151e5b'
    g.fillRect(1, 1, 654, 8)
    g.fillStyle = '#16cde9'
    g.fillRect(1, 3, 654, 4)
    g.strokeStyle = '#d3ffff'
    g.lineWidth = 3
    for (let x = 10; x < 656; x += 21) {
      g.beginPath()
      g.moveTo(x, 7)
      g.lineTo(x + 10, 3)
      g.stroke()
    }
  })
  strip('cutGuide', 592, 8, (g) => {
    for (let x = 0; x < 592; x += 32) {
      g.fillStyle = '#673327'
      g.fillRect(x, 2, 15, 5)
      g.fillStyle = '#fff2be'
      g.fillRect(x, 2, 15, 3)
    }
  })
  fs.writeFileSync(
    dir + 'sprites.png',
    await require('sharp')(sheet.toBuffer('image/png'))
      .extract({ left: 0, top: 0, width: 1024, height: Y + H + 2 })
      .png({ palette: true, colours: 256, dither: 0.3, compressionLevel: 9 })
      .toBuffer(),
  )
  fs.writeFileSync(
    '../src/ui/Atlas.ts',
    '// Generated by tools/art.cjs\nexport const frames: Record<string, number[]> = {\n' +
      Object.entries(frames)
        .map(([name, rect]) => '  ' + name + ': [' + rect.join(', ') + '],')
        .join('\n') +
      '\n}\n',
  )
  console.log(X, Y, H)
}
run()
