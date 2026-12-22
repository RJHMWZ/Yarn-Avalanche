// Original expressions for Yarn Avalanche. Draw in the same 96-unit space as yarn-faces.cjs.
// The six frames of each colour sit together. Four colour strips fit across the atlas.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const sharp = require('sharp')
const path = require('node:path')
const size = 64,
  perRow = 4
const ink = '#271329',
  cream = '#fff8e4',
  white = '#ffffff',
  tongue = '#ff5779'
const both = [-1, 1]
let g

function shape(p, fill, edge, width) {
  if (fill) {
    g.fillStyle = fill
    g.fill(p)
  }
  if (edge) {
    g.strokeStyle = edge
    g.lineWidth = width
    g.stroke(p)
  }
}
const paint = (d, fill, edge, width = 3) => shape(new Path2D(d), fill, edge, width)
const line = (d, width = 5, color = ink) => paint(d, null, color, width)
function oval(x, y, w, h, fill, edge, width = 3) {
  const p = new Path2D()
  p.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  shape(p, fill, edge, width)
}
const dot = (x, y, r, color) => oval(x, y, r, r, color)
function at(x, y, draw, flip = 1, angle = 0) {
  g.save()
  g.translate(x, y)
  g.scale(flip, 1)
  g.rotate(angle)
  draw()
  g.restore()
}
function fade(y1, y2, ...colors) {
  const grad = g.createLinearGradient(0, y1, 0, y2)
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
  return grad
}
function star(x, y, outer, inner, count = 4) {
  const p = new Path2D()
  for (let i = 0; i < 2 * count; i++) {
    const r = i % 2 ? inner : outer,
      a = (Math.PI * i) / count
    p[i ? 'lineTo' : 'moveTo'](x + r * Math.sin(a), y - r * Math.cos(a))
  }
  p.closePath()
  return p
}
function gasp(x = 0, y = 21, r = 11) {
  oval(x, y, r, r + 3, ink, cream, 2.5)
  oval(x, y + r / 2, r * 0.61, r * 0.4, tongue)
}
function laugh(y = 18, scale = 1, fangs = false) {
  at(0, y, () => {
    g.scale(scale, scale)
    paint('M-22 -5 Q0 0 22 -5 Q19 20 0 20 Q-18 20 -22 -5Z', ink, ink, 4)
    paint('M-13 12 Q-3 3 12 10 Q3 23 -13 12', tongue)
    if (fangs) paint('M-17 -3 L-8 -2 L-12 6Z M8 -2 L17 -3 L12 6Z', white)
  })
}
function blush(x, y, r, color = '#ff819b') {
  for (const s of both) {
    oval(s * x, y, r, r * 0.59, color)
    at(s * x, y, () => line('M-4 2 L-1 -2 M2 2 L5 -2', 2, '#ffddca'))
  }
}

// 01. Toy-like bean eyes and short rounded strokes, lots of negative space.
function mochi({ c, look, blink, fall, happy }) {
  const cocoa = '#351320'
  blush(29, 9, 12)
  for (const s of both)
    at(s * 21, -7, () => {
      if (fall) {
        oval(0, 0, 11, 13, white, cocoa, 4)
        dot(s, -1, 5, cocoa)
        oval(0, 17, 4, 8, '#76f6ff', white, 2)
      } else if (blink || (c === 2 && s === 1 && !happy)) line('M-8 1 Q0 6 8 1', 5.5, cocoa)
      else if (happy || (c === 1 && !look)) line('M-9 2 Q0 -12 9 2', 6, cocoa)
      else if (c === 3 && !look) line('M-8 0 H8', 6, cocoa)
      else {
        oval(look, 0, 8, 12, cocoa, '#ffedd3', 1.6)
        dot(look - 2, -4, 3, white)
      }
    })
  if (fall) gasp(0, 17, 9)
  else if (happy || c === 1) laugh(16, 0.68)
  else if (c === 2) {
    oval(5, 20, 7, 9, tongue, cocoa, 3)
    line('M-11 12 Q-6 18 0 12 Q6 18 11 12', 4, cocoa)
  } else if (c === 3) line('M-8 14 H8', 5, cocoa)
  else if (c === 5) line('M-10 11 Q0 24 10 11', 5, cocoa)
  else line('M-12 11 Q-7 21 0 12 Q7 21 12 11', 4.8, cocoa)
}

// 02. A true 16 x 16 sprite. Integer rectangles keep the stepped outlines intact.
function arcade({ c, look, blink, fall, happy }) {
  const black = '#18112f'
  const rect = (x, y, w, h, color = black) => {
    g.fillStyle = color
    g.fillRect((x - 8) * 6, (y - 8) * 6, w * 6, h * 6)
  }
  for (let i = 0; i < 2; i++) {
    const x = i * 7 + 2
    if (blink) rect(x, 6, 5, 1)
    else if (happy || (c === 1 && !look && !fall)) {
      rect(x + 1, 4, 3, 2)
      rect(x, 5, 1, 3)
      rect(x + 4, 5, 1, 3)
      rect(x + 1, 4, 3, 1, cream)
    } else {
      rect(x + 1, 2, 3, 7)
      rect(x, 3, 5, 5)
      rect(x + 1, 3, 3, 5, white)
      rect(x + 1 + (look < 0 ? 0 : look > 0 ? 2 : 1), fall ? 4 : 5, 1, fall ? 2 : 3)
      if (c === 0 && !fall) {
        rect(x, i ? 4 : 2, 3, 2)
        rect(x + 2, i ? 2 : 4, 3, 2)
      }
      if (c === 3 && !fall) rect(x, 3, 5, 3)
    }
    rect(x, 9, 3, 1, fall ? '#56fcff' : '#fe447f')
    if (fall) rect(x + 1, 10, 1, 3, '#56fcff')
  }
  if (fall) {
    rect(6, 10, 4, 4)
    rect(7, 12, 2, 1, tongue)
  } else if (happy || c === 0 || c === 2 || c === 5) {
    rect(4, 10, 8, 2)
    rect(5, 12, 6, 2)
    if (c === 0) rect(5, 10, 6, 2, white)
    else {
      rect(6, 12, 4, 2, '#ff5594')
      rect(7, 12, 2, 1, '#ffbbda')
    }
  } else {
    rect(4, 10, 2, 2)
    rect(10, 10, 2, 2)
    rect(6, 12, 4, 1)
    rect(6, 13, 4, 1, white)
  }
}

// 03. Moulded buttons, bevels, crossing yarn and a whipstitched mouth.
function buttons({ c, look, blink, fall, happy }) {
  const threads = ['#ffd975', '#ff91ca', '#b4fcdf', '#80f5ff', '#ffe6a2', '#ffada1']
  for (const s of both)
    at(21 * s, -9 + (c % 2 ? s : -s) * 3, () => {
      const r = 17 + ((c % 3) - 1) * s * 2
      if (blink || happy) {
        const d = happy ? 'M-13 0 Q0 -16 13 0' : 'M-13 0 Q0 10 13 0'
        line(d, 9)
        line(d, 3, cream)
        return
      }
      const light = c === 5 || (s > 0 && (c === 1 || c === 3))
      const thread = light ? '#743862' : threads[c]
      dot(1, 3, r + 2, '#5f2936')
      oval(0, 0, r, r, fade(-r, r, light ? '#fffee0' : '#865278', light ? '#fbb357' : '#221931'), ink, 3.5)
      oval(0, 0, r - 4, r - 4, light ? '#ffdf98' : '#281d39', light ? '#ba6849' : '#ae89a5', 1.8)
      at(
        look * 0.5,
        fall ? -2 : 0,
        () => {
          for (const x of both) for (const y of both) dot(x * 6, y * 6, 3.8, '#130e24')
          const d = c === 2 ? 'M-6 -6 V6 M6 6 V-6' : 'M-6 -6 L6 6 M-6 6 L6 -6'
          line(d, 4.8, thread)
        },
        1,
        0.12 * s + c * 0.08,
      )
      line('M-12 -9 Q-8 -15 0 -15', 2.6, '#fff9eb')
    })
  if (fall) gasp(0, 23, 11)
  else {
    const m = happy || c === 2 ? 17 : c === 3 ? -6 : 11
    line('M-26 17 Q0 ' + (17 + 2 * m) + ' 26 17', 7)
    for (let x = -20; x <= 20; x += 10) {
      at(
        x,
        17 + m * (1 - (x * x) / 676),
        () => {
          line('M-1 -5 L1 5', 5, ink)
          line('M-1 -4 L1 4', 2.5, cream)
        },
        1,
        (-x * m) / 400,
      )
    }
  }
}

// 04. Shoujo-style irises with a dark upper fringe, glints and a star in each pupil.
function starlit({ c, look, blink, fall, happy }) {
  const lash = '#25132f'
  const gem = ['#ffc449', '#ff67af', '#38f1d7', '#66d8ff', '#d3a2ff', '#86ffe0'][c]
  blush(31, 14, 10, '#ff7295')
  for (const s of both)
    at(
      19 * s,
      -7,
      () => {
        if (blink || happy || (c === 2 && s === 1 && !fall)) {
          line(happy || c === 2 ? 'M-12 3 Q0 -14 13 2 L18 -4' : 'M-13 3 Q4 14 17 -1', 6, lash)
          line('M9 2 l7 4', 3, lash)
          return
        }
        oval(0, 0, 16.5, 22.5, white, lash, 3.5)
        at(look * 0.72 * s, fall ? -3 : 0, () => {
          oval(0, 0, 13, 20, fade(-18, 17, lash, '#361757', gem), lash, 2)
          oval(0, -5, 10, 12, lash)
          shape(star(-3, -6, fall ? 4 : 10, 3.6), white)
          dot(6, 4, 3.2, white)
          line('M-5 13 Q0 17 5 13', 2.5, '#fffbd1')
        })
        paint(
          'M-17 -7 Q-11 -32 10 -25 L16 -33 L15 -24 L23 -28 L18 -19 L25 -19 L17 -12 L16 2 Q12 -28 -17 -7',
          lash,
        )
        if (fall) oval(11, 19, 5, 9, '#68f8ff', white, 2)
      },
      s,
      c === 0 ? -0.14 : 0.05,
    )
  if (fall) gasp(0, 24, 9)
  else if (happy || c === 1 || c === 5) laugh(22, 0.68)
  else if (c === 3) oval(0, 24, 6, 7, tongue, ink, 3)
  else line('M-10 22 Q-1 33 10 22', 4.8)
  if (c % 2 && !fall) shape(star(-36, -28, 8, 2.8), '#fff392', '#802243', 1.7)
}

// 05. Two-tone rubber-hose animation with pie-cut pupils and an asymmetric smile.
function retro({ c, look, blink, fall, happy }) {
  const k = '#18131b',
    paper = '#fff5cf'
  for (const s of both)
    at(
      15 * s,
      -11 + s * ((c % 3) - 1),
      () => {
        if (blink || happy) {
          line(happy ? 'M-12 1 Q-1 -21 12 -6' : 'M-12 1 Q2 10 12 -1', 11, paper)
          line(happy ? 'M-12 1 Q-1 -21 12 -6' : 'M-12 1 Q2 10 12 -1', 6, k)
        } else {
          oval(0, 0, 14, 23, paper, k, 4)
          at(look * 0.65 - 2, fall ? -6 : 2, () => {
            const p = 'M0 -2 L-9 -9 A10 18 0 1 1 -9 7 Z'
            if (fall) oval(0, 0, 5, 9, k)
            else paint(p, k)
          })
        }
        if (!happy && c !== 2) line('M-10 -26 Q1 -36 11 -26', 3.5, k)
      },
      1,
      0.08 * s,
    )
  if (fall) gasp(0, 23, 12)
  else
    at(
      0,
      1,
      () => {
        if (c === 3 && !happy) {
          line('M-27 19 Q-7 36 25 14 M20 12 Q30 10 31 19', 5, k)
        } else {
          paint('M-32 10 Q-18 22 28 11 Q26 36 10 38 Q-14 41 -32 10Z', k, k, 3)
          paint('M-22 17 Q-10 31 17 22 L23 15 Q-2 22 -22 17', paper)
          paint('M-5 32 Q-2 25 6 29 Q18 24 18 32 Q9 40 -5 32', '#f55e5a')
          line('M-36 16 Q-34 7 -24 7 M22 9 Q30 6 33 15', 4, k)
        }
        oval(0, 8, 9, 5.5, k)
        oval(-2, 6, 4, 1.4, paper)
      },
      c % 2 ? -1 : 1,
      -0.08,
    )
}

// 06. Tiny ears, almond eyes, whiskers, two muzzle pads and a little pink nose.
function kitty({ c, look, blink, fall, happy }) {
  const fur = ['#ffe9c3', '#5a2f26', '#fff6dd', '#49354f', '#fff7eb', '#ffbd61'][c]
  const iris = ['#8af5ba', '#72e9ff', '#ffbb3b', '#ffcb46', '#84edff', '#b8ff76'][c]
  for (const s of both)
    at(
      0,
      0,
      () => {
        paint('M14 -25 Q21 -35 35 -40 Q39 -39 39 -12 L30 -21Z', fur, ink, 3.5)
        paint('M23 -26 L34 -34 L35 -21Z', '#ff93a6')
        if (blink || happy || (c === 2 && !fall && s === -1)) {
          line(happy ? 'M7 -3 Q19 -20 32 -4' : 'M8 -9 Q20 2 33 -10', 6)
        } else {
          oval(19, -8, 12, fall ? 16 : 13, iris, ink, 4)
          oval(19 + s * look, -8, fall ? 9 : 5.5, 11, ink)
          dot(17 + s * look, -13, 3.5, white)
          if (c === 0) line('M6 -14 L30 -24', 4.5)
        }
        line('M25 9 L42 5 M23 15 L40 21', 3.8)
      },
      s,
    )
  if (fall) gasp(0, 22, 12)
  else {
    if (happy || c === 2 || c === 5) oval(0, 23, 9, 11, tongue, ink, 3)
    for (const s of both) oval(s * 9, 14, 11, 9, cream, ink, 3)
    paint('M-7 9 Q-9 4 0 5 Q10 4 7 9 L0 16Z', '#ff8191', ink, 3)
    if (c === 1 || c === 5) {
      for (const s of both) dot(s * 11, 15, 1.7, '#9b6664')
    }
  }
}

// 07. Hard surface robot glass with phosphor glyphs under a single visor.
function neon({ c, look, blink, fall, happy }) {
  const glow = ['#ff597e', '#ffe961', '#6fffa2', '#40f6ff', '#ffa4ff', '#ffae56'][c]
  const visor = 'M-42 -11 Q-42 -28 -30 -28 H30 Q42 -28 42 -11 L38 5 Q36 14 28 15 H-28 Q-36 14 -38 5Z'
  at(0, 3, () => paint(visor, '#232048', ink, 4))
  paint(visor, fade(-25, 13, '#3c4874', '#0e102c', '#090823'), '#111129', 4)
  line('M-35 -19 Q-33 -24 -24 -24 H20', 2.4, '#94baff')
  for (const s of both)
    at(
      s * 18 + look * 0.8,
      -6,
      () => {
        const d = fall
          ? 'M-7 -10 H7 V10 H-7 Z'
          : blink
            ? 'M-10 0 H10'
            : happy
              ? 'M-8 3 L0 -6 L8 3'
              : [
                  'M-10 -6 L7 2 V6 H-4',
                  'M-8 0 H8 M0 -8 V8',
                  'M-7 -7 L7 7 M-7 7 L7 -7',
                  'M-10 -2 H10',
                  'M-4 -8 V8 M4 -8 V8',
                  'M-7 -5 L5 0 L-7 5',
                ][c]
        line(d, 10, glow + '38')
        line(d, 5, glow)
        line(d, 1.8, '#eeffff')
      },
      c === 5 ? 1 : s,
    )
  if (fall) gasp(0, 30, 7)
  else {
    const d = happy || c % 2 ? 'M-13 24 L-7 30 H7 L13 24' : 'M-10 26 H10'
    line(d, 9, '#101229')
    line(d, 3, glow)
    if (c % 2 === 0) for (const s of both) line('M' + s * 21 + ' 24 l' + s * 5 + ' 0', 4, '#131027')
  }
}

// 08. Broad tapered brush marks, vermilion cheek slashes and a crooked grin.
function inkBrush({ c, look, blink, fall, happy }) {
  g.scale(0.91, 1)
  const k = '#1e121c',
    cinnabar = c === 0 ? '#ffde7d' : '#cb183a'
  for (const s of both)
    at(
      0,
      0,
      () => {
        if (!blink && !happy) {
          if (fall) {
            oval(18, -7, 14, 14, white, k, 3.5)
            dot(17, -10, 4, k)
          } else {
            paint('M4 -5 Q17 -15 36 -15 Q32 6 15 6 Q6 6 4 -5Z', cream, k, 3)
            oval(15 + look * s, -4, 5.5, 8, k)
          }
        } else {
          paint(happy ? 'M3 3 Q17 -19 38 -3 Q20 -9 3 6Z' : 'M3 -5 Q21 0 38 -10 Q30 3 5 1Z', k)
        }
        at(
          4,
          fall ? -22 : -5,
          () => {
            paint('M-2 -3 Q13 -22 39 -23 L26 -17 L39 -19 Q20 -9 5 -1Z', k)
            paint('M3 -10 Q11 -21 34 -26 Q16 -21 3 -8Z M10 -1 L37 -14 L16 -2Z', k)
          },
          1,
          fall ? 0.5 : (c - 2) * 0.05,
        )
        paint('M14 11 L40 0 L34 8 L19 14Z M25 15 L39 10 L28 20Z', cinnabar, '#fff0bf', 1.3)
      },
      s,
    )
  if (fall) gasp(0, 23, 11)
  else if (happy || c === 1 || c === 5) laugh(19, 1, true)
  else if (c === 3) paint('M-19 28 Q-7 13 20 26 Q-3 22 -19 32Z', k)
  else
    at(
      0,
      0,
      () => {
        paint('M-23 19 Q-6 27 26 14 Q13 41 -11 31Z', white, k, 4)
        paint('M-4 22 L0 29 L1 22Z M12 21 L14 25 L16 19Z', k)
      },
      c === 4 ? -1 : 1,
    )
}

// 09. A single enormous glass marble, two horns and little tusks.
function cyclops({ c, look, blink, fall, happy }) {
  for (const s of both)
    at(
      0,
      0,
      () => {
        paint('M19 -21 Q30 -19 36 -34 Q46 -13 26 -3Z', '#ffd354', ink, 4)
        line('M30 -20 L36 -16', 3, '#e36b32')
        oval(30, 9, 6, 4, '#ff8198')
      },
      s,
    )
  if (fall) gasp(0, 28, 10)
  else if (happy || c === 2) laugh(24, 0.82, true)
  else {
    paint('M-21 17 L-5 21 L-14 34Z M21 17 L6 21 L13 32Z', white, ink, 3)
    line('M-23 17 Q1 28 23 17', 4.5)
  }
  at(0, -11, () => {
    const iris = ['#fc5249', '#ffc316', '#36dfad', '#339aff', '#b14fff', '#ff9940'][c]
    if (blink || happy) {
      oval(0, 2, 28, 11, iris, ink, 4)
      line(happy ? 'M-22 5 Q0 -13 22 5' : 'M-25 0 Q0 11 25 0', 6)
      return
    }
    oval(0, 0, 29, 29, fade(-27, 29, white, white, '#c9b2e8'), ink, 4.5)
    at(look * 1.7, fall ? -7 : 0, () => {
      const r = fall ? 11 : 20
      oval(0, 0, r, r, fade(-r, r, '#412056', iris, '#fff2af'), ink, 2)
      if (c === 4 && !fall) shape(star(0, 0, 17, 8, 5), ink)
      else oval(0, 0, fall ? 5 : c === 2 ? 6 : 12, fall ? 6 : 14, '#14132b')
      dot(-6, -7, fall ? 3 : 6, white)
      dot(7, 6, fall ? 1.5 : 3, white)
    })
    if (c === 0 && !fall) paint('M-27 -8 Q0 -17 27 -8 Q1 -43 -27 -8', ink)
    if (c === 3 && !fall) line('M-26 -8 H26', 6)
  })
}

// 10. Die-cut pop stickers, one oversized symbol per colour with a white keyline.
function pop({ c, look, blink, fall, happy }) {
  g.scale(0.96, 0.96)
  const stamps = [
    new Path2D('M0 17 C-32 -5 -12 -25 0 -11 C13 -25 32 -5 0 17Z'),
    star(0, 0, 18, 8.5, 5),
    new Path2D('M-12 -17 H5 L0 -5 L12 -5 L-6 18 L-2 3 H-14Z'),
    new Path2D('M-5 -16 H5 V-5 H16 V5 H5 V16 H-5 V5 H-16 V-5 H-5Z'),
    star(0, 0, 18, 11, 8),
    new Path2D('M-16 -13 L14 -13 L16 2 Q0 23 -16 2Z'),
  ]
  const fill = ['#ff276d', '#ffe237', '#ffef00', '#42eaff', '#ff81f5', '#55ffbf'][c]
  for (const s of both)
    at(
      20 * s + look * 0.68,
      -10,
      () => {
        if (blink || happy || fall) {
          const d = fall ? 'M-10 -10 L10 10 M-10 10 L10 -10' : happy ? 'M-12 1 L0 -10 L12 1' : 'M-12 0 H12'
          line(d, 13, white)
          line(d, 8, ink)
        } else {
          shape(stamps[c], null, white, 8)
          shape(stamps[c], fill, ink, 4)
          if (c === 4) dot(0, 0, 5, ink)
          else if (c === 5) line('M-9 -3 H9 M-6 3 H5', 3, ink)
          else if (c !== 2) dot(-6, -6, 3, white)
        }
      },
      1,
      c === 3 ? 0.76 : s * 0.12,
    )
  if (fall) gasp(0, 24, 11)
  else
    at(
      0,
      22,
      () => {
        const d = 'M-24 -7 Q0 1 24 -7 Q16 12 10 12 Q11 21 0 20 Q-10 19 -12 12 Q-20 10 -24 -7Z'
        paint(d, ink, white, 6)
        paint(d, ink, ink, 1)
        paint('M-11 8 Q-7 2 9 5 Q14 18 2 18 Q-6 18 -11 8Z', '#ff397b')
        line('M-2 6 L1 11', 2, '#a0094f')
        if (!happy) paint('M-17 -4 L-6 -2 L-10 3Z M7 -2 L17 -4 L11 3Z', white)
      },
      c % 2 ? 1 : -1,
      happy ? 0 : 0.09,
    )
}

const styles = [mochi, arcade, buttons, starlit, retro, kitty, neon, inkBrush, cyclops, pop]

async function build() {
  const canvas = createCanvas(perRow * 6 * size, Math.ceil((styles.length * 6) / perRow) * size)
  g = canvas.getContext('2d')
  for (const [index, draw] of styles.entries()) {
    for (let c = 0; c < 6; c++) {
      const strip = index * 6 + c
      for (let mood = 0; mood < 6; mood++) {
        const x = ((strip % perRow) * 6 + mood) * size,
          y = Math.floor(strip / perRow) * size
        g.save()
        g.translate(x + size / 2, y + size / 2)
        g.scale(size / 96, size / 96)
        g.lineCap = g.lineJoin = 'round'
        draw({
          c,
          look: mood === 1 ? -5 : mood === 2 ? 5 : 0,
          blink: mood === 3,
          fall: mood === 4,
          happy: mood === 5,
        })
        g.restore()
      }
    }
  }
  const file = path.join(__dirname, '../assets/resources/yarn/faceSkins.png')
  const out = await sharp(canvas.toBuffer('image/png'))
    .png({ palette: true, colours: 256, compressionLevel: 9, dither: 0, effort: 9 })
    .toFile(file)
  console.log(styles.length, 'face sets', out.width, out.height, out.size)
}
module.exports = build
if (require.main === module) build()
