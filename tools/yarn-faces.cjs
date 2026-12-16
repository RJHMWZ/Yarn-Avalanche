// Small transparent expression frames, drawn once offline for the 2D batcher.
const { createCanvas } = require('@napi-rs/canvas')
const canvas = createCanvas(6 * 96, 6 * 96),
  g = canvas.getContext('2d')
const ink = '#311932',
  ivory = '#fff9e5'
function oval(x, y, w, h, color, edge = 0) {
  g.beginPath()
  g.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  g.fillStyle = color
  g.fill()
  if (edge) {
    g.lineWidth = edge
    g.strokeStyle = ink
    g.stroke()
  }
}
function path(d, color, stroke = 0) {
  const p = new (require('@napi-rs/canvas').Path2D)(d)
  if (stroke) {
    g.strokeStyle = color
    g.lineWidth = stroke
    g.stroke(p)
  } else {
    g.fillStyle = color
    g.fill(p)
  }
}
for (let id = 0; id < 6; id++)
  for (let state = 0; state < 6; state++) {
    g.save()
    g.translate(id * 96 + 48, state * 96 + 48)
    g.lineCap = g.lineJoin = 'round'
    const cry = state === 4,
      joy = state === 5,
      closed = state === 3
    const mono = id === 4
    const look = state === 1 ? -5 : state === 2 ? 5 : 0
    g.rotate(0.06 * (id % 2 ? 1 : -1))
    for (const s of [-1, 1]) oval(30 * s, 10, 7, 4, 'rgba(255,119,147,0.94)')
    if (cry) {
      oval(0, 20, 12, 15, ink)
      oval(1, 28, 7, 4, '#ff7381')
    } else if (id === 3 && !joy) {
      path('M-16 16 Q-3 27 12 13', ink, 5)
      path('M0 19 L8 17 L6 25Z', ivory)
    } else {
      path('M-19 10 Q-2 14 19 9 Q18 32 2 32 Q-15 32 -19 10Z', ink)
      path('M-9 26 Q0 16 12 25 Q3 35 -9 26Z', '#ff6a86')
      path('M-13 13 L-4 14 L-8 22Z', ivory)
      if (id % 2) path('M5 14 L14 12 L11 21Z', ivory)
      if (id === 2 || joy) {
        oval(4, 29, 8, 8, '#fc6387')
        path('M4 26 L5 31', '#b42c66', 2)
      }
    }
    for (const s of mono ? [0] : [-1, 1]) {
      const r = mono ? 24 : s === (id % 2 ? 1 : -1) ? 19 : 15
      g.save()
      g.translate(s * 17, mono ? -11 : -10 + s * 2)
      if (closed || joy) {
        path('M-12 1 Q0 -15 12 1', ink, 7)
        path('M-11 -2 Q0 -16 11 -2', ivory, 2)
      } else {
        oval(0, 2, r + 2, r + 2, 'rgba(93,30,35,0.55)')
        oval(0, 0, r, r, ivory, 4)
        const x = look - s * 2,
          y = cry ? -3 : 0
        const p = cry ? 5 : r * 0.61
        oval(x, y, p, p + 1, ink)
        oval(x - p * 0.34, y - p * 0.44, p * 0.34, p * 0.34, 'white')
        if (!cry) oval(x + p * 0.42, y + p * 0.38, 1.8, 1.8, '#ffce85')
        if (id === 0 && !cry) path('M' + -s * 5 + ' -12 l' + s * 16 + ' -9', ink, 5)
        if (id === 5 && !cry) path('M-6 -17 L-10 -23 M1 -18 L1 -25', ink, 3)
      }
      g.restore()
    }
    g.restore()
  }
require('fs').writeFileSync(
  require('path').join(__dirname, '../assets/resources/yarn/impFaces.png'),
  canvas.toBuffer('image/png'),
)
