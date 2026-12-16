import { label, layer, pic, layout, crop, formatScore } from './Art'
import { back, clamp, wave, Config } from '../core/GameConfig'
import { last, Level, names } from '../core/Levels'
import { SaveManager } from '../services/AudioManager'
import { Revival } from '../feedback/Revival'
const brown = '#723b26',
  ivory = '#fffbe7'
function text(n: Laya.Sprite, v: string, x: number, y: number, size: number, c = brown) {
  const t = label(n, x, y, size, c, 720)
  t.text = v
  if (c === ivory) {
    t.stroke = Math.max(2, size * 0.075)
    t.strokeColor = '#683321'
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
export type Screen = 'home' | 'album' | 'win' | 'over' | 'ranking'
export class Journey {
  node: Laya.Sprite
  page = 0
  age = 0
  mode: Screen
  private hero: Laya.Sprite
  private book: Laya.Sprite
  get playY() {
    return 980 + layout.mid * 0.35
  }
  get bookY() {
    return 1150 + layout.mid * 0.6
  }
  private action: Laya.Sprite
  private sparks: Laya.Sprite
  private sheet: Laya.Sprite
  private tangle: Laya.Sprite
  private knots = [new Laya.Point(), new Laya.Point(), new Laya.Point()]
  private stars: Laya.Sprite[] = []
  constructor(
    parent: Laya.Sprite,
    private save: SaveManager,
  ) {
    this.node = layer(parent)
  }
  reset(mode: Screen) {
    this.node.visible = true
    this.node.destroyChildren()
    this.node.graphics.clear()
    this.node.y = layout.mid
    this.age = 0
    this.mode = mode
    this.sheet = layer(this.node)
    this.hero = this.action = this.tangle = null
    this.stars = []
  }
  home() {
    this.reset('home')
    const n = this.sheet,
      g = n.graphics,
      d = this.save.data
    const id = Math.min(last, d.cleared + 1)
    const total = formatScore(d.rankScore)
    pic(g, 'score', 375, 78, 260, 87)
    pic(g, 'star', 292, 78, 51)
    text(n, total, 399, 77, Math.min(37, Math.floor(255 / total.length)), ivory)
    pic(g, 'badge0', 84, 83, 99, 101)
    pic(g, 'icon6', 84, 80, 66, 63)
    this.hero = layer(n)
    pic(this.hero.graphics, 'title', 0, 0, 680)
    this.hero.pos(375, 522)
    this.action = button(n, 'Level ' + id, 375, this.playY, 474, 126, 0, 39)
    this.book = button(n, 'Pattern book', 375, this.bookY, 474, 126, 2, 39)
    this.sparks = layer(n)
  }
  album(page: number) {
    this.reset('album')
    this.page = clamp(page, 0, 4)
    const n = this.sheet,
      g = n.graphics,
      d = this.save.data
    pic(g, 'badge0', 84, 83, 103, 106)
    pic(g, 'icon5', 84, 79, 65, 60)
    text(n, 'Pattern book', 402, 77, 55)
    text(n, d.cleared + ' of 50 woven', 400, 147, 30, '#17776b')
    for (let j = 0; j < 10; j++) {
      const id = this.page * 10 + j + 1,
        x = 201 + 348 * (j % 2),
        y = 285 + 186 * (j >> 1)
      const locked = id > d.cleared + 1,
        done = id <= d.cleared
      pic(g, 'patch' + (locked || done ? 3 : 0), x, y, 338, 179)
      pic(g, 'toy' + id, x - 71, y - 5, 135, 135, 1, locked ? '#000000' : undefined)
      if (locked) text(n, '?', x - 71, y - 5, 64, '#ffffff')
      text(n, 'Level ' + id, x + 65, y - 42, 28, locked || done ? brown : ivory)
      text(n, names[id - 1], x + 65, y - 5, 25, locked || done ? brown : ivory)
      if (locked) pic(g, 'icon4', x + 65, y + 34, 33, 32)
      else if (done)
        for (let i = 0; i < 3; i++)
          pic(g, 'star', x + 25 + 40 * i, y + 37, 36, 36, i < d.stars[id - 1] ? 1 : 0.26)
      else text(n, 'Play', x + 65, y + 35, 27, ivory)
    }
    for (const dir of [-1, 1]) {
      const x = 375 + dir * 195
      if (this.page + dir >= 0 && this.page + dir < 5) {
        pic(g, 'badge2', x, 1224, 112, 115)
        text(n, dir === 1 ? '›' : '‹', x, 1214, 64, ivory)
      }
    }
    text(n, this.page + 1 + ' / 5', 375, 1222, 40)
    this.sparks = layer(n)
  }
  result(win: boolean, l: Level, yarn: number, moves: number, stars: number) {
    this.reset(win ? 'win' : 'over')
    this.node.graphics.drawRect(-1300, -1400, 3400, 4100, 'rgba(28,20,46,0.64)')
    const n = this.sheet,
      g = n.graphics
    n.pivot(375, 665)
    n.pos(375, 665)
    pic(g, 'panel', 375, 683, 647, 921)
    const final = win && l.id === last
    button(
      n,
      win ? (final ? 'All 50 woven!' : 'Beautiful work!') : moves ? 'All tangled up!' : 'Out of moves!',
      375,
      239,
      595,
      137,
      win ? 0 : 1,
      51,
    )
    this.hero = layer(n)
    this.hero.pos(375, win ? 511 : 555)
    const h = this.hero.graphics
    pic(h, 'halo', 0, 0, 410, 352, 1, win ? '#ffd553' : '#fff7e3')
    if (win) pic(h, 'toy' + l.id, 0, 0, 364)
    else {
      pic(h, 'toy' + l.id, 0, 0, 372, 372, 0.82)
      crop(h, 'toy' + l.id, -186, -186, 372, 372, 0, 1 - clamp(yarn / l.goal), 1, 1)
      this.tangle = layer(this.hero)
      this.tangle.pos(0, 63)
      this.tangle.scale(1.2, 1.2)
      this.roll(0)
    }
    if (win) {
      for (let j = 0; j < 3; j++) {
        const s = layer(n)
        s.pos(375 + (j - 1) * 132, 778 - (j === 1 ? 24 : 0))
        pic(s.graphics, 'star', 0, 0, j === 1 ? 132 : 108, undefined, j < stars ? 1 : 0.27)
        this.stars.push(s)
      }
    }
    this.action = button(
      n,
      win ? (final ? 'View collection' : 'Next level') : 'Revive',
      375,
      948,
      463,
      128,
      0,
      46,
      !win,
    )
    text(n, win ? 'Home' : 'Try again', 375, 1064, 35, '#167161')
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
    g.drawRect(-1300, -1400, 3400, 4100, 'rgba(28,20,46,0.64)')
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
    if (this.mode === 'album') return
    const home = this.mode === 'home',
      win = this.mode === 'win'
    const zoom = reduced ? 1 : 0.68 + 0.32 * back(t / 370)
    if (home) {
      this.action.y = this.playY
      this.book.y = this.bookY
      this.hero.y = 522 + layout.mid * 0.18 + 3 * Math.sin((2 * Math.PI * t) / 3600) * k
    } else {
      this.sheet.scale(zoom, zoom)
      const bob = Math.sin(t * 0.0037) * k
      this.hero.y = (win ? 511 : 555) + bob * 5 - (win ? wave((t - 270) / 435) * 24 * k : 0)
      this.hero.rotation = win ? bob * 5 : Math.sin(t * 0.014) * 5 * Math.exp(-t / 1700) * k - 4
    }
    const pulse = home ? 0.03 * (1 - Math.cos((2 * Math.PI * t) / 1800)) : 0.033 * wave((t % 2100) / 700)
    const b = 1 + pulse * k
    this.action.scale(b, b)
    this.stars.forEach((s, i) => {
      const z = reduced ? 1 : back((t - 305 - i * 155) / 360)
      s.scale(z, z)
      s.rotation = (1 - z) * -55
    })
    const g = this.sparks.graphics
    g.clear()
    if (reduced) return
    if (this.tangle) this.roll(t)
    if (win || home)
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4,
          mag = home ? 320 : 211,
          z = wave(((i * 131 + t) % 1750) / 1750)
        pic(
          g,
          'shine',
          375 + Math.sin(a) * mag,
          (home ? this.hero.y : 515) + Math.cos(a) * (home ? 312 : 130),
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
