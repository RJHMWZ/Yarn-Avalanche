import { Config, clamp } from '../core/GameConfig'
export type Animal = 'cat' | 'dog' | 'bunny' | 'bear' | 'fox' | 'penguin'
export class KnittingSystem {
  total = 0
  shown = 0
  completed = 0
  constructor(public goal = Config.knit[3]) {}
  private milestones = this.goal === 39 ? [31, 33, 36, 39] : Config.knit

  get progress() {
    return this.shown - this.completed * this.goal
  }
  add(cells: number) {
    this.total += cells
  }
  fraction(i: number) {
    const start = this.milestones[i - 1] || 0
    return clamp((this.progress - start) / (this.milestones[i] - start))
  }
}
