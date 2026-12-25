import { DailyProgress, dailyLevel, dailyReward, dayMs, localDay } from '../core/Daily'
import { rules } from '../core/Levels'
import { label, layer, pic } from './Art'
import { dailyRewardRow, dismiss, ink, sheet, showSheet } from './Menu'

const months = 'January February March April May June July August September October November December'.split(
  ' ',
)
const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const startY = 1085

export class DailyChallenge {
  private panel: Laya.Sprite
  private content: Laya.Sprite
  private age = 0
  private check = 0
  day = localDay()
  constructor(
    parent: Laya.Sprite,
    private progress: DailyProgress,
    private reduced: boolean,
  ) {
    this.panel = sheet(parent, 'Daily Challenge', 464)
    this.paint()
    this.draw(0)
  }
  private paint() {
    this.content?.destroy()
    const n = (this.content = layer(this.panel))
    const g = n.graphics
    const date = new Date(this.day * dayMs)
    const level = rules(dailyLevel(this.day))
    const completed = this.progress.dailyClears[this.day]
    label(n, 375, 256, 36, ink).text = months[date.getUTCMonth()] + ' ' + date.getUTCDate()
    const monday = this.day - ((date.getUTCDay() + 6) % 7)
    for (const [i, day] of days.entries()) {
      const x = 375 + (i - 3) * 78
      const today = monday + i === this.day
      const done = this.progress.dailyClears[monday + i]
      const y = 335
      g.drawCircle(x, y + 3, 31, today ? '#b46916' : '#cabd9f')
      g.drawCircle(
        x,
        y,
        30,
        today ? '#ffc536' : done ? '#219476' : '#fffdf6',
        today ? '#d48412' : done ? '#18715a' : '#dfd3ba',
        2,
      )
      if (done) g.drawLines(x, y, [-13, 0, -3, 10, 14, -10], today ? ink : '#fffdf6', 6)
      else label(n, x, y, 27, today ? ink : '#708291', 58).text = day
      if (today) g.drawPoly(x, 387, [-9, 0, 0, -10, 9, 0], '#e89619')
    }
    for (let x = 106; x < 648; x += 22) g.drawLine(x, 407, x + 11, 407, '#ddaf67', 2)
    pic(g, 'halo', 375, 577, 460, 384, 0.6, '#ffd362')
    pic(g, 'toy' + level.id, 375, 577, 326)
    for (const [x, y, size] of [
      [170, 540, 40],
      [585, 618, 42],
      [541, 472, 22],
      [194, 674, 27],
    ])
      pic(g, 'shine', x, y, size)
    label(n, 375, 765, 45, ink).text = completed ? 'Completed!' : level.name
    g.drawRoundRect(121, 815, 508, 78, 39, 39, 39, 39, '#ffecc2')
    g.drawLine(378, 833, 378, 875, '#e6bd76', 3)
    pic(g, 'ball0', 171, 854, 46)
    label(n, 274, 854, 31, ink, 175).text = level.goal + ' yarn'
    label(n, 501, 854, 31, ink, 218).text = level.moves + ' moves'
    dailyRewardRow(n, 960, dailyReward(this.progress, this.day), true)
    pic(g, 'patch0', 375, startY, 425, 122)
    label(n, 375, startY - 6, 44, ink).text = completed ? 'Play again' : 'Play'
  }
  private refresh() {
    const now = localDay()
    if (now === this.day) return false
    this.day = now
    this.paint()
    return true
  }
  tap(x: number, y: number) {
    if (dismiss(x, y)) return 'close'
    if (this.refresh()) return null
    return Math.abs(x - 375) < 218 && Math.abs(y - startY) < 64 ? 'play' : null
  }
  draw(dt: number) {
    this.check += dt
    if (this.check >= 1000) {
      this.check = 0
      if (this.refresh()) return true
    }
    if (dt && this.age >= 245) return false
    this.age += dt
    showSheet(this.panel, this.age, this.reduced)
    return true
  }
}
