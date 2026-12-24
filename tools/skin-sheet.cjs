// Render all six colours for every full-tile fabric for side-by-side art review.
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const fs = require('node:fs')
const path = require('node:path')

const skins = [
  ['经典针织', 'Classic'],
  ['斜绕毛线', 'Wrap'],
  ['篮编', 'Basket'],
  ['麻花辫', 'Cable'],
  ['横罗纹', 'Ribbed'],
  ['菱格绗缝', 'Quilt'],
  ['长绒', 'Fleece'],
  ['贝壳针', 'Shell'],
  ['缝边牛仔', 'Denim'],
  ['人字纹', 'Zigzag'],
  ['灯芯绒', 'Velvet'],
]
async function sheet() {
  const root = path.join(__dirname, '..')
  const [sprites, first, second] = await Promise.all(
    ['sprites', 'impFaces', 'faceSkins'].map((name) =>
      loadImage(root + '/assets/resources/yarn/' + name + '.png'),
    ),
  )
  const canvas = createCanvas(1116, 1664),
    g = canvas.getContext('2d')
  const rect = (x, y, w, h, r, color, stroke, thickness = 1) => {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.fillStyle = color
    g.fill()
    if (stroke) {
      g.lineWidth = thickness
      g.strokeStyle = stroke
      g.stroke()
    }
  }
  function text(s, x, y, size, color, align = 'left', family = 'Microsoft YaHei') {
    g.font = 'bold ' + size + 'px "' + family + '"'
    g.textAlign = align
    g.textBaseline = 'middle'
    g.fillStyle = color
    g.fillText(s, x, y)
  }
  const bg = g.createLinearGradient(0, 0, 0, 1664)
  bg.addColorStop(0, '#4aacf6')
  bg.addColorStop(0.42, '#257fd1')
  bg.addColorStop(1, '#17488c')
  rect(0, 0, 1116, 1664, 0, bg)
  g.setLineDash([11, 10])
  rect(15, 15, 1086, 1634, 30, '#00000000', '#ffe9aa', 2)
  g.setLineDash([])
  g.drawImage(sprites, 630, 132, 64, 64, 48, 49, 55, 55)
  text('毛线方块材质', 118, 78, 44, '#fff2d7')
  text('YARN AVALANCHE', 1064, 77, 25, '#ffd889', 'right', 'Arial')
  const src = [
    [96, 2],
    [310, 2],
    [524, 2],
    [738, 2],
    [2, 132],
    [216, 132],
  ]
  for (const [id, [cn, en]] of skins.entries()) {
    const y = 201 + id * 135 + (id ? 13 : 0)
    rect(
      38,
      y - 63,
      1040,
      126,
      23,
      id === 0 ? '#1b5496' : id % 2 ? '#356bba' : '#255aa8',
      id === 0 ? '#fdb47f' : '#73bff6',
      1.6,
    )
    rect(58, y - 25, 54, 50, 15, id ? '#194783' : '#ffcf67')
    text(
      id ? String(id).padStart(2, '0') : '原',
      85,
      y + 1,
      id ? 26 : 23,
      id ? '#ffe6a8' : '#6e3c28',
      'center',
      id ? 'Arial' : 'Microsoft YaHei',
    )
    text(cn, 134, y - 16, 32, '#fff8eb')
    text(en, 135, y + 23, 23, id ? '#bee6ff' : '#ffdf98', 'left', 'Arial')
    for (let c = 0; c < 6; c++) {
      const x = 354 + c * 119
      const [sx, sy] = src[c]
      g.drawImage(sprites, 430, 132, 96, 96, x - 60, y - 55, 120, 120)
      if (id === 0) g.drawImage(sprites, sx, sy, 112, 112, x - 56, y - 56, 112, 112)
      else {
        const index = ((id - 1) % 5) * 6 + c
        g.drawImage(
          id <= 5 ? first : second,
          (index % 8) * 100 + 2,
          Math.floor(index / 8) * 100 + 2,
          96,
          96,
          x - 56,
          y - 56,
          112,
          112,
        )
      }
    }
  }
  fs.mkdirSync(root + '/release', { recursive: true })
  fs.writeFileSync(root + '/release/Yarn-Avalanche-skins.png', canvas.toBuffer('image/png'))
}
sheet()
