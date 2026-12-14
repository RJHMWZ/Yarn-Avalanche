const { createCanvas, loadImage } = require('@napi-rs/canvas'),
  fs = require('fs')
process.chdir(__dirname)
const dir = '../assets/resources/yarn/'
let sheet = createCanvas(1024, 1024),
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
  if (Y + c.height >= 1024) throw Error(name + ' too big')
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
  let img = await loadImage('art/yarn.png'),
    cloth = await loadImage('art/cloth.png')
  const bg = make(750, 1334, (g) => g.drawImage(cloth, 0, 0, 750, 1334))
  fs.writeFileSync(dir + 'cloth.jpg', bg.toBuffer('image/jpeg', 86))
  const board = make(736, 736, (g, r, grad, seam, grain) => {
    g.shadowBlur = 12
    g.shadowColor = '#70340cb0'
    g.shadowOffsetY = 8
    r(18, 18, 700, 700, 46, '#174455')
    g.shadowColor = 'transparent'
    r(18, 16, 700, 698, 46, grad(16, 697, '#5cbbb3', '#298c91', '#116673'))
    r(23, 21, 690, 688, 42, '#134756', 3)
    seam(29, 28, 678, 678, 37, '#ffe19a')
    r(36, 36, 664, 664, 28, '#092939')
    r(38, 38, 660, 660, 26, '#38677e')
    for (let y = 40; y < 696; y += 82)
      for (let x = 40; x < 696; x += 82) {
        r(x + 1, y + 2, 80, 80, 15, '#538196')
        r(x + 1, y, 80, 80, 15, grad(y, 80, '#091f33', '#143c54', '#17455d'))
        r(x + 3, y + 4, 76, 75, 14, grad(y, 80, '#13344b', '#234866', '#244962'))
      }
    grain(16)
  })
  fs.writeFileSync(
    dir + 'board.png',
    await require('sharp')(board.toBuffer('image/png')).png({ palette: true, colours: 144 }).toBuffer(),
  )
  const panel = make(624, 794, (g, r, grad, seam, grain) => {
    r(2, 8, 620, 782, 51, '#af7141')
    r(2, 2, 620, 780, 51, grad(0, 776, '#fffdea', '#f2cc93', '#efbd80'))
    r(9, 10, 606, 762, 43, '#ffebc9')
    g.save()
    g.clip()
    g.drawImage(cloth, 196, 556, 566, 1030, 0, 0, 624, 794)
    g.restore()
    seam(20, 21, 584, 739, 35, '#fffbe3')
    r(30, 32, 564, 715, 29, '#ffefcc78')
  })
  fs.writeFileSync(
    dir + 'panel.png',
    await require('sharp')(panel.toBuffer('image/png'))
      .png({ palette: true, colours: 24, dither: 0 })
      .toBuffer(),
  )
  save(
    'tray',
    make(740, 222, (g, r, grad, seam, grain) => {
      r(3, 6, 734, 215, 39, '#b67c48')
      r(3, 1, 734, 214, 39, grad(0, 214, '#fffcdf', '#ffeac3', '#e9b77d'))
      r(9, 8, 722, 201, 33, '#fce5be')
      g.save()
      g.clip()
      g.drawImage(cloth, 184, 920, 585, 290, 0, 0, 740, 222)
      g.restore()
      seam(16, 15, 708, 188, 27, '#fffcdf')
      grain(5)
    }),
  )
  save(
    'score',
    make(207, 89, (g, r, grad, seam, grain) => {
      r(1, 5, 205, 84, 32, '#703419')
      r(1, 1, 205, 82, 32, grad(0, 80, '#df934a', '#a85325', '#93451e'))
      seam(10, 10, 187, 64, 23, '#ffdc80')
      grain(23)
    }),
  )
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
  const cat = make(330, 350, (g) => g.drawImage(img, 307, 0, 660, 700, 0, 0, 330, 350))
  // Separate knitting regions and movable eyes in the same local coordinate system.
  const parts = [
    ['left', [0, 0, 114, 0, 114, 39, 65, 75, 31, 122, 0, 116]],
    ['right', [330, 0, 202, 0, 202, 39, 254, 75, 288, 122, 330, 116]],
    ['tail', [257, 212, 330, 208, 330, 350, 263, 350, 271, 303, 249, 274, 241, 245]],
    ['body', [0, 220, 68, 229, 115, 236, 213, 236, 248, 223, 330, 225, 330, 350, 0, 350]],
    ['eyeL', [63, 103, 128, 103, 128, 168, 63, 168]],
    ['eyeR', [190, 103, 254, 103, 254, 168, 190, 168]],
    ['face', [0, 0, 330, 0, 330, 350, 0, 350]],
  ]
  let remain = cat.getContext('2d')
  for (let [key, pts] of parts) {
    let xx = pts.filter((_, i) => i % 2 === 0),
      yy = pts.filter((_, i) => i % 2),
      x = Math.min(...xx),
      y = Math.min(...yy),
      w = Math.max(...xx) - x,
      h = Math.max(...yy) - y
    if (key === 'face') h = 238
    function path(g) {
      g.beginPath()
      if (key.startsWith('eye')) g.ellipse(x + w / 2, y + h / 2 + 1, w / 2, h / 2, 0, 0, Math.PI * 2)
      else for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
      g.closePath()
    }
    const part = make(w, h, (g) => {
      g.translate(-x, -y)
      path(g)
      g.clip()
      g.drawImage(cat, 0, 0)
    })
    save(key, part)
    frames[key].push(x, y)
    if (['left', 'right', 'tail', 'body'].includes(key)) {
      const blank = make(w, h, (g) => {
        const data = part.getContext('2d').getImageData(0, 0, w, h),
          d = data.data
        for (let i = 0; i < d.length; i += 4) {
          const v = 0.32 * d[i] + 0.52 * d[i + 1] + 0.16 * d[i + 2]
          d[i] = 142 + v * 0.51
          d[i + 1] = 102 + v * 0.58
          d[i + 2] = 69 + v * 0.6
        }
        g.putImageData(data, 0, 0)
      })
      save('base' + key, blank)
    }
    remain.save()
    path(remain)
    remain.globalCompositeOperation = 'destination-out'
    remain.fill()
    remain.restore()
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
    'rope',
    make(128, 16, (g, r, grad) => {
      r(0, 0, 128, 16, 0, grad(0, 16, '#888', '#fff', '#eee', '#999', '#555'))
      for (let i = -8; i <= 130; i += 8) {
        g.strokeStyle = '#401c203d'
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(i, 16)
        g.lineTo(i + 8, 0)
        g.stroke()
      }
    }),
  )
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
  fs.writeFileSync(
    dir + 'sprites.png',
    await require('sharp')(sheet.toBuffer('image/png'))
      .png({ palette: true, colours: 256, dither: 0.65 })
      .toBuffer(),
  )
  fs.writeFileSync(
    '../src/ui/Atlas.ts',
    '// Generated by tools/art.cjs\nexport const frames:Record<string,number[]>=' + JSON.stringify(frames),
  )
  console.log(X, Y, H)
}
run()
