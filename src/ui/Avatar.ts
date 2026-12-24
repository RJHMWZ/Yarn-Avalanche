import { G, pic, textures } from './Art'
import { PlayerProfile } from '../core/PlayerProfile'

// The same badge is drawn at home, on the editing sheet and in each leaderboard pose.
// Palette order: outer binding, thread, edge highlight, fabric.
const trim = [
  ['#103e74', '#2688d5', '#83e4ff', '#e6f8ff'],
  ['#99430c', '#ffae09', '#fff18d', '#fff5d8'],
  ['#981f45', '#f04b69', '#ffb8ba', '#ffe8eb'],
  ['#116354', '#1aba83', '#92ffd4', '#e5fff4'],
  ['#5c3198', '#9c62da', '#edc8ff', '#f9efff'],
  ['#963263', '#ee78aa', '#ffdae5', '#ffeff5'],
  ['#25216e', '#4744ad', '#b5a8ff', '#ebeaff'],
  ['#ac4413', '#ff7833', '#ffdf94', '#fff5e0'],
]
const tau = Math.PI * 2
function leaf(g: G, x: number, y: number, side: number) {
  g.drawPoly(
    x,
    y,
    [0, 0, side * 8, -16, side * 26, -24, side * 23, -8, side * 11, 1],
    '#75d846',
    '#257449',
    2,
  )
  g.drawLine(x + 3 * side, y - 2, x + 18 * side, y - 16, '#d9ff80', 2)
}

export function portraitSize(avatar: number, diameter: number) {
  // Give broader silhouettes room at the bottom of a round frame.
  return diameter * (avatar === 28 || avatar === 40 ? 0.86 : avatar === 26 ? 0.94 : 1)
}
export function drawAvatar(
  g: G,
  card: Pick<PlayerProfile, 'avatar' | 'frame'>,
  x: number,
  y: number,
  size: number,
) {
  const { avatar, frame } = card
  const [edge, thread, light, fabric] = trim[frame]
  g.save()
  g.translate(x, y)
  g.scale(size / 200, size / 200)
  g.drawCircle(0, 4, 99, edge)
  g.drawCircle(0, -1, 98, light, edge, 3)
  g.drawCircle(0, 0, 93, thread)
  g.drawCircle(0, 1, 80, light)
  g.drawCircle(0, 0, 78, fabric, edge, 3)
  const stitches = frame === 7 ? 18 : size < 90 ? 15 : 24
  for (let i = 0; i < stitches; i++) {
    const a = (i * tau) / stitches
    if (frame === 7) {
      g.drawLine(
        82 * Math.cos(a),
        82 * Math.sin(a),
        95 * Math.cos(a + 0.13),
        95 * Math.sin(a + 0.13),
        '#fff6bd',
        9,
      )
    } else if (frame === 4 || frame === 5) {
      g.drawCircle(87 * Math.cos(a), 87 * Math.sin(a), 4, light)
    } else {
      const b = a + (tau * 0.54) / stitches
      g.drawLine(
        87 * Math.cos(a),
        87 * Math.sin(a),
        87 * Math.cos(b),
        87 * Math.sin(b),
        light,
        frame === 0 ? 4 : 3,
      )
    }
  }
  const key = 'toy' + avatar
  if (textures[key]) pic(g, key, 0, frame ? -4 : 0, portraitSize(avatar, 144))
  else {
    pic(g, 'ball0', 0, 0, 102)
    g.restore()
    return
  }
  switch (frame) {
    case 1:
      for (const s of [-1, 1]) pic(g, 'star', s * 34, 79, 29)
      pic(g, 'star', 0, 84, 49)
      break
    case 2:
      for (const s of [-1, 1]) {
        g.drawCircle(s * 27, 83, 7, '#fff8d2', edge, 2)
        pic(g, 'heart', s * 72, -49, 29)
      }
      pic(g, 'heart', 0, 84, 48)
      break
    case 3:
      for (const s of [-1, 1]) {
        leaf(g, s * 11, 85, s)
        leaf(g, s * 31, 79, s)
        leaf(g, s * 46, 68, s)
      }
      g.drawCircle(0, 84, 14, '#ffe765', '#226647', 3)
      g.drawCircle(-3, 80, 5, '#fffbe3')
      break
    case 4:
      pic(g, 'toy33', 0, 82, 74)
      break
    case 5:
      for (const s of [-1, 1]) pic(g, 'toy2', s * 30, 81, 34)
      pic(g, 'toy13', 0, 85, 58)
      break
    case 6:
      g.drawCircle(-55, -65, 23, '#ffe36e', '#52408a', 3)
      g.drawCircle(-47, -71, 18, thread)
      pic(g, 'star', 57, 66, 44)
      pic(g, 'star', 81, 36, 26)
      break
    case 7:
      pic(g, 'ball0', 0, 84, 46)
      for (const s of [-1, 1]) pic(g, 'ball1', s * 33, 80, 29)
      break
  }
  g.restore()
}

export function pencil(g: G, x: number, y: number, size: number) {
  g.save()
  g.translate(x, y)
  g.scale(size / 60, size / 60)
  g.drawCircle(0, 2, 30, '#174a77')
  g.drawCircle(0, -1, 28, '#2786c1', '#11446b', 3)
  g.drawCircle(0, -2, 24, null, '#83dcfe', 2)
  g.rotate(-Math.PI / 4)
  g.drawRect(-11, -7, 22, 12, '#fffbe7')
  g.drawRect(14, -7, 5, 12, '#fffbe7')
  g.drawPoly(0, 0, [-14, -7, -23, -1, -14, 5], '#fffbe7')
  g.restore()
}
