import { clamp } from '../core/GameConfig'

export function runtimeAPI() {
  const host = globalThis as any
  return host.TTMinis?.game ?? host.tt
}
export function insets(api: any, height: number) {
  let info, menu
  try {
    info = api?.getSystemInfoSync?.()
  } catch {}
  try {
    menu = api?.getMenuButtonBoundingClientRect?.() ?? api?.getMenuButtonLayout?.()
  } catch {}
  const h = info?.screenHeight || info?.windowHeight
  if (!(h > 0)) {
    // CSS insets are in viewport pixels. Laya's stage can use a different scale.
    if (typeof window === 'undefined' || !window.getComputedStyle || !window.innerHeight ||
        typeof document === 'undefined' || !document.documentElement) return { top: 0, bottom: 0 }
    const style = window.getComputedStyle(document.documentElement)
    const inset = (edge: string) => parseFloat(style.getPropertyValue('--yarn-' + edge)) || 0
    return {
      top: height * clamp(inset('top') / window.innerHeight, 0, 0.25),
      bottom: height * clamp(inset('bottom') / window.innerHeight, 0, 0.2),
    }
  }
  const safe = info.safeArea
  const top = Math.max(safe?.top || 0, menu?.bottom ? menu.bottom + 4 : 0)
  return {
    top: height * clamp(top / h, 0, 0.25),
    bottom: height * clamp(1 - (safe?.bottom || h) / h, 0, 0.2),
  }
}

// Count slow windows, not individual GC spikes. Recovery needs a longer stable period.
export class FrameBudget {
  private elapsed = 0
  private frames = 0
  private votes = 0
  sample(ms: number, quality: number) {
    if (ms <= 0 || ms > 250) return quality
    this.elapsed += ms
    this.frames++
    if (this.elapsed < 1200) return quality
    const mean = this.elapsed / this.frames
    this.elapsed = this.frames = 0
    const vote = mean > (quality === 2 ? 24 : 31) ? -1 : mean < 20 ? 1 : 0
    this.votes = vote === 0 ? 0 : vote * this.votes > 0 ? this.votes + vote : vote
    if (this.votes <= -2 || this.votes >= 5) {
      this.votes = 0
      return clamp(quality + vote, 0, 2)
    }
    return quality
  }
  private credit = 0
  resetClock() {
    this.credit = 0
  }
  // On a 90 Hz display two refreshes take 22 ms. Keep the surplus for the next
  // refresh, otherwise every game update takes two refreshes and runs at 45 Hz.
  // Only the scheduling decision uses credit. Animations consume actual elapsed time.
  due(elapsed: number, fps: number) {
    const target = 1000 / fps
    if (elapsed + this.credit < target - 1.5) return false
    this.credit = clamp(this.credit + elapsed - target, -1.5, target * 0.5)
    return true
  }
}
