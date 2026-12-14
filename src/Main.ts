import { GameController } from './core/GameController'
import { loadArt } from './ui/Art'
const { regClass } = Laya

@regClass()
export class Main extends Laya.Script {
  private game: GameController
  async onStart() {
    await loadArt()
    if (!this.destroyed) this.game = new GameController(this.owner as Laya.Sprite)
  }
  onDestroy() {
    this.game?.destroy()
  }
}
