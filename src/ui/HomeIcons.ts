import { G, pic } from './Art'
import { ink, cream } from './Menu'

function medallion(g: G, x: number) {
  g.drawCircle(x, 4, 55, ink)
  g.drawCircle(x, 0, 54, '#91e0ff', ink, 3)
  g.drawCircle(x, 0, 48, cream, '#2988c0', 3)
  g.drawCircle(x, 2, 43, '#ffebba')
  g.drawCircle(x, -1, 42, '#fffdf2')
}

export function calendar(g: G, x: number, y: number, scale = 1) {
  g.save()
  g.translate(x, y)
  g.scale(scale, scale)
  const edge = '#a13626'
  g.drawRoundRect(-32, -27, 64, 60, 10, 10, 10, 10, '#ffad3e', edge, 3)
  g.drawRoundRect(-32, -29, 64, 56, 9, 9, 9, 9, '#fffff4', edge, 3)
  g.drawRoundRect(-32, -29, 64, 18, 8, 8, 0, 0, '#ff534c', edge, 2)
  g.drawLine(-25, -24, 25, -24, '#ff9480', 3)
  for (const i of [-17, 17]) {
    g.drawCircle(i, -22, 5, edge)
    g.drawRoundRect(i - 4, -37, 8, 17, 4, 4, 4, 4, '#4e98ca', ink, 2)
    g.drawLine(i - 1, -34, i - 1, -26, '#cef8ff', 2)
  }
  pic(g, 'star', 0, 7, 34)
  g.restore()
}

function trophy(g: G, x: number) {
  const dark = '#994508',
    gold = '#ffba19'
  g.save()
  g.translate(x, 0)
  for (const side of [-1, 1]) {
    const handle = [side * 20, -22, side * 45, -28, side * 35, -9, side * 29, 1, side * 16, 3]
    g.drawCurves(0, 0, handle, dark, 8)
    g.drawCurves(0, 0, handle, '#ffce3b', 4)
  }
  g.drawPoly(0, 0, [-6, 5, 6, 5, 5, 16, 15, 22, -15, 22, -5, 16], gold, dark, 3)
  g.drawRoundRect(-21, 22, 42, 11, 4, 4, 3, 3, '#e48019', dark, 3)
  g.drawLine(-16, 25, 16, 25, '#ffe683', 3)
  g.drawPoly(
    0,
    0,
    [-25, -27, 25, -27, 22, -9, 18, 1, 11, 8, 4, 11, -4, 11, -11, 8, -18, 1, -22, -9],
    gold,
    dark,
    3,
  )
  g.drawPoly(0, 0, [19, -24, 23, -23, 19, -7, 14, 2, 6, 7, -2, 8, 8, 3, 15, -7], '#ee8212')
  g.drawLine(-18, -21, -15, -8, '#fff494', 4)
  g.drawRoundRect(-29, -34, 58, 10, 4, 4, 4, 4, '#ffcc33', dark, 3)
  g.drawLine(-24, -31, 24, -31, '#fffac2', 3)
  g.drawPoly(
    0,
    -9,
    [0, -13, 4, -4, 14, -3, 7, 4, 9, 13, 0, 8, -9, 13, -7, 4, -14, -3, -4, -4],
    cream,
    '#dc7916',
    1.6,
  )
  g.restore()
}

export function homeIcons(g: G, left: number, right: number) {
  medallion(g, left)
  medallion(g, right)
  calendar(g, left, 1)
  trophy(g, right)
}
