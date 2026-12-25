import { label, layer, pic, layout, crop, peek } from './Art'
import { homeIcons } from './HomeIcons'
import { drawAvatar, pencil } from './Avatar'
import { dailyRewardRow, ScoreBadge } from './Menu'
import { back, clamp, ease, wave, Config } from '../core/GameConfig'
import { last, Level } from '../core/Levels'
import type { SaveManager } from '../services/SaveManager'
import { Revival } from '../feedback/Revival'
// Local coordinates in the centred 750 × 1334 menu, shared by drawing and input.
const settingsX = 669
const navy = '#123f63',
  ivory = '#fffbe7'
function text(n: Laya.Sprite, v: string, x: number, y: number, size: number, c = navy) {
  const t = label(n, x, y, size, c, 720)
  t.text = v
  if (c === ivory) {
    t.stroke = Math.max(2, size * 0.075)
    t.strokeColor = '#17467e'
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
  const caption = text(btn, title, video ? 43 : 0, -5, size, color === 0 || color === 3 ? navy : ivory)
  if (color === 1) caption.strokeColor = '#ac2b36'
  if (video) {
    const g = btn.graphics
    g.drawRoundRect(-121, -29, 66, 51, 10, 10, 10, 10, '#0b655a')
    g.drawRoundRect(-121, -32, 66, 51, 10, 10, 10, 10, ivory)
    g.drawPoly(-88, -6, [-9, -13, 13, 0, -9, 13], '#098578')
    for (const x of [-115, -66]) for (const y of [-23, -9, 5]) g.drawRect(x, y, 5, 6, '#098578')
  }
  return btn
}
export type Screen = 'home' | 'win' | 'over' | 'ranking'
export class Journey {
  node: Laya.Sprite
  age = 0
  mode: Screen
  private topBar: Laya.Sprite
  private homeMid: number
  private score: ScoreBadge
  get barY() {
    return 78 - layout.mid * 0.56
  }
  private hero: Laya.Sprite
  private heroY: number
  private shortcuts: Laya.Sprite
  readonly dailyX = 77
  readonly rankX = 750 - this.dailyX
  readonly shortcutY = 635
  readonly profileX = 750 - settingsX
  refreshProfile() {
    const g = this.topBar.graphics
    g.clear()
    pic(g, 'badge0', settingsX, 0, 88, 89)
    pic(g, 'gear', settingsX, -2, 58, 56)
    drawAvatar(g, this.save.data.profile, this.profileX, 0, 101)
    pencil(g, this.profileX + 35, 32, 41)
  }
  get playY() {
    return 1035 + layout.mid * 0.34
  }
  homeControl(x: number, y: number) {
    if (Math.hypot(x - settingsX, y - this.barY) < 68) return 'settings'
    if (Math.hypot(x - this.profileX, y - this.barY) < 72) return 'profile'
    if (Math.abs(x - 375) < 278 && Math.abs(y - this.playY) < 80) return 'play'
    if (Math.hypot(x - this.dailyX, y - this.shortcutY) < 72) return 'daily'
    if (Math.hypot(x - this.rankX, y - this.shortcutY) < 72) return 'ranking'
    return null
  }
  private action: Laya.Sprite
  private sparks: Laya.Sprite
  private sheet: Laya.Sprite
  private tangle: Laya.Sprite
  private charms: Laya.Sprite[] = []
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
    this.charms.length = 0
    this.node.destroyChildren()
    this.node.graphics.clear()
    this.node.y = layout.mid
    this.age = 0
    this.mode = mode
    this.sheet = layer(this.node)
    this.topBar = this.hero = this.action = this.tangle = null
  }
  home() {
    this.reset('home')
    const n = this.sheet
    const d = this.save.data
    const id = Math.min(last, d.cleared + 1)
    this.topBar = layer(n)
    this.topBar.y = this.barY
    this.score = new ScoreBadge(this.topBar, 375, 0, d.rankScore)
    this.refreshProfile()
    this.hero = layer(n)
    pic(this.hero.graphics, 'title', 0, 0, 516, 258)
    this.hero.pos(375, 281 - layout.mid * 0.34)
    this.action = layer(n)
    this.action.pos(375, this.playY)
    const g = this.action.graphics
    pic(g, 'patch0', 0, 0, 525, 140)
    const cx = id < 10 ? -111 : -125
    g.drawPoly(cx, -2, [-15, -26, 25, 0, -15, 26], '#fff6b9')
    g.drawPoly(cx, -6, [-15, -26, 25, 0, -15, 26], navy)
    text(this.action, 'Level ' + id, 31, -6, 54)
    this.shortcuts = layer(n)
    homeIcons(this.shortcuts.graphics, this.dailyX, this.rankX)
    this.draw(0)
  }
  result(win: boolean, l: Level, yarn: number, moves: number, refill = false, dailyPoints?: number) {
    this.reset(win ? 'win' : 'over')
    this.node.graphics.drawRect(-1300, -1400, 3400, 4100, 'rgba(10,42,91,0.70)')
    const n = this.sheet,
      g = n.graphics
    n.pivot(375, 665)
    n.pos(375, 665)
    pic(g, 'panel', 375, 683, 647, 921)
    peek(g, 187, 330)
    this.strings = win ? layer(n) : null
    const daily = dailyPoints != null
    const final = win && (daily || l.id === last)
    button(
      n,
      win
        ? final
          ? daily
            ? 'Daily complete!'
            : 'All 50 woven!'
          : 'Level complete!'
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
    this.heroY = win ? (daily ? 550 : 593) : 520
    this.hero.pos(375, this.heroY)
    const h = this.hero.graphics
    if (win) {
      pic(h, 'halo', 0, 0, 550, 520, 0.6, '#ffd553')
      pic(h, 'toy' + l.id, 0, 0, daily ? 418 : 464)
      if (daily) dailyRewardRow(n, 830, dailyPoints)
    } else {
      pic(h, 'halo', 0, 0, 410, 352, 0.44, '#edacff')
      pic(h, 'toy' + l.id, 0, 0, 372, 372, 0.38)
      crop(h, 'toy' + l.id, -186, -186, 372, 372, 0, 1 - clamp(yarn / l.goal), 1, 1)
      this.tangle = layer(this.hero)
      this.tangle.pos(0, 63)
      this.tangle.scale(1.2, 1.2)
      this.roll(0)
      if (refill) {
        for (let i = -1; i <= 1; i++) pic(g, 'b' + (i + 2), 375 + 43 * i, 816, 41)
      }
    }
    const outOfMoves = !win && !moves
    const actionTitle = win ? (final ? 'Home' : 'Next level') : outOfMoves ? '+5 moves' : 'Revive'
    this.action = button(n, actionTitle, 375, 948, 463, 128, 0, outOfMoves ? 40 : 46, !win)
    if (win) {
      for (const side of [-1, 1]) {
        const x = 375 + side * 209
        const puppet = layer(n)
        puppet.pos(x, 373)
        pic(puppet.graphics, 'ball' + (side < 0 ? 0 : 3), 0, 0, 87)
        this.charms.push(puppet)
      }
    }
    if (!final) text(n, win ? 'Home' : 'Try again', 375, 1047, 35, '#1c5da8')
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
    g.drawRect(-1300, -1400, 3400, 4100, 'rgba(10,42,91,0.70)')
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
    const home = this.mode === 'home',
      win = this.mode === 'win'
    if (home) {
      const quick = reduced || !Config.menu.transitions
      if (tick && this.homeMid === layout.mid && (quick || t - tick >= 360)) return false
      this.homeMid = layout.mid
      const enter = quick ? 1 : back(t / 360)
      const rise = quick ? 0 : 1 - ease(t / 280)
      const slide = quick ? 0 : 1 - ease((t - 45) / 280)
      this.action.y = this.playY + 40 * rise
      this.action.alpha = 1 - 0.44 * rise
      this.shortcuts.y = this.shortcutY + 18 * slide
      this.shortcuts.alpha = 1 - 0.6 * slide
      this.topBar.y = this.barY
      this.hero.y = 281 - layout.mid * 0.34 - 32 * (1 - enter)
      this.hero.scale(0.89 + 0.11 * enter, 0.89 + 0.11 * enter)
      return true
    }
    const zoom = reduced || !Config.menu.transitions ? 1 : 0.68 + 0.32 * back(t / 370)
    this.sheet.scale(zoom, zoom)
    const bob = Math.sin(t * 0.0037) * k
    this.hero.y = this.heroY + bob * 5 - (win ? wave((t - 270) / 435) * 24 * k : 0)
    this.hero.rotation = win ? bob * 5 : Math.sin(t * 0.014) * 5 * Math.exp(-t / 1700) * k - 4
    const pulse = 0.033 * wave((t % 2100) / 700)
    const b = 1 + pulse * k
    this.action.scale(b, b)
    const g = this.sparks.graphics
    g.clear()
    if (win) this.strings.graphics.clear()
    this.charms.forEach((puppet, i) => {
      const hop = wave(((t + 400 * i) % 2300) / 490) * k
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
    })
    if (reduced) return
    if (this.tangle) this.roll(t)
    if (win)
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4,
          mag = 249,
          z = wave(((i * 131 + t) % 1750) / 1750)
        pic(g, 'shine', 375 + Math.sin(a) * mag, this.hero.y + Math.cos(a) * 214, z * 37, 37 * z, z)
      }
  }
}
