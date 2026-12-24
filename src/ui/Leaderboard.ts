import { back, clamp, wave } from '../core/GameConfig'
import { rivals, rankOf } from '../core/Ranking'
import { PlayerProfile, fitName } from '../core/PlayerProfile'
import { drawAvatar } from './Avatar'
import { AudioManager } from '../services/AudioManager'
import { G, layer, label, pic, formatScore, layout } from './Art'

const gold = '#ffdf55',
  white = '#fff9ea',
  dark = '#17386d'
const centers = [375, 149, 601]
const feet = [348, 370, 370]
const bannerY = 618,
  rowY = 761,
  pitch = 78,
  continueY = 1184,
  launch = 520,
  takeoff = 1520,
  landing = 2110

function caption(
  parent: Laya.Sprite,
  x: number,
  y: number,
  size: number,
  value: string,
  color = white,
  edge = 0,
) {
  const t = label(parent, x, y, size, color)
  t.text = value
  if (edge) {
    t.stroke = edge
    t.strokeColor = dark
  }
  return t
}
function arrows(g: G, x: number, y: number, color: string) {
  for (const dy of [0, 15]) g.drawPoly(x, y + dy, [-18, 1, 0, -12, 18, 1, 18, 12, 0, -1, -18, 12], color)
}

class Entry {
  node: Laya.Sprite
  face: Laya.Sprite
  private rank: Laya.Text
  private name: Laya.Text
  private score: Laya.Text
  private avatar: number | PlayerProfile = 0
  private lastPlace = 0
  private lastScore = -1
  private chevrons: Laya.Sprite
  private glaze: Laya.Sprite
  private stripe: Laya.Sprite
  private crown: Laya.Sprite
  constructor(
    parent: Laya.Sprite,
    private place = 0,
    player = false,
  ) {
    const n = (this.node = layer(parent))
    const g = n.graphics
    if (!place) {
      const color = player ? '#103656' : white
      pic(g, player ? 'youRow' : 'rankRow', 0, 0, player ? 662 : 638, player ? 90 : 75)
      this.rank = caption(n, -244, 0, 32, '', color)
      this.face = layer(n)
      this.face.pos(-147, -2)
      this.name = caption(n, -22, 0, player ? 36 : 30, '', color)
      this.score = caption(n, 178, 0, 32, '', color)
      if (player) {
        this.chevrons = layer(n)
        arrows(this.chevrons.graphics, 279, -8, '#005f60')
      }
      return
    }
    const first = place === 1
    const w = first ? 240 : 209,
      h = first ? 209 : 158
    const y = feet[place - 1]
    pic(g, 'halo', 0, y - 68, w * 1.5, 320, 0.88, first ? '#ffdb45' : place === 2 ? '#54eaff' : '#ff9358')
    pic(g, 'drum' + place, 0, 431, w, h)
    this.face = layer(n)
    if (first) {
      this.crown = layer(n)
      pic(this.crown.graphics, 'crown', 0, 0, 90, 60)
    }
    const num = 431 - (h * 34) / 152
    caption(n, 0, num, first ? 43 : 36, String(place), dark)
    this.name = caption(n, 0, num + (first ? 53 : 39), first ? 31 : 27, '')
    this.score = caption(n, 0, num + (first ? 92 : 73), first ? 39 : 34, '', first ? gold : white)
    const glaze = (this.glaze = layer(n))
    const mask = new Laya.Sprite()
    mask.graphics.drawRoundRect(-w * 0.43, num + h * 0.16, w * 0.86, h * 0.36, 10, 10, 10, 10, 'white')
    glaze.mask = mask
    this.stripe = layer(glaze)
    this.stripe.graphics.drawPoly(0, num, [-52, 130, -11, 130, 44, 14, 3, 14], 'rgba(255,255,224,0.28)')
  }
  climb(t: number, lift: number, rising: boolean) {
    this.chevrons.visible = rising
    this.chevrons.y = -6 * Math.sin(t * 0.009)
    this.face.y = -2 - 10 * lift
    this.face.rotation = -12 * lift
    this.face.scale(1 + lift * 0.39, 1 + lift * 0.39)
  }
  set(rank: number, name: string, score: number, avatar: number | PlayerProfile) {
    if (
      this.lastPlace === rank &&
      this.lastScore === score &&
      this.avatar === avatar &&
      this.name.text === name
    )
      return
    this.lastPlace = rank
    this.lastScore = score
    if (this.rank) this.rank.text = String(rank)
    this.name.text = name
    const font = this.place === 1 ? 31 : this.place ? 27 : 30
    this.name.fontSize = fitName(
      name,
      this.place ? 170 : 151,
      typeof avatar === 'number' ? font : this.place ? font : 36,
    )
    this.score.text = formatScore(score)
    const available = this.place === 1 ? 191 : this.place ? 167 : 145
    this.score.fontSize = Math.min(
      this.place === 1 ? 39 : this.place ? 34 : 32,
      Math.floor(available / (this.score.text.length * 0.56)),
    )
    if (avatar !== this.avatar) {
      this.avatar = avatar
      this.face.graphics.clear()
      if (typeof avatar === 'number')
        pic(this.face.graphics, 'toy' + avatar, 0, 0, this.place === 1 ? 211 : this.place ? 169 : 71)
      else drawAvatar(this.face.graphics, avatar, 0, 0, this.place === 1 ? 186 : this.place ? 148 : 64)
    }
  }
  pose(t: number, reduced: boolean, celebrate: number) {
    const i = this.place - 1
    const entrance = reduced ? 1 : back((t - [290, 160, 30][i]) / 420)
    const beat = reduced ? 0 : wave(((t + 540 * i) % 2460) / 570)
    const y = feet[i] - (i ? 73 : 94) - beat * 17 - celebrate * 24
    this.node.pos(centers[i], (1 - entrance) * 110)
    this.node.alpha = clamp(entrance)
    this.face.y = y
    this.face.rotation = reduced ? 0 : 4 * Math.sin(t * 0.003 + i * 2) * beat
    this.face.scale(1 + celebrate * 0.1 - beat * 0.04, 1 + beat * 0.055 + celebrate * 0.12)
    if (this.crown) {
      this.crown.y = y - 100
      this.crown.rotation = reduced ? 0 : -9 + 6 * Math.sin(t * 0.003)
    }
    const age = ((t - 510) % 3450) - [470, 0, 940][i]
    this.glaze.visible = !reduced && age >= 0 && age < 730
    if (this.glaze.visible) this.stripe.x = -155 + (310 * age) / 730
  }
}

// Wing hinges, counter and trim have separate pivots. Only rebuild the glyphs
// when a real rank threshold has been crossed.
class RankBanner {
  node: Laya.Sprite
  count = -1
  private wings: Laya.Sprite[] = []
  private trim: Laya.Sprite
  private digits: Laya.Sprite
  private word: Laya.Sprite
  private sheen: Laya.Sprite
  constructor(
    parent: Laya.Sprite,
    private rising: boolean,
    private currentRank = 0,
  ) {
    const n = (this.node = layer(parent))
    pic(n.graphics, 'halo', 0, 0, 835, 203, 0.84, '#ffb640')
    for (const side of [-1, 1]) {
      const wing = layer(n)
      wing.pos(202 * side, 2)
      pic(wing.graphics, 'wing', 76, -12, 164, 120)
      this.wings.push(wing)
    }
    const sash = layer(n).graphics
    for (const side of [-1, 1]) {
      sash.save()
      sash.scale(side, 1)
      pic(sash, 'sash', 130, 0, 261, 144)
      sash.restore()
    }
    this.trim = layer(n)
    this.word = layer(n)
    if (currentRank) caption(this.word, 0, -4, 54, 'Rank ' + formatScore(currentRank), gold, 5)
    this.digits = layer(n)
    this.sheen = layer(n)
    pic(this.sheen.graphics, 'shine', 0, 0, 51)
  }
  private write(count: number) {
    this.count = count
    const g = this.digits.graphics
    const w = this.word.graphics
    g.clear()
    w.clear()
    if (this.currentRank) return
    if (!this.rising) return pic(w, 'champion', 0, -2, 366, 94)
    if (!count) return pic(w, 'rankUp', 0, -2, 314, 105)
    const chars = String(count)
    const step = chars.length > 2 ? 51 : 65
    const width = count === 1 ? 209 : chars.length > 2 ? 188 : 212
    const center = (step * chars.length + 10) / 2
    pic(w, count === 1 ? 'place' : 'places', center, 1, width, 80)
    this.digits.x = -(width + 10) / 2
    for (let i = 0; i < chars.length; i++)
      pic(g, 'digit' + chars[i], (i - (chars.length - 1) / 2) * step, -3, step * 1.27, 119)
  }
  draw(t: number, count: number, lift: number, tick: number, moving: boolean) {
    if (count !== this.count) this.write(count)
    const hit = moving ? wave((t - landing) / 345) : 0
    const enter = moving ? back((t - 190) / 375) : 1
    const charge = moving && this.rising ? wave((t - landing + 160) / 160) : 0
    const scale = enter * (1 + 0.069 * hit - 0.04 * charge)
    this.node.pos(375, bannerY + (1 - enter) * 35 + 6 * charge)
    this.node.scale(scale, scale + 0.06 * hit - 0.08 * charge)
    this.node.visible = enter > 0
    this.digits.scale(1 + tick * 0.06, 1 + tick * 0.13 + hit * 0.06)
    this.digits.y = -5 * tick
    const flap = moving ? Math.sin(t * 0.005) * 5 + lift * Math.sin(t * 0.021) * 13 : 0
    const g = this.trim.graphics
    g.clear()
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const wing = this.wings[i]
      wing.scale(side * (1 + hit * 0.13), 1)
      wing.rotation = side * (flap - 13 * hit)
      const x = side * 211
      if (this.rising) {
        for (let j = 0; j < 2; j++) {
          const beat = moving ? wave(((t + j * 145) % 730) / 490) : 0
          const y = 13 - j * 26 - 8 * beat
          pic(g, 'chevron', x, y, 58, 39, 0.84 + beat * 0.16)
        }
      } else pic(g, 'star', x, 0, 49)
    }
    const pass = ((t - 2310) % 2600) / 760
    this.sheen.visible = moving && pass >= 0 && pass <= 1
    this.sheen.pos(404 * pass - 202, -34 - 13 * wave(pass))
  }
}

export class Leaderboard {
  private backdrop: Laya.Sprite
  private beams: Laya.Sprite
  private podium: Entry[] = []
  private rows: Entry[] = []
  private player: Entry
  private sparks: Laya.Sprite
  private banner: RankBanner
  private wake: Laya.Sprite
  private jumper: Laya.Sprite
  private start: number
  private end: number
  private lastRank: number
  private lastTick = -1000
  private halfway = false
  private landed = false
  constructor(
    parent: Laya.Sprite,
    private before: number,
    private points: number,
    private profile: PlayerProfile,
    private audio: AudioManager,
    private reduced = false,
    private quality = 2,
    private haptics = true,
    readonly fromHome = false,
  ) {
    this.start = this.lastRank = rankOf(before)
    this.end = rankOf(before + points)
    parent.graphics.drawRect(-1500, -1500, 3750, 4400, '#163e85')
    this.backdrop = layer(parent)
    this.resize()
    const n = layer(parent)
    const g = n.graphics
    this.beams = layer(n)
    caption(n, 375, 77, 56, 'Leaderboard', dark, 8)
    caption(n, 375, 70, 56, 'Leaderboard', white, 7)
    for (const side of [-1, 1]) {
      pic(g, 'star', 375 + side * 229, 71, 47)
      pic(g, 'shine', 375 + side * 272, 49, 28)
    }
    for (const place of [1, 2, 3]) this.podium.push(new Entry(n, place))
    for (let i = 0; i < 8; i++) this.rows.push(new Entry(n))
    this.wake = layer(n)
    this.player = new Entry(n, 0, true)
    const showRank = fromHome && this.start === this.end && this.end !== 1
    this.banner = new RankBanner(n, this.start > this.end, showRank ? this.end : 0)
    pic(g, 'patch0', 375, continueY, 456, 122)
    caption(n, 375, continueY - 6, 46, fromHome ? 'Close' : 'Continue', '#123f63')
    this.jumper = layer(n)
    pic(this.jumper.graphics, 'halo', 0, 0, 250, 250, 1, '#ffcf39')
    drawAvatar(this.jumper.graphics, profile, 0, 0, 155)
    this.sparks = layer(n)
    this.draw(0)
  }
  resize() {
    const bg = this.backdrop.graphics
    bg.clear()
    const extra = Math.max(0, layout.mid)
    pic(bg, 'stage', 375, 268 - extra / 2, 750, 560 + extra)
    for (const side of [-1, 1]) {
      pic(bg, 'halo', 375 + side * 284, 1320 + extra, 740, 570, 0.6, '#359eff')
      for (let j = 0; j < 12; j++) {
        const x = 375 + side * (37 + j * 31)
        const y = 1320 + extra - ((j * 73) % 95)
        pic(bg, j % 4 ? 'shine' : 'star', x, y, j % 4 ? 18 : 34, undefined, 0.45)
      }
    }
  }
  closeAt(x: number, y: number) {
    return Math.abs(x - 375) < 222 && Math.abs(y - continueY) < 65
  }
  draw(t: number) {
    // Open directly on the settled standings, retaining the idle stage animation.
    if (this.fromHome) t += landing + 1500
    const moving = !this.reduced
    const rise = this.start - this.end
    const promote = rise > 0 && this.end <= 3
    const spin = moving ? clamp((t - launch) / ((promote ? takeoff : landing) - launch)) : 1
    const jump = promote && moving ? clamp((t - takeoff) / (landing - takeoff)) : 1
    const bounce = moving ? wave((t - landing) / 450) : 0
    const lift = rise && moving && this.start > 3 ? clamp(spin * 5) * clamp((1 - spin) * 6) : 0
    // Hold the final podium change until the avatar arrives. Scores still determine every pass.
    const target = promote ? Math.max(this.before, rivals[2].score - 1) : this.before + this.points
    // Accelerate through the field, braking only for the final few places.
    const p = spin * spin * (1.45 - 0.45 * spin)
    const score =
      this.before +
      Math.round((target - this.before) * p) +
      (jump === 1 ? this.before + this.points - target : 0)
    const rank = rankOf(score)
    const diff = this.start - rank
    if (rank !== this.lastRank && t - this.lastTick >= 156 - 84 * spin && moving && t < landing) {
      this.lastRank = rank
      this.lastTick = t
      this.audio.play('Rank' + Math.min(4, Math.floor(spin * 5)))
    }
    if (!this.halfway && moving && rise && diff >= rise / 2 && t < landing) {
      this.halfway = true
      this.audio.play('Stars2')
    }
    if (!this.fromHome && !this.landed && t >= landing) {
      this.landed = true
      this.lastRank = rank
      this.audio.play(diff ? 'Stars3' : 'Stars1')
      if (diff && moving && this.haptics) this.audio.haptic('light')
    }
    const tick = moving ? wave((t - this.lastTick) / 126) : 0
    this.banner.draw(t, diff, lift, tick, moving)
    this.stageLights(t)
    this.podium.forEach((pod, i) => {
      const place = i + 1
      const r = rivals[i - Number(place > rank)]
      if (place === rank) pod.set(place, this.profile.name, score, this.profile)
      else pod.set(place, r.name, r.score, r.avatar)
      pod.pose(t, this.reduced, place === rank ? bounce : 0)
      pod.face.visible = !(jump > 0 && jump < 1 && place === rank)
    })
    // Scroll a window of five places. The passed rival drops into the player's vacated slot.
    const lower = rivals[rank - 1]?.score || 0
    const upper = rivals[rank - 2]?.score
    const fraction = upper ? (score - lower) / (upper - lower) : 0
    const pos = rank - (spin < 1 && rise ? fraction * clamp(spin * 10) * clamp((1 - spin) * 8) : 0)
    const surge = Math.min(1, spin * 3.4)
    const progress = 0.34 * (1 - (1 - surge) ** 3) + 0.66 * p
    const first = clamp(pos - 1 - (rise ? 3 * (1 - progress) : 0), 4, rivals.length - 3)
    const base = Math.floor(first) - 3
    this.rows.forEach((row, j) => {
      const i = base + j
      const slot = i + 1 + clamp(i + 2 - pos) - first
      const r = rivals[i]
      const place = i + 1 + Number(i + 1 >= rank)
      row.node.visible = !!r && slot > -0.48 && slot < 4.48 && place > 3
      if (!row.node.visible) return
      row.node.pos(375, rowY + slot * pitch)
      const distance = (slot + first - pos) * (place < rank ? -1 : 1)
      const clearance = rank <= 3 ? 1 : clamp((distance - 0.62) * 3)
      row.node.alpha = clearance * clamp(Math.min(slot + 0.48, 4.48 - slot) * 2.2) * (1 - 0.38 * lift)
      row.node.scale(1 - lift * 0.07, 1 - lift * 0.12)
      row.set(place, r.name, r.score, r.avatar)
    })
    const hero = this.player.node
    hero.visible = rank > 3
    const y = rowY + Math.max(0, pos - first) * pitch
    const crouch = moving && rise ? wave((t - launch + 190) / 190) : 0
    hero.pos(375, y + 10 * crouch - 9 * tick - 10 * bounce)
    hero.scale(1 + 0.055 * lift + 0.05 * bounce, 1 + 0.14 * lift + 0.09 * bounce - 0.2 * crouch)
    hero.alpha = jump < 1 ? clamp(1 - 5 * jump) : 1
    if (hero.visible) {
      this.player.set(rank, this.profile.name, score, this.profile)
      this.player.climb(moving ? t : 0, lift, !!rise)
    }
    this.jumper.visible = jump > 0 && jump < 1
    this.wake.graphics.clear()
    if (this.jumper.visible) this.leap(rank, y, jump)
    this.effects(t, hero.visible ? lift : 0, hero.y, !!rise)
  }
  private leap(rank: number, y: number, jump: number) {
    const podium = rank <= 3
    const from = podium ? centers[rank - 1] : 228
    const startY = podium ? feet[rank - 1] - 75 : y
    const to = centers[this.end - 1]
    const trail = this.wake.graphics
    pic(trail, 'halo', to, feet[this.end - 1] - 80, 325, 343, wave(jump), '#ffbf36')
    // Swing around the left wing so the counter remains readable during takeoff.
    for (let i = 4 + this.quality * 2; i >= 0; i--) {
      const p = jump - i * 0.032
      if (p < 0) continue
      const u = clamp((p - 0.29) / 0.71)
      const x = podium
        ? from + (to - from) * p + 90 * wave(p)
        : from - 146 * wave(p / 0.49) + (to - from) * u * u * (3 - 2 * u)
      const py = startY + (feet[this.end - 1] - 90 - startY) * p - (podium ? 72 : 100) * wave(p)
      if (i) {
        const s = (57 - i * 5) * wave(jump)
        pic(trail, 'halo', x, py, s * 3.5, s * 3.5, 0.85, '#ffae24')
        pic(trail, i % 2 ? 'shine' : 'star', x, py, s)
      } else this.jumper.pos(x, py)
    }
    const scale = (podium ? 1 : 0.44 + 0.56 * jump) + 0.32 * wave(jump)
    this.jumper.scale(scale, scale)
    this.jumper.rotation = wave(jump) * -24
  }
  private stageLights(t: number) {
    const g = this.beams.graphics
    g.clear()
    if (this.reduced) return
    for (const side of [-1, 1]) {
      const x = 375 + side * 304
      const target = 375 + side * 168 * Math.sin(t * 0.0018)
      g.drawPoly(0, 0, [x - 8, 0, x + 8, 0, target + 96, 473, target - 96, 473], 'rgba(255,244,186,0.105)')
      pic(g, 'halo', target, 425, 245, 112, 0.55, '#fecbff')
    }
  }
  // Accelerating streaks on the scrolling list, drawn under the player's name.
  private thrust(g: G, t: number, lift: number, y: number) {
    const clock = (t - launch) * 0.001
    const speed = clock * (1.6 + clock)
    const count = 4 + this.quality * 3
    pic(g, 'halo', 375, y, 936, 249, lift * 0.95, '#36fff4')
    for (const side of [-1, 1]) {
      for (let j = 0; j < count; j++) {
        const u = (speed + j * 0.381 + side * 0.1 + 1) % 1
        const x = 375 + side * (334 + (j % 3) * 13 - (j % 2) * 81)
        const py = 679 + 453 * u
        const a = wave(u) * lift
        pic(g, 'halo', x, py, 16, 275, a * 0.62, j % 2 ? '#64fff9' : '#ff62c4')
        pic(g, 'shine', x, py, j % 2 ? 8 : 13, 170 * a, a)
      }
      // Twin streams of light turn into stars as they fall behind the card.
      const x = 375 + side * 268
      const length = Math.min(184, 1110 - y) * lift
      pic(g, 'halo', x, y + 39, 165, length * 2, lift, '#13fffc')
      for (let j = 0; j < 3; j++) {
        const u = (speed * 1.45 + j / 3) % 1
        const px = x + side * Math.sin(j * 7 + 4 * u) * 39
        const py = y + 36 + length * u
        const s = lift * (1 - u) * 45
        pic(g, 'shine', px, py, s * 0.86, s * 3)
        pic(g, 'star', px, py, s)
      }
    }
  }
  private effects(t: number, lift: number, y: number, rise: boolean) {
    const g = this.sparks.graphics
    const trail = this.wake.graphics
    g.clear()
    if (this.reduced) return
    if (lift > 0) this.thrust(trail, t, lift, y)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4
      const s = 31 * wave(((t + i * 177) % 1600) / 1600)
      pic(g, 'shine', 375 + Math.sin(a) * 312, 211 + Math.cos(a) * 113, s)
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.00088 + i / 3) % 1
        const x = 375 + side * (282 + 43 * u)
        const s = (22 + 21 * lift) * wave(u) * clamp((t - 440) / 300)
        pic(g, 'shine', x, bannerY + 51 - u * 127, s)
      }
    }
    if (lift) {
      for (const side of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const p = (t * 0.0028 + j / 3) % 1
          pic(g, 'chevron', 375 + side * 334, y + 68 - 172 * p, 49 * lift, 34 * lift, wave(p))
        }
    }
    if (!rise || t < landing || t > landing + 1450) return
    // The impact originates at the player's actual destination.
    const u = clamp((t - landing) / 560)
    if (u < 1) {
      const top = this.end <= 3
      const cx = top ? centers[this.end - 1] : 375
      const cy = top ? feet[this.end - 1] - 79 : y
      const count = 12 + this.quality * 6
      const reach = 1 - (1 - u) ** 3
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count
        const r = (i % 2 ? 0.72 : 1) * reach
        const px = cx + (top ? 189 : 413) * Math.cos(a) * r
        const py = cy + (top ? 158 : 138) * Math.sin(a) * r
        const size = (i % 3 ? 26 : 50) * wave(u)
        pic(trail, 'halo', px, py, size * 3, size * 3, 0.88, '#ffdb46')
        pic(trail, i % 3 ? 'shine' : 'star', px, py, size)
      }
    }
    const count = 16 + this.quality * 10
    for (let i = 0; i < count; i++) {
      const u = (t - landing - (i % 5) * 43) / 1250
      if (u <= 0 || u >= 1) continue
      const side = i % 2 ? 1 : -1
      const x = 375 + side * (347 - u * (60 + ((i * 97) % 195)))
      const py = 645 + 380 * u - (345 + ((i * 73) % 365)) * wave(u)
      const size = (i % 3 ? 23 : 37) * wave(u)
      pic(
        g,
        i % 3 ? 'ball' + ((i + Math.floor(i / 3)) % 6) : 'star',
        x,
        py,
        size,
        size * (0.35 + 0.65 * Math.abs(Math.cos(20 * u + i))),
        (py > 540 && py < 690 && Math.abs(x - 375) < 201) || (py > 404 && py < 506) ? 0.15 : 1,
      )
    }
  }
}
