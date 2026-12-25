export type RewardSlot = 'revive' | 'moves' | 'refill' | 'booster' | 'collection'
export type RewardResult = 'completed' | 'cancelled' | 'failed'
export type RewardProvider = (slot: RewardSlot, done: (result: RewardResult) => void) => void

// Local play keeps the existing free revive. No SDK is loaded.
export class Rewards {
  private token = 0
  pending = false
  private deferred: (() => void) | null = null
  private suspended = false
  constructor(public provider: RewardProvider = (_, done) => done('completed')) {}
  suspend() {
    this.suspended = true
  }
  resume() {
    this.suspended = false
    const action = this.deferred
    this.deferred = null
    action?.()
  }
  cancel() {
    this.token++
    this.pending = false
    this.deferred = null
  }
  request(slot: RewardSlot, finish: (result: RewardResult) => void) {
    if (this.pending || this.suspended) return
    this.pending = true
    const ticket = ++this.token
    const done = (result: RewardResult) => {
      if (ticket !== this.token) return
      this.token++
      const apply = () => {
        this.pending = false
        finish(result)
      }
      if (this.suspended) this.deferred = apply
      else apply()
    }
    try {
      this.provider(slot, done)
    } catch (error) {
      if (ticket !== this.token) throw error
      done('failed')
    }
  }
}

export type LocalEvent = { event: string; level: number; ms: number; detail?: string; remaining?: number }
export type EventSink = (sample: LocalEvent) => void
const key = 'YarnAvalanche.stats.v1'
function blank() {
  return { counts: {} as Record<string, number>, recent: [] as LocalEvent[] }
}
export class Session {
  private data = blank()
  private active = false
  private level = 0
  private played = 0
  private revived = false
  private dirty = false
  constructor(public sink?: EventSink) {
    try {
      const stored = JSON.parse(Laya.LocalStorage.getItem(key) || 'null')
      const counts = stored?.counts
      if (counts && typeof counts === 'object' && !Array.isArray(counts)) {
        for (const name of Object.keys(counts)) {
          if (!Number.isSafeInteger(counts[name]) || counts[name] < 0) delete counts[name]
        }
        this.data.counts = counts
      }
      if (Array.isArray(stored?.recent)) this.data.recent = stored.recent.slice(-96)
    } catch {}
    this.log('launch')
  }
  reset() {
    this.data = blank()
    this.active = false
    this.level = this.played = 0
    this.log('launch')
    this.flush()
  }
  tick(dt: number) {
    if (this.active) this.played += dt
  }
  log(event: string, detail?: string, remaining?: number) {
    const counts = this.data.counts
    if (event.startsWith('first_') && counts[event]) return
    const item = { event, level: this.level, ms: Math.round(this.played), detail, remaining }
    counts[event] = (counts[event] || 0) + 1
    // Keep totals even when individual events roll out of the recent window.
    if (this.level && !event.startsWith('first_')) {
      const prefix = 'L' + this.level + '.'
      const name = prefix + event + (event === 'loss' || event === 'tool' ? '.' + detail : '')
      counts[name] = (counts[name] || 0) + 1
      if (event === 'ranking_close')
        counts[prefix + 'ranking_ms'] = (counts[prefix + 'ranking_ms'] || 0) + Number(detail)
      if (event === 'win') counts[prefix + 'win_ms'] = (counts[prefix + 'win_ms'] || 0) + item.ms
    }
    this.data.recent.push(item)
    if (this.data.recent.length > 96) this.data.recent.splice(0, this.data.recent.length - 96)
    this.dirty = true
    try {
      this.sink?.({ ...item })
    } catch {}
  }
  flush() {
    if (!this.dirty) return
    try {
      Laya.LocalStorage.setItem(key, JSON.stringify(this.data))
      this.dirty = false
    } catch {}
  }
  start(id: number, home: boolean, phase: string) {
    if (this.active) this.log('leave', phase)
    const retry = id === this.level && !home && phase !== 'home' && phase !== 'win'
    this.level = id
    this.active = !home
    this.played = 0
    this.revived = false
    if (!home) {
      if (retry) this.log('retry')
      if (phase === 'home') this.log('first_start')
      this.log('start')
    }
    this.flush()
  }
  revivedRun() {
    this.revived = true
    this.active = true
    this.log('revive')
  }
  end(win: boolean, remaining: number, reason: string) {
    this.active = false
    if (win) {
      this.log('first_win')
      this.log('win')

      if (this.revived) this.log('revived_win')
    } else {
      this.log('loss', reason, remaining)
      this.log('revive_offer')
    }
    this.flush()
  }
}
