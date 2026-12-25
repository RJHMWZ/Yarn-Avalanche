import { GameController } from './core/GameController'
import { SaveManager } from './services/SaveManager'
import { loadArt, warmRevival } from './ui/Art'
const { regClass } = Laya

@regClass()
export class Main extends Laya.Script {
  private game: GameController
  async onStart() {
    const save = new SaveManager()
    await loadArt()
    if (!this.destroyed) {
      this.game = new GameController(this.owner as Laya.Sprite, save)
      Laya.timer.frameOnce(8, this, warmRevival)
    }
  }
  onDestroy() {
    Laya.timer.clear(this, warmRevival)
    this.game?.destroy()
  }
}
