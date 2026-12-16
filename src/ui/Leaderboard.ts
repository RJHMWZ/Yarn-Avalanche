import { back, clamp, ease, wave } from '../core/GameConfig'
import { rivals, rankOf } from '../core/Ranking'
import { AudioManager } from '../services/AudioManager'
import { layer, label, pic, crop, formatScore } from './Art'

const ink = '#713a24',
  cream = '#fff9db'
function caption(parent: Laya.Sprite, x: number, y: number, size: number, value = '', color = ink) {
  const t = label(parent, x, y, size, color)
  t.text = value
  if (color === cream) {
    t.stroke = 3
    t.strokeColor = '#69311c'
  }
  return t
}

class Entry {
  node: Laya.Sprite
  private rank: Laya.Text
  private face: Laya.Sprite
  private name: Laya.Text
  private score: Laya.Text
  private glaze: Laya.Sprite
  private stripe: Laya.Sprite
  private avatar = 0
  constructor(parent: Laya.Sprite, player = false, podium = 0) {
    const n = (this.node = layer(parent))
    if (podium) {
      n.pos([0, 375, 182, 568][podium], podium === 1 ? 449 : 489)
      // Keep the fabric pennant and rod, trimming the rectangular stand behind them.
      const key = 'RankingPodium_' + podium
      crop(n.graphics, key, -94, 0, 188, 130, 0, 0, 1, 0.1)
      crop(n.graphics, key, -94, 0, 188, 130, 0.102, 0.1, 0.895, 0.73)
      n.graphics.drawPoly(
        0,
        0,
        [-74, 92, 74, 92, 74, 102, 0, 121, -74, 102],
        ['', '#ffca28', '#aad4e9', '#c28b51'][podium],
        '#69351e',
        3,
      )
      n.graphics.drawPoly(
        0,
        0,
        [-66, 93, 66, 93, 66, 97, 0, 114, -66, 97],
        ['', '#ad2923', '#3066ad', '#508f2a'][podium],
      )
      this.face = layer(n)
      this.face.y = -54
      this.name = caption(n, 0, 31, 26, '', cream)
      const g = n.graphics
      const thread = ['', '#ffcf52', '#c1ebff', '#ffc290'][podium]
      const cloth = ['', '#7c251c', '#183d66', '#29462b'][podium]
      g.drawRoundRect(-83, 53, 166, 54, 17, 17, 17, 17, '#69351e')
      g.drawRoundRect(-83, 50, 166, 53, 17, 17, 17, 17, cloth, thread, 4)
      for (const y of [56, 97]) {
        for (let x = -67; x < 67; x += 12) g.drawLine(x, y, x + 6, y, thread, 2)
      }
      this.score = caption(n, 0, 76, 36, '', podium === 1 ? '#ffdf55' : '#fff1a3')
      this.score.stroke = 3
      this.score.strokeColor = '#49200f'
      this.glaze = layer(n)
      this.glaze.pos(0, 76)
      const mask = new Laya.Sprite()
      mask.graphics.drawRoundRect(-83, -26, 166, 53, 17, 17, 17, 17, '#ffffff')
      this.glaze.mask = mask
      this.stripe = layer(this.glaze)
      const light = this.stripe.graphics
      for (const w of [31, 25, 19, 14, 10, 6]) {
        light.drawPoly(0, 0, [16 - w, -28, 16 + w, -28, w - 16, 28, -16 - w, 28], 'rgba(255,249,200,0.085)')
      }
      light.drawPoly(0, 0, [48, -28, 52, -28, 20, 28, 16, 28], 'rgba(255,255,230,0.21)')
      pic(n.graphics, 'badge' + [0, 3, 2, 1][podium], -60, -28, 54, 55)
      caption(n, -60, -30, 30, String(podium), cream)
    } else {
      const c = player ? cream : ink
      pic(n.graphics, 'tray', 0, 0, 578, 94, 1, player ? '#19ad9c' : undefined)
      this.rank = caption(n, -233, -3, 33, '', c)
      this.face = layer(n)
      this.face.pos(-146, -6)
      this.name = caption(n, -20, -3, 31, '', c)
      this.score = caption(n, 185, -3, 33, '', c)
    }
  }
  sweep(age: number) {
    this.glaze.visible = age >= 0 && age < 740
    if (this.glaze.visible) this.stripe.x = -138 + (276 * age) / 740
  }
  set(rank: number, name: string, score: number, avatar: number) {
    if (this.rank) this.rank.text = String(rank)
    const value = formatScore(score)
    if (!this.rank && this.score.text.length !== value.length) {
      // Arial digits are tabular. A comma occupies half a digit.
      const units = (value.length - Math.floor((value.length - 1) / 4) * 0.5) * 0.56
      this.score.fontSize = Math.min(rank === 1 ? 39 : 36, Math.floor(143 / units))
    }
    this.score.text = value
    this.name.text = name
    if (avatar !== this.avatar) {
      this.avatar = avatar
      const g = this.face.graphics
      g.clear()
      pic(g, 'toy' + avatar, 0, 0, this.rank ? 78 : 120)
    }
  }
}

export class Leaderboard {
  private sheet: Laya.Sprite
  private title: Laya.Text
  private milestone: number
  private earned: Laya.Text
  private gainBadge: Laya.Sprite
  private arrow: Laya.Sprite
  private goldTips: Laya.Sprite[] = []
  private highlight: Laya.Sprite
  private highlightText: Laya.Text
  private sheen: Laya.Sprite
  private gain: Laya.Text
  private rows: Entry[] = []
  private podium: Entry[] = []
  private player: Entry
  private sparks: Laya.Sprite
  private lastRank: number
  private lastTick = 0
  private start: number
  private end: number
  private landed = false
  constructor(
    parent: Laya.Sprite,
    private before: number,
    private points: number,
    private avatar: number,
    private audio: AudioManager,
  ) {
    this.start = this.lastRank = rankOf(before)
    this.end = rankOf(before + points)
    parent.graphics.drawRect(-1300, -1400, 3400, 4100, 'rgba(28,20,46,0.69)')
    const n = (this.sheet = layer(parent))
    n.pivot(375, 667)
    n.pos(375, 667)
    const g = n.graphics
    pic(g, 'panel', 375, 679, 710, 1168)
    pic(g, 'patch0', 375, 133, 564, 129)
    pic(g, 'Icon_Trophy_Gold_l', 168, 129, 91, 67)
    this.title = caption(n, 413, 127, 50, 'Local ranking', cream)
    this.milestone = [1, 3, 10, 50, 100, 500].find((place) => this.start > place && this.end <= place)
    pic(g, 'star', 163, 259, 66)
    this.earned = caption(n, 311, 259, points >= 10000 ? 48 : 56, '', '#a4471d')
    for (let i = -2; i <= 2; i++) {
      g.drawLine(461, 255 + 12 * i, 461, 262 + 12 * i, '#cd9c69', 3)
    }
    this.gainBadge = layer(n)
    this.gainBadge.pos(565, 259)
    this.arrow = layer(this.gainBadge)
    const chevron = (parent: Laya.Sprite, y: number, color: string, width = 11) => {
      const g = parent.graphics
      g.drawLine(-18, y + 6, 0, y - 7, color, width)
      g.drawLine(0, y - 7, 18, y + 6, color, width)
      for (const x of [-18, 0, 18]) g.drawCircle(x, y + (x ? 6 : -7), width / 2, color)
    }
    this.gain = caption(this.gainBadge, 28, 0, 56, '', '#ffda43')
    this.gain.stroke = 4
    this.gain.strokeColor = '#914512'
    // Keep the moving highlight within the glyphs and chevrons.
    const surface = layer(this.gainBadge)
    const mark = layer(surface)
    for (const y of [11, -11]) {
      chevron(this.arrow, y + 1, '#ab491a', 15)
      chevron(this.arrow, y, '#f34730')
      const gold = layer(this.arrow)
      chevron(gold, y, '#ffcf27')
      this.goldTips.push(gold)
      chevron(mark, y, '#fffbd2')
    }
    mark.pos(-39, 0)
    this.highlightText = caption(surface, 28, 0, 56, '', '#fffbd2')
    this.sheen = new Laya.Sprite()
    surface.mask = this.sheen
    this.highlight = surface
    for (const width of [40, 31, 23, 16, 10, 5]) {
      this.sheen.graphics.drawPoly(
        0,
        0,
        [25 - width, -48, 25 + width, -48, width - 25, 48, -width - 25, 48],
        'rgba(255,251,202,0.09)',
      )
    }
    for (const i of [1, 2, 3]) this.podium.push(new Entry(n, false, i))
    for (let i = 0; i < 7; i++) this.rows.push(new Entry(n))
    this.player = new Entry(n, true)
    pic(g, 'patch0', 375, 1134, 432, 118)
    caption(n, 375, 1128, 44, 'Continue', cream)
    this.sparks = layer(n)
    this.draw(0)
  }
  closeAt(x: number, y: number) {
    return Math.abs(x - 375) < 222 && Math.abs(y - 1134) < 65
  }
  draw(t: number) {
    const bounce = wave((t - 1890) / 370)
    const sweep = ((t - 2600) % 2800) / 860
    this.highlight.visible = this.sheen.visible = this.start > this.end && sweep >= 0 && sweep < 1
    if (this.sheen.visible) this.sheen.x = 350 * sweep - 175
    this.arrow.pos(-39, -5 * bounce)
    // The lower chevron lights first, then the upper one takes over.
    const glow = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1500)
    this.goldTips[0].alpha = glow
    this.goldTips[1].alpha = 1 - glow
    // Sweep from left to right, including after the ranking has settled.
    const pass = (t - 460) % 3600
    this.podium[1].sweep(pass)
    this.podium[0].sweep(pass - 480)
    this.podium[2].sweep(pass - 960)
    if (t > 3100 && this.landed) {
      this.sparks.graphics.clear()
      return
    }
    const zoom = 0.66 + 0.34 * back(t / 370)
    this.sheet.scale(zoom, zoom)
    const spin = clamp((t - 480) / 1410)
    const p = 1 - (1 - spin) ** 3 * (1 + 3 * spin)
    const score = this.before + Math.round(this.points * p)
    const rank = rankOf(score)
    const diff = this.start - rank
    this.earned.text = '+' + formatScore(Math.round(this.points * ease((t - 175) / 610)))
    this.arrow.visible = diff > 0
    if (this.milestone && spin === 1) {
      const prominence =
        this.milestone === 1
          ? 1
          : this.milestone <= 3
            ? 0.85
            : this.milestone <= 10
              ? 0.7
              : this.milestone <= 50
                ? 0.55
                : 0.4
      this.title.scale(1 + 0.13 * bounce * prominence, 1 + 0.13 * bounce * prominence)
      this.title.color = this.milestone <= 3 ? '#ffe979' : '#fff9db'
    }
    this.gain.x = diff ? 28 : 0
    this.gain.text = diff ? String(diff) : '#' + rank
    this.gain.fontSize = diff ? (diff >= 100 ? 48 : 56) : 44
    this.highlightText.text = this.gain.text
    this.highlightText.fontSize = this.gain.fontSize
    if (rank !== this.lastRank && t - this.lastTick >= 95) {
      this.lastRank = rank
      this.lastTick = t
      this.audio.play('Snap')
    }
    if (!this.landed && spin === 1) {
      this.landed = true
      this.audio.play(diff ? 'Stars3' : 'Stars1')
      if (this.milestone) this.title.text = this.milestone === 1 ? 'No. 1!' : 'Top ' + this.milestone + '!'
    }
    // Follow actual score thresholds even when a single win crosses dozens of rows.
    const lower = rivals[rank - 1]?.score || 0
    const upper = rivals[rank - 2]?.score
    const fraction = upper ? (score - lower) / (upper - lower) : 0
    const pos = rank === this.end ? rank : rank - fraction * clamp(spin * 10)
    const first = clamp(pos - 1 - (this.end === this.start ? 0 : 2 * (1 - p)), 4, rivals.length - 2)
    // Move the camera up the list and slide each overtaken row into the gap.
    const base = Math.floor(first) - 3
    this.rows.forEach((row, j) => {
      const i = base + j
      const slot = i + 1 + clamp(i + 2 - pos) - first
      const rival = rivals[i]
      const place = i + 1 + Number(i + 1 >= rank)
      row.node.visible = !!rival && slot > -0.5 && slot < 3.5 && place > 3
      if (!row.node.visible) return
      row.node.pos(375, 690 + slot * 101)
      row.node.alpha = clamp(Math.min(slot + 0.5, 3.5 - slot) * 2)
      row.set(place, rival.name, rival.score, rival.avatar)
    })
    this.podium.forEach((pod, i) => {
      const place = i + 1
      const r = rivals[i - Number(place > rank)]
      if (place === rank) pod.set(rank, 'You', score, this.avatar)
      else pod.set(place, r.name, r.score, r.avatar)
      const z = place === rank ? 1 + 0.09 * bounce : 1
      pod.node.scale(z, z)
    })
    const hero = this.player.node
    hero.visible = rank > 3
    const lift = this.end === this.start ? 0 : wave(spin)
    const y = 690 + Math.max(0, pos - first) * 101 - 9 * bounce
    hero.pos(375, y)
    hero.scale(1 + 0.07 * lift + 0.055 * bounce, 1 + 0.08 * lift + 0.055 * bounce)
    this.player.set(rank, 'You', score, this.avatar)
    const g = this.sparks.graphics
    g.clear()
    if (this.milestone && bounce > 0) {
      const count = this.milestone <= 3 ? 5 : this.milestone <= 10 ? 4 : this.milestone <= 50 ? 3 : 2
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * (i + 0.5)) / count
        pic(g, 'star', 375 + 210 * Math.cos(a), 115 - 84 * Math.sin(a) * bounce, 46 * bounce)
      }
    }
    const cx = rank > 3 ? 375 : this.podium[rank - 1].node.x
    const cy = rank > 3 ? y : this.podium[rank - 1].node.y - 54
    for (let i = 0; i < 12; i++) {
      const u = (i * 0.237 + t / 440) % 1
      pic(g, 'shine', cx + (i % 2 ? 1 : -1) * (rank > 3 ? 304 : 65), cy - 56 + u * 132, 32 * wave(u) * lift)
    }
    if (lift > 0 && rank > 3)
      for (const x of [52, 698]) {
        for (let i = 0; i < 3; i++) {
          const u = (t / 520 + i / 3) % 1
          g.save()
          g.alpha(wave(u) * lift)
          g.drawPoly(
            x,
            y + 72 - 165 * u,
            [-19, 9, 0, -10, 19, 9, 19, 22, 0, 5, -19, 22],
            '#ffe04f',
            '#b75b16',
            3,
          )
          g.restore()
        }
      }
    const f = clamp((t - 1890) / 1150)
    if (f > 0 && f < 1)
      for (let i = 0; i < 52; i++) {
        const a = i * 2.4,
          r = (122 + (i % 9) * 34) * ease(f)
        const x = cx + r * Math.cos(a),
          py = cy + r * Math.sin(a) - 260 * f + 475 * f * f
        const d = (i % 4 === 0 ? 48 : 23) * wave(f * 0.83 + 0.17)
        pic(
          g,
          i % 4 === 0 ? 'star' : i % 3 ? 'ball' + (i % 6) : 'shine',
          x,
          py,
          d,
          d * (0.7 + 0.3 * Math.cos(a + f * 17)),
          1 - f * f,
        )
      }
  }
}
