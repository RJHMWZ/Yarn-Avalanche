// Render the same colour and pose across all face sets for side-by-side art review.
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const fs = require('node:fs')
const path = require('node:path')

const skins = [
  ['经典小怪', 'Classic'],
  ['糯米团子', 'Mochi'],
  ['像素街机', 'Arcade'],
  ['纽扣布偶', 'Buttons'],
  ['星光少女', 'Starlit'],
  ['复古默片', 'Retro'],
  ['胡须猫咪', 'Kitty'],
  ['霓虹机甲', 'Neon'],
  ['水墨侠客', 'Ink'],
  ['独眼小魔', 'Cyclops'],
  ['波普贴纸', 'Pop'],
]
async function sheet() {
  const root = path.join(__dirname, '..')
  const [sprites, classic, faces] = await Promise.all(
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
  bg.addColorStop(0, '#45205F')
  bg.addColorStop(0.42, '#2c1949')
  bg.addColorStop(1, '#25153e')
  rect(0, 0, 1116, 1664, 0, bg)
  g.setLineDash([11, 10])
  rect(15, 15, 1086, 1634, 30, '#00000000', '#bb80c5', 2)
  g.setLineDash([])
  g.drawImage(sprites, 630, 132, 64, 64, 48, 49, 55, 55)
  text('毛线棋子表情', 118, 78, 44, '#fff2d7')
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
      id === 0 ? '#643679' : id % 2 ? '#4b2b65' : '#3c245c',
      id === 0 ? '#fdb47f' : '#624279',
      1.6,
    )
    rect(58, y - 25, 54, 50, 15, id ? '#2c1640' : '#ffcf67')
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
    text(en, 135, y + 23, 23, id ? '#d9b6ef' : '#ffdf98', 'left', 'Arial')
    for (let c = 0; c < 6; c++) {
      const x = 354 + c * 119
      const [sx, sy] = src[c]
      g.drawImage(sprites, 430, 132, 96, 96, x - 60, y - 55, 120, 120)
      g.drawImage(sprites, sx, sy, 112, 112, x - 56, y - 56, 112, 112)
      const index = (id - 1) * 36 + c * 6
      if (id) {
        g.imageSmoothingEnabled = id !== 2
        g.drawImage(faces, (index % 24) * 64, Math.floor(index / 24) * 64, 64, 64, x - 49, y - 49, 98, 98)
        g.imageSmoothingEnabled = true
      } else g.drawImage(classic, c * 96, 0, 96, 96, x - 49, y - 49, 98, 98)
    }
  }
  fs.mkdirSync(root + '/release', { recursive: true })
  fs.writeFileSync(root + '/release/Yarn-Avalanche-skins.png', canvas.toBuffer('image/png'))
}
sheet()
