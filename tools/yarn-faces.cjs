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
    // Each colour keeps its own silhouette, even when the eyes look sideways.
    if (cry) {
      oval(0, 22, 16, 18, ink)
      oval(1, 32, 10, 5, '#ff7381')
      path('M-8 9 H7 L4 14 H-5Z', ivory)
    } else if (id === 0 && !joy) {
      path('M-26 14 Q-3 21 24 11 Q23 35 -1 35 Q-20 34 -26 14Z', ink)
      path('M-19 19 Q-1 23 18 17 Q13 32 -2 31 Q-16 30 -19 19Z', ivory)
      path('M-9 21 L-8 26 M5 25 L5 31', ink, 2.5)
    } else if (id === 3 && !joy) {
      path('M-18 19 Q-6 24 16 18', ink, 6)
      path('M4 21 Q1 39 10 36 Q16 34 11 20 Z', '#65fff3')
    } else {
      path('M-26 10 Q-2 17 26 8 Q21 35 2 35 Q-18 35 -26 10Z', ink)
      path('M-11 28 Q0 18 13 25 Q3 38 -11 28Z', '#ff6a86')
      if (id === 5) path('M-11 16 H-1 V27 H-10 Z M2 16 L12 15 L11 26 H2Z', ivory)
      else path('M-19 15 L-8 16 L-13 23Z M11 15 L20 13 L16 21Z', ivory)
      if (id === 2 || joy) {
        path('M-4 23 Q15 19 20 26 Q34 43 16 43 Q6 42 -4 23Z', '#ff5187')
        path('M9 25 L16 33', '#a3154a', 3)
      }
    }
    for (const s of mono ? [0] : [-1, 1]) {
      const r = mono ? 28 : s === (id % 2 ? 1 : -1) ? 23 : 17
      g.save()
      g.translate(s * 19, mono ? -12 : -10 + s * 3)
      if (closed || joy) {
        path('M-12 1 Q0 -15 12 1', ink, 7)
        path('M-11 -2 Q0 -16 11 -2', ivory, 2)
      } else {
        oval(0, 2, r + 2, r + 2, 'rgba(93,30,35,0.55)')
        oval(0, 0, r, r, ivory, 4)
        const x = look - s * 4,
          y = cry ? -3 : id === 2 ? s * 6 : 0
        if (id === 1 && !cry) {
          g.translate(look * 0.6, 0)
          g.scale(r / 20, r / 20)
          path('M-15 3 C-18 -17 13 -20 14 -2 C16 16 -10 17 -9 2 Q-8 -7 1 -5 Q7 -3 2 2', ink, 4.5)
        } else {
          const p = cry ? 4.5 : r * (id === 2 ? 0.38 : 0.56)
          oval(x, y, p, p + 1, ink)
          oval(x - p * 0.34, y - p * 0.44, p * 0.34, p * 0.34, 'white')
          if (!cry) oval(x + p * 0.42, y + p * 0.38, 1.8, 1.8, '#ffce85')
          if (id === 0 && !cry) path('M' + -s * 13 + ' -5 l' + s * 25 + ' -16', ink, 7)
          if (id === 3 && !cry) {
            path('M-18 -5 Q0 -27 18 -5Z', ink)
            path('M-18 -4 H18', ink, 5)
          }
          if (id === 5 && !cry) path('M-6 -17 L-10 -23 M1 -18 L1 -25', ink, 3)
        }
      }
      g.restore()
    }
    g.restore()
  }
async function build() {
  await require('sharp')(canvas.toBuffer('image/png'))
    .png({ palette: true, colours: 256, dither: 0.15, compressionLevel: 9 })
    .toFile(require('path').join(__dirname, '../assets/resources/yarn/impFaces.png'))
}
module.exports = build
if (require.main === module) build()
