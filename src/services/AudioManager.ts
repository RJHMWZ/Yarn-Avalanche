import { Config } from '../core/GameConfig'
import { runtimeAPI } from './Runtime'
const key = 'YarnAvalanche.v1'
function freshData() {
  return {
    cleared: 0,
    stars: Array(50).fill(0) as number[],
    best: 0,
    rankScore: 0,
    lastWin: null as { level: number; before: number } | null,
    music: true,
    guide: false,
    shake: true,
    reduced: typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
    quality: 2,
  }
}
export class SaveManager {
  data = freshData()
  constructor() {
    try {
      const saved = JSON.parse(Laya.LocalStorage.getItem(key) || '{}')
      // Older personal bests could come from unfinished runs.
      if (saved.rankScore == null) saved.rankScore = 0
      delete saved.sound
      delete saved.reduced
      delete saved.quality
      Object.assign(this.data, saved)
    } catch {}
  }
  reset() {
    this.data = freshData()
    this.save()
  }
  setLevel(id: number) {
    this.data.cleared = id - 1
    this.data.guide = id > 1
    this.save()
  }
  save() {
    try {
      Laya.LocalStorage.setItem(key, JSON.stringify(this.data))
    } catch {}
  }
}
// Synthesized clips are matched in sounds.cjs. Keep the original recordings
// intact and match their decoded, K-weighted 100 ms levels on playback.
const recordingGain: Record<string, number> = {
  CheerAmazing: 0.38,
  CheerExcellent: 0.36,
  CheerGood: 0.35,
  CheerGreat: 0.33,
  CheerPerfect: 0.32,
  Victory: 0.58,
  Defeat: 0.77,
  Winding: 1.23,
}
const variations = new Set(['Pickup', 'Snap', 'Place', 'Invalid', 'Bounce', 'Knit'])
const cooldown: Record<string, number> = {
  voice: 740,
  rank: 140,
  Bounce: 110,
  Snap: 93,
  Bow: 270,
  Knit: 70,
  Winding: 1120,
  Button: 90,
}
export class AudioManager {
  private last: Record<string, number> = {}
  private takes: Record<string, number> = {}
  private recent: number[] = []
  private playing = false
  private lastBuzz = -1000
  haptic(type: 'light' | 'medium' | 'heavy') {
    const now = Laya.timer.currTimer
    if (!this.save.data.shake || now - this.lastBuzz < 90) return
    this.lastBuzz = now
    try {
      runtimeAPI()?.vibrateShort?.({ type, fail: () => {} })
    } catch {}
  }
  constructor(private save: SaveManager) {
    Laya.SoundManager.musicVolume = Config.audio.music
    Laya.SoundManager.soundVolume = Config.audio.sound
  }
  music(enabled = true) {
    const on = enabled && this.save.data.music
    if (on === this.playing) return
    this.playing = on
    if (on) Laya.SoundManager.playMusic('resources/audio/Music.mp3', 0)
    else Laya.SoundManager.stopMusic()
  }
  play(id: string) {
    const now = Laya.timer.currTimer
    const group = id.startsWith('Cheer') ? 'voice' : id.startsWith('Rank') ? 'rank' : id
    const gap = cooldown[group] ?? Config.audio.interval
    if (!this.save.data.music || now - this.last[group] < gap) return
    this.last[group] = now
    let clip = id
    if (variations.has(id)) {
      // Independent of the puzzle seed. Never play the same take twice in a row.
      const prev = this.takes[id]
      const take = prev == null ? 0 : (prev + 1 + Math.floor(Math.random() * 2)) % 3
      this.takes[id] = take
      if (take) clip += take
    }
    // Soften overlapping attacks during cascades without changing sustained tails.
    while (this.recent.length && now - this.recent[0] > 135) this.recent.shift()
    const gain = (recordingGain[id] ?? 1) / Math.sqrt(1 + 0.6 * this.recent.length)
    this.recent.push(now)
    const channel = Laya.SoundManager.playSound('resources/audio/' + clip + '.mp3')
    if (channel) channel.volume = gain
  }
  reset() {
    Laya.SoundManager.stopAll()
    this.playing = false
    this.last = {}
    this.recent.length = 0
  }
}
