import { label, layer, pic, layout, crop, formatScore, peek, block, pill } from './Art'
import { hitsSkinButton, skinButton } from './SkinPicker'
import { back, clamp, wave, Config } from '../core/GameConfig'
import { last, lessons, Level } from '../core/Levels'
import { SaveManager } from '../services/AudioManager'
import { Revival } from '../feedback/Revival'
const winCenter = 595
// Local coordinates in the centred 750 × 1334 menu, shared by drawing and input.
const sideInset = 62, sideY = 667
function homeButtons(parent: Laya.Sprite) {
  const g = layer(parent).graphics
  for (const x of [sideInset, 750 - sideInset]) pic(g, 'badge0', x, sideY, 104, 106)
  pic(g, 'gear', sideInset, sideY - 3, 68, 65)
  // A little two-handled cup, with the same gold star as the score counter.
  g.save()
  g.translate(750 - sideInset, sideY - 3)
  for (const side of [-1, 1])
    g.drawCurves(0, 0, [15 * side, -17, 40 * side, -23, 23 * side, -3, 19 * side, 1, 12 * side, 1], ivory, 5)
  g.drawRoundRect(-4, 5, 8, 19, 3, 3, 3, 3, ivory)
  g.drawRoundRect(-16, 19, 32, 7, 3, 3, 3, 3, ivory)
  g.drawPoly(0, 0, [-20, -23, 20, -23, 17, -4, 12, 5, 6, 10, -6, 10, -12, 5, -17, -4], ivory)
  g.drawRoundRect(-23, -26, 46, 6, 3, 3, 3, 3, ivory)
  pic(g, 'star', 0, -8, 26)
  g.restore()
}
const brown = '#723b26',
  ivory = '#fffbe7'
function text(n: Laya.Sprite, v: string, x: number, y: number, size: number, c = brown) {
  const t = label(n, x, y, size, c, 720)
  t.text = v
  if (c === ivory) {
    t.stroke = Math.max(2, size * 0.075)
    t.strokeColor = '#351442'
  }
  return t
}
function button(
  n: Laya.Sprite,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  size: number,
  video = false,
) {
  const btn = layer(n)
  btn.pos(x, y)
  pic(btn.graphics, 'patch' + color, 0, 0, w, h)
  text(btn, title, video ? 43 : 0, -5, size, color === 3 ? brown : ivory)
  if (video) {
    const g = btn.graphics
    g.drawRoundRect(-121, -29, 66, 51, 10, 10, 10, 10, '#0b655a')
    g.drawRoundRect(-121, -32, 66, 51, 10, 10, 10, 10, ivory)
    g.drawPoly(-88, -6, [-9, -13, 13, 0, -9, 13], '#098578')
    for (const x of [-115, -66]) for (const y of [-23, -9, 5]) g.drawRect(x, y, 5, 6, '#098578')
  }
  return btn
}
// Faces are pinned to the yarn itself so the strands stay visible around the eyes.
class YarnImp {
  readonly node: Laya.Sprite
  private lids: Laya.Sprite
  private pupils: Laya.Sprite
  constructor(
    parent: Laya.Sprite,
    private id: number,
    private mood: 'cheer' | 'oops',
  ) {
    this.node = layer(parent)
    const ink = '#35192b',
      white = '#fffae6'
    const face = this.node.graphics
    for (const side of [-1, 1]) {
      face.drawCircle(side * 29, 6, 5, '#fa7474')
    }
    if (mood === 'oops') {
      if (id === 1) {
        face.drawCircle(0, 14, 9, ink)
        face.drawCircle(1, 18, 4, '#ff808e')
      } else {
        face.drawLines(0, 15, [-15, 1, -8, -3, -1, 2, 6, -3, 13, 1], ink, 5)
      }
    } else {
      face.drawRoundRect(-15, 6, 31, 18, 3, 3, 13, 13, ink)
      face.drawRoundRect(-7, 16, 17, 7, 4, 4, 4, 4, '#ff7388')
      face.drawPoly(0, 6, [-11, 0, -2, 0, -6, 8], white)
      if (id % 2) face.drawPoly(0, 6, [4, 0, 12, 0, 8, 7], white)
    }
    this.lids = layer(this.node)
    this.lids.y = -10
    this.pupils = layer(this.lids)
    for (const side of [-1, 1]) {
      const x = side * 16,
        y = side === 1 ? -2 : 1
      const r = side === (id % 2 ? 1 : -1) ? 18 : 14
      const g = this.lids.graphics
      g.drawCircle(x, y + 2, r + 2, '#703944')
      g.drawCircle(x, y, r, white, ink, 3)
      const p = this.pupils.graphics
      const px = x - side * 2
      p.drawCircle(px, y, r * 0.56, ink)
      p.drawCircle(px - 2, y - 3, 3.3, '#ffffff')
      if (mood === 'oops' && id !== 1) g.drawLine(x - 8, y - r + side * 4, x + 8, y - r - side * 4, ink, 4)
    }
  }
  animate(t: number) {
    const age = t + this.id * 397
    const glance = wave((((age + 500) % 3600) - 1450) / 850)
    const blink = wave(((age % 2970) - 2420) / 155)
    this.lids.scale(1, 1 - 0.94 * blink)
    this.pupils.pos((this.id % 2 ? -1 : 1) * (3 - 7 * glance), this.mood === 'oops' ? -4 : -2 + 4 * glance)
    this.node.rotation = (this.id % 2 ? 1 : -1) * (9 + Math.sin(age * 0.005) * 4)
  }
}
export type Screen = 'home' | 'win' | 'over' | 'ranking'
export class Journey {
  node: Laya.Sprite
  age = 0
  mode: Screen
  private hero: Laya.Sprite
  private skins: Laya.Sprite
  get playY() {
    return 1002 + layout.mid * 0.35
  }
  get skinsY() {
    return this.playY + 129
  }
  homeControl(x: number, y: number) {
    if (Math.hypot(x - sideInset, y - sideY) < 62) return 'settings'
    if (Math.hypot(x - (750 - sideInset), y - sideY) < 62) return 'ranking'
    if (Math.abs(x - 375) < 252 && Math.abs(y - this.playY) < 67) return 'play'
    if (hitsSkinButton(x, y, this.skinsY)) return 'skins'
    return null
  }
  private action: Laya.Sprite
  private sparks: Laya.Sprite
  private crowd: Laya.Sprite
  private sheet: Laya.Sprite
  private tangle: Laya.Sprite
  private imps: YarnImp[] = []
  private strings: Laya.Sprite
  private knots = [new Laya.Point(), new Laya.Point(), new Laya.Point()]
  constructor(
    parent: Laya.Sprite,
    private save: SaveManager,
  ) {
    this.node = layer(parent)
  }
  reset(mode: Screen) {
    this.node.visible = true
    this.imps.length = 0
    this.node.destroyChildren()
    this.node.graphics.clear()
    this.node.y = layout.mid
    this.age = 0
    this.mode = mode
    this.sheet = layer(this.node)
    this.crowd = this.hero = this.action = this.tangle = null
  }
  home() {
    this.reset('home')
    const n = this.sheet,
      g = n.graphics,
      d = this.save.data
    const id = Math.min(last, d.cleared + 1)
    const total = formatScore(d.rankScore)
    pill(g, 240, 34, 270, 91, '#240b46')
    pill(g, 244, 35, 262, 82, '#ea71c8')
    pill(g, 248, 39, 254, 74, '#39135a')
    pic(g, 'star', 292, 78, 51)
    text(n, total, 399, 77, Math.min(37, Math.floor(255 / total.length)), ivory)
    this.hero = layer(n)
    pic(this.hero.graphics, 'halo', 0, 44, 750, 760, 0.85, '#ff9beb')
    pic(this.hero.graphics, 'title', 0, 0, 524)
    this.hero.pos(375, 568)
    this.action = button(n, 'Level ' + id, 375, this.playY, 482, 128, 0, 49)
    for (const side of [-1, 1]) {
      pic(this.action.graphics, 'star', side * 176, -5, 50)
    }
    this.skins = skinButton(n, this.skinsY)
    this.crowd = layer(n)
    for (let i = 0; i < 7; i++) {
      const tile = layer(this.crowd)
      const color = [4, 2, 5, 1, 3, 0, 4][i]
      const size = i % 2 ? 132 : 148
      tile.x = 9 + i * 122
      tile.rotation = [-17, 12, -9, 4, 15, -12, 16][i]
      block(tile.graphics, color, 0, 0, size)
      pic(tile.graphics, 'imp' + color, 0, -15, size * 0.76)
    }
    this.sparks = layer(n)
    homeButtons(n)
  }
  result(win: boolean, l: Level, yarn: number, moves: number, refill = false) {
    this.reset(win ? 'win' : 'over')
    this.node.graphics.drawRect(-1300, -1400, 3400, 4100, 'rgba(19,8,39,0.77)')
    const n = this.sheet,
      g = n.graphics
    n.pivot(375, 665)
    n.pos(375, 665)
    pic(g, 'panel', 375, 683, 647, 921)
    peek(g, 219, 330)
    this.strings = win ? layer(n) : null
    const final = win && l.id === last
    button(
      n,
      win
        ? final
          ? 'All 50 woven!'
          : moves === 0 && l.id > lessons
            ? 'Just in time!'
            : 'Beautiful work!'
        : moves
          ? 'All tangled up!'
          : 'Out of moves!',
      375,
      239,
      595,
      137,
      win ? 0 : 1,
      51,
    )
    this.hero = layer(n)
    this.hero.pos(375, win ? winCenter : 520)
    const h = this.hero.graphics
    if (win) {
      pic(h, 'halo', 0, 0, 550, 520, 0.6, '#ffd553')
      pic(h, 'toy' + l.id, 0, 0, 490)
    } else {
      pic(h, 'halo', 0, 0, 410, 352, 0.44, '#edacff')
      pic(h, 'toy' + l.id, 0, 0, 372, 372, 0.38)
      crop(h, 'toy' + l.id, -186, -186, 372, 372, 0, 1 - clamp(yarn / l.goal), 1, 1)
      this.tangle = layer(this.hero)
      this.tangle.pos(0, 63)
      this.tangle.scale(1.2, 1.2)
      for (let j = 0; j < 3; j++) this.imps.push(new YarnImp(this.tangle, j, 'oops'))
      this.roll(0)
      if (refill) {
        for (let i = -1; i <= 1; i++) pic(g, 'b' + (i + 2), 375 + 43 * i, 816, 41)
      }
    }
    const outOfMoves = !win && !moves
    const actionTitle = win ? (final ? 'Home' : 'Next level') : outOfMoves ? '+5moves' : 'Revive'
    this.action = button(n, actionTitle, 375, 948, 463, 128, 0, outOfMoves ? 40 : 46, !win)
    if (win) {
      for (const side of [-1, 1]) {
        const x = 375 + side * 209
        const puppet = layer(n)
        puppet.pos(x, 373)
        pic(puppet.graphics, 'ball' + (side < 0 ? 0 : 3), 0, 0, 87)
        const imp = new YarnImp(puppet, this.imps.length, 'cheer')
        imp.node.scale(0.86, 0.86)
        this.imps.push(imp)
      }
    }
    if (win && !final) {
      const badge = this.action.graphics
      pic(badge, 'toy' + (l.id + 1), 151, -4, 86, 86, 0.75, '#073f42')
      text(this.action, '?', 151, -6, 38, ivory)
    }
    if (!final) text(n, win ? 'Home' : 'Try again', 375, 1064, 35, '#80ffe0')
    this.sparks = layer(this.node)
  }
  startRevival(extra: boolean, refill: boolean) {
    this.sparks.graphics.clear()
    const origins = this.knots.map((p) => this.tangle.localToGlobal(p, true, this.node))
    return new Revival(this.sparks, extra, refill, origins)
  }
  release(t: number) {
    const fade = clamp((t - 155) / 240)
    const press = wave(t / 162)
    this.action.scale(1 - 0.12 * press, 1 - 0.19 * press)
    this.tangle.alpha = 1 - clamp((t - 125) / 35)
    this.sheet.scale(1 - fade * 0.34, 1 - fade * 0.34)
    this.sheet.alpha = 1 - fade
    const g = this.node.graphics
    g.clear()
    g.save()
    g.alpha(1 - clamp((t - 625) / 615))
    g.drawRect(-1300, -1400, 3400, 4100, 'rgba(19,8,39,0.77)')
    g.restore()
  }
  private roll(t: number) {
    const g = this.tangle.graphics
    g.clear()
    const a = Math.sin(t * 0.004)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 106 + Math.sin(j * 2 + t * 0.003) * 16,
        y = 73 + 23 * (j % 2) + Math.cos(j * 3 + t * 0.004) * 9
      this.knots[j].setTo(x, y)
      this.imps[j].node.pos(x, y)
      this.imps[j].node.scale(0.91, 0.91)
      const shade = Config.colors[[0, 3, 4][j]]
      const path = [
        x,
        y,
        x - 100,
        -28 + 42 * j,
        x + 30,
        64 - 38 * j,
        x + 120,
        37 + 33 * a,
        x + 48,
        101,
        x + 50 * a,
        57,
        x,
        y,
      ]
      g.drawCurves(0, 3, path, '#ad6247', 10)
      g.drawCurves(0, 0, path, shade, 10)
      g.drawCurves(0, -2, path, '#fff6d7', 1.6)
      pic(g, 'halo', x, y + 32, 135, 33, 0.56, '#853d17')
      pic(g, 'ball' + [0, 3, 4][j], x, y, 89, 88 + 6 * a)
    }
  }
  draw(tick: number) {
    this.age += tick
    const reduced = this.save.data.reduced,
      t = this.age,
      k = reduced ? 0 : 1
    const home = this.mode === 'home',
      win = this.mode === 'win'
    const zoom = reduced ? 1 : 0.68 + 0.32 * back(t / 370)
    if (home) {
      this.action.y = this.playY
      this.skins.y = this.skinsY
      this.hero.y = 568 + layout.mid * 0.14 + 9 * Math.sin((2 * Math.PI * t) / 3600) * k
      this.crowd.y = 1334 + layout.mid
      for (let i = 0; i < this.crowd.numChildren; i++) {
        const tile = this.crowd.getChildAt(i) as Laya.Sprite
        tile.y = -24 + (i % 2 ? 23 : -7) - 22 * k * wave(((t + 371 * i) % 3100) / 580)
      }
    } else {
      this.sheet.scale(zoom, zoom)
      const bob = Math.sin(t * 0.0037) * k
      this.hero.y = (win ? winCenter : 520) + bob * 5 - (win ? wave((t - 270) / 435) * 24 * k : 0)
      this.hero.rotation = win ? bob * 5 : Math.sin(t * 0.014) * 5 * Math.exp(-t / 1700) * k - 4
    }
    const pulse = home ? 0.03 * (1 - Math.cos((2 * Math.PI * t) / 1800)) : 0.033 * wave((t % 2100) / 700)
    const b = 1 + pulse * k
    this.action.scale(b, b)
    const g = this.sparks.graphics
    g.clear()
    if (win) this.strings.graphics.clear()
    this.imps.forEach((imp, i) => {
      imp.animate(t * k)
      if (win) {
        const hop = wave(((t + 400 * i) % 2300) / 490) * k
        const puppet = imp.node.parent as Laya.Sprite
        const side = i ? 1 : -1
        puppet.y = 380 - 36 * hop
        puppet.x = 375 + side * (209 + 9 * k * Math.sin(t * 0.004 + i))
        const line = [
          0,
          0,
          -side * 25,
          27,
          side * 8,
          46,
          side * (24 + 20 * hop),
          64,
          puppet.x - 375 - side * 209,
          puppet.y - 264,
        ]
        const cord = this.strings.graphics
        const anchor = 375 + side * 209
        cord.drawCurves(anchor, 266, line, '#873e2d', 9)
        cord.drawCurves(anchor, 264, line, Config.colors[i ? 3 : 0], 7)
        cord.drawCurves(anchor - 1, 263, line, ivory, 1.5)
        puppet.rotation = (i ? 1 : -1) * hop * 24
      }
    })
    if (reduced) return
    if (this.tangle) this.roll(t)
    if (win || home)
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          mag = home ? 320 : 249,
          z = wave(((i * 131 + t) % 1750) / 1750)
        pic(
          g,
          'shine',
          375 + Math.sin(a) * mag,
          this.hero.y + Math.cos(a) * (home ? 312 : 214),
          z * 37,
          37 * z,
          z,
        )
      }
    if (!home)
      for (let j = 0; j < (win ? 42 : 9); j++) {
        const f = (t / (win ? 2800 : 4400) + j * 0.233) % 1
        const x = (j % 2 ? 680 : 64) + Math.sin(12 * f + j) * 55,
          y = f * 1490 - 80
        pic(
          g,
          win ? (j % 3 ? 'ball' + (j % 6) : 'star') : 'button',
          x,
          y,
          32,
          19 + 13 * Math.cos(j + t * 0.006),
          0.87,
          win ? undefined : Config.colors[j % 6],
        )
      }
  }
}
