import { Config } from '../core/GameConfig'
import { runtimeAPI } from './Runtime'
const key = 'YarnAvalanche.v1'
function freshData() {
  return {
    cleared: 0,
    stars: Array(50).fill(0) as number[],
    best: 0,
    rankScore: 0,
    music: true,
    guide: false,
    shake: true,
    reduced: false,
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
export class AudioManager {
  private last: Record<string, number> = {}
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
    const voice = id.startsWith('Cheer')
    const group = voice ? 'voice' : id
    const gap = voice ? 740 : id === 'Bounce' ? 96 : id === 'Snap' ? 72 : Config.audio.interval
    if (!this.save.data.music || now - this.last[group] < gap) return
    this.last[group] = now
    Laya.SoundManager.playSound('resources/audio/' + id + '.mp3')
  }
  reset() {
    Laya.SoundManager.stopAll()
    this.playing = false
    this.last = {}
  }
}
