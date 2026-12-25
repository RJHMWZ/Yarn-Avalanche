import { Weave, weaveFor } from '../board/Weave'
import { settlingWeave, WeaveView } from '../feedback/WeaveEffects'
import {
  directionDuration,
  inspectGravity,
  pointGravity,
  showTurn,
  turnDuration,
} from '../feedback/GravityEffects'
import { Session, Rewards } from '../services/Session'
import { drawScissors, sweepEnd } from '../feedback/ScissorCut'
import { Level, startLevel, nextHand, last, lessons } from './Levels'
import { AutoPlay, autoTouch } from './AutoPlay'
import { DebugAction, DebugPanel } from '../ui/DebugPanel'
import { Journey } from '../ui/Journey'
import { Profile } from '../ui/Profile'
import { DailyChallenge } from '../ui/DailyChallenge'
import { dailyLevel, finishDaily } from './Daily'
import { homeCloth, liftHem, hemTime } from '../ui/Menu'
import { Leaderboard } from '../ui/Leaderboard'
import { ToolBar, toolX } from '../ui/ToolBar'
import { hem } from '../feedback/GardenMotion'
import { previewBall, drawBallBurst } from '../feedback/YarnBurst'
import { BoardTurn, previewTime, returnTime } from '../board/BoardTurn'
import { patternFace, sewingTime, sewPattern } from '../character/Pattern'
import { back, Config, clamp, Random, wave } from './GameConfig'
import { shuffleRemaining, rescue } from '../board/Assists'
import { Board, Lines, playable } from '../board/BoardModel'
import { Piece, shapes } from '../board/PieceGenerator'
import { resolve, resolveMove, Round, patchCells } from '../board/CascadeSystem'
import { DropView } from '../board/BoardView'
import { DragController, TraySlot, unit } from '../input/DragController'
import { preview, tension, clearPreview } from '../input/PlacementPreview'
import { FirstExperienceController } from '../tutorial/FirstExperienceController'
import { AudioManager } from '../services/AudioManager'
import type { SaveManager } from '../services/SaveManager'
import { FrameBudget, insets, runtimeAPI } from '../services/Runtime'
import { camera } from '../feedback/CameraEffects'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { ToolEffects } from '../feedback/ToolEffects'
import { Revival, dealAt, reviveTime } from '../feedback/Revival'
import { YarnUnravelSystem } from '../yarn/YarnUnravelSystem'
import { drawUnwinding, YarnSpool } from '../yarn/YarnSpool'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { KnittingSystem } from '../character/KnittingSystem'
import { GameHUD, menuRows, navigationY, resumeY } from '../ui/GameHUD'
import { TileBatch } from '../ui/TileBatch'
import {
  layer,
  layout,
  loadPlayArt,
  loadOutfits,
  block,
  pic,
  slotX,
  slotY,
  useSkin,
  X,
  Y,
} from '../ui/Art'
type Phase =
  | 'home'
  | 'win'
  | 'ranking'
  | 'intro'
  | 'ready'
  | 'tool'
  | 'drag'
  | 'return'
  | 'place'
  | 'unravel'
  | 'drop'
  | 'collect'
  | 'flip'
  | 'knit'
  | 'celebrate'
  | 'revive'
  | 'over'
const a = Config.anim
declare const YARN_STANDALONE: boolean
const standalone = typeof YARN_STANDALONE !== 'undefined' && YARN_STANDALONE
export class GameController {
  journey: Journey
  tools: ToolBar
  private toolFx: ToolEffects
  private revival: Revival
  weave: Weave
  // A stationary reminder, or the old direction of a pending quarter turn.
  private gravityCue: 'point' | Weave['direction']
  private guidedClear = false
  level: Level
  moves = 0
  uses: number[] = []
  private selectedTool = -1
  private aimTouch: number = null
  private aimCell = -1
  history: {
    slot: number
    cell: number
    board: Board
    hand: Piece[]
    weave: Weave
    streak: number
    seed: number
    yarn: number
    wraps: number[]
  }[] = []
  glint: Laya.Sprite
  root: Laya.Sprite
  bg: Laya.Sprite
  private borders: Laya.Sprite
  private margin = 0
  private turn = new BoardTurn()
  private weaveView: WeaveView
  private tileBatch: TileBatch
  private threadBatch: TileBatch
  private particleBatch: TileBatch
  private pattern: Laya.Sprite
  private previewLayer: Laya.Sprite
  private slots: TraySlot[]
  private lessonBase: Laya.Sprite
  private lessonMotion: Laya.Sprite
  private trayOverlay: Laya.Sprite
  private litEdge: Weave['direction']
  private spoolLayers: Laya.Sprite[]
  frame: Laya.Sprite
  world: Laya.Sprite
  effects: Laya.Sprite
  dragNode: Laya.Sprite
  dynamic: Laya.Sprite[]
  audio: AudioManager
  private loadingSkins = false
  hud: GameHUD
  fx: FeedbackSystem
  knit: KnittingSystem
  tutorial: FirstExperienceController
  spools: YarnSpool[]
  ribbon = new YarnRibbon()
  board: Board
  hand: Piece[]
  rng: Random
  drag: DragController
  rounds: Round[]
  roundIndex = 0
  streak = 0
  unravel: YarnUnravelSystem
  private flights: YarnUnravelSystem[] = []
  private released = false
  private get settling() {
    return this.phase === 'unravel' || this.phase === 'drop'
  }
  drop: DropView
  phase: Phase
  private ranking: Leaderboard
  elapsed = 0
  now = 0
  paused = false
  score = 0
  dealt = 0
  cachedBoard: Board = null
  private cachedHit: Lines = null
  private litSpools = 0
  acc = 0
  private debug: DebugPanel
  private auto: AutoPlay
  private platform = runtimeAPI()
  readonly session = new Session()
  readonly rewards = new Rewards()
  private hidden = false
  private playReady = false
  private loadingPlay = false
  private pendingLevel = 0
  private pendingPanel: 'ranking' | 'profile' | 'daily' = null
  private dailyPanel: DailyChallenge
  private dailyDay: number = null
  private profile: Profile
  private curtain: Laya.Sprite
  private pendingDebug: DebugAction
  private async warmPlay() {
    if (this.loadingPlay || this.playReady) return
    this.loadingPlay = true
    try {
      const skin = this.save.data.skin
      await Promise.all([loadPlayArt(), loadOutfits(skin).catch((err) => console.warn(err))])
      if (this.root.destroyed) return
      useSkin(skin)
      if (Laya.DrawTrianglesCmd) {
        this.tileBatch = new TileBatch()
        // Dense clears use at most 64 × 3 ribs. Smaller clears use at most 20 × (6 ribs + 3 curls).
        this.threadBatch = new TileBatch(64 * 3)
        this.particleBatch = new TileBatch(Config.quality[2].particles)
      }
      this.playReady = true
      if (this.phase === 'home') this.journey.refreshProfile()
    } catch (err) {
      this.pendingLevel = 0
      this.pendingPanel = null
      this.pendingDebug = null
      console.error(err)
    } finally {
      this.loadingPlay = false
    }
  }
  private budget = new FrameBudget()
  private hide = () => {
    if (this.hidden) return
    this.hidden = true
    this.rewards.suspend()
    this.session.log('background', this.phase)
    this.session.flush()
    this.cancel()
    this.audio.reset()
    this.acc = 0
    this.budget.resetClock()
  }
  private show = () => {
    if (!this.hidden) return
    this.hidden = false
    this.acc = 0
    this.rewards.resume()
    this.resize()
    if (!this.paused && !['home', 'ranking', 'win', 'over'].some((p) => p === this.phase)) this.audio.music()
  }
  constructor(
    private host: Laya.Sprite,
    public save: SaveManager,
  ) {
    this.audio = new AudioManager(save)
    if (
      standalone ||
      Config.debug ||
      Laya.LayaEnv?.isPreview ||
      ['localhost', '127.0.0.1', '::1', '[::1]'].indexOf(globalThis.location?.hostname) >= 0
    )
      this.debug = new DebugPanel()
    const st = Laya.stage,
      E = Laya.Event
    st.designWidth = 750
    st.designHeight = 1334
    // Keep the stage aligned with the window. Fit the portrait game without rotating input.
    st.screenMode = Laya.Stage.SCREEN_NONE
    st.scaleMode = Laya.Stage.SCALE_FULL
    st.on(E.RESIZE, this, this.resize)
    st.on(E.BLUR, this, this.cancel)
    st.on(E.VISIBILITY_CHANGE, this, this.visibility)
    st.on(E.MOUSE_OUT, this, this.out)
    st.on(E.MOUSE_DOWN, this, this.down)
    st.on(E.MOUSE_MOVE, this, this.move)
    st.on(E.MOUSE_UP, this, this.up)
    globalThis.addEventListener?.('keydown', this.onKey)
    this.home()
    Laya.timer.frameOnce(2, this, this.warmPlay)
    this.platform?.onHide?.(this.hide)
    this.platform?.onShow?.(this.show)
    Laya.timer.frameLoop(1, this, this.tick)
  }
  destroy() {
    this.profile?.input.dispose()
    this.rewards.cancel()
    this.session.log('exit', this.phase)
    this.session.flush()
    this.platform?.offHide?.(this.hide)
    this.platform?.offShow?.(this.show)
    globalThis.removeEventListener?.('keydown', this.onKey)
    Laya.stage.offAllCaller(this)
    Laya.timer.clearAll(this)
    this.audio.reset()
    this.root.destroy()
    this.bg.destroy()
  }
  private home() {
    this.restart(Math.min(last, this.save.data.cleared + 1), true)
  }
  restart(id = this.level.id, home = false, day = !home && id === this.level?.id ? this.dailyDay : null) {
    // Keep the first tap while gameplay textures are still decoding.
    if (!home && !this.playReady) {
      this.pendingLevel = id
      this.warmPlay()
      return
    }
    this.pendingLevel = 0
    this.pendingPanel = null
    const animate = !home && Config.menu.transitions && !this.save.data.reduced
    // Transfer the live home controls to the curtain before destroying the old scene.
    const leaving = animate && this.phase === 'home' && !this.profile && !this.dailyPanel ? this.journey.node : null
    leaving?.removeSelf()
    this.profile?.input.dispose()
    this.profile = null
    this.dailyPanel = null
    this.dailyDay = day
    this.rewards.cancel()
    this.session.start(id, home, this.phase)
    this.ranking = null
    this.auto = null
    const start = startLevel(id)
    this.level = start.level
    this.weave = weaveFor(id)
    this.gravityCue = null
    this.guidedClear = false
    this.moves = this.level.moves
    this.uses = this.debug ? this.level.boosts.map(() => 99) : this.level.boosts.slice()
    this.history = []
    this.flights = []
    this.unravel = null
    this.drop = null
    this.released = false
    this.cancelTool()
    this.cachedBoard = null
    this.audio.reset()
    if (this.root) {
      this.root.destroy()
      this.bg.destroy()
      if (home) this.releasePlay()
    }
    this.bg = layer(this.host)
    this.root = layer(this.host)
    this.hud = new GameHUD(this.save)
    if (!home) this.buildPlay()
    this.revival = null
    this.curtain = animate ? layer(this.root) : null
    if (leaving) this.curtain.addChild(leaving)
    this.journey = new Journey(this.root, this.save)
    this.hud.buildPanel(this.root)
    this.debug?.attach(this.root)
    // Above every overlay, including the leaderboard, full-board flashes and debug dimmer.
    this.borders = layer(this.root)
    this.knit = new KnittingSystem(this.level.goal)
    this.spools = Config.colors.map(
      (_, i) =>
        new YarnSpool(i, Math.floor((this.level.goal + Config.colors.length - 1 - i) / Config.colors.length)),
    )
    this.rng = start.rng
    this.tutorial = home ? null : new FirstExperienceController(id, start.board, start.hand, this.weave)
    this.streak = this.score = this.now = this.acc = 0
    this.budget.resetClock()
    this.dealt = previewTime - 410
    this.rounds = []
    this.drag = null
    this.paused = false
    this.hand = start.hand
    this.board = start.board
    this.enter(home ? 'home' : 'intro')
    this.resize()
    if (home) this.journey.home()
    else {
      this.render(0, 0)
      this.audio.music()
      this.audio.play('Hello')
    }
  }
  private releasePlay() {
    // The controller survives a return to the menu. Drop references to the old scene,
    // including particle state and the retained graphics used by each tray slot.
    this.world = this.frame = this.pattern = this.previewLayer = null
    this.lessonBase = this.lessonMotion = this.trayOverlay = null
    this.effects = this.dragNode = this.glint = null
    this.dynamic = this.spoolLayers = null
    this.slots = null
    this.fx = null
    this.tools = null
    this.toolFx = null
    this.weaveView = null
    this.cachedHit = null
  }
  private buildPlay() {
    const play = layer(this.root)
    this.hud.buildLevel(play, this.level.id)
    if (this.dailyDay != null) this.hud.levelText.text = 'Daily'
    this.world = layer(play)
    this.frame = layer(this.world)
    this.pattern = layer(this.world)
    this.pattern.visible = false
    const tiles = layer(this.world)
    this.previewLayer = layer(this.world)
    const threads = layer(this.world),
      tray = layer(play)
    this.lessonBase = layer(tray)
    this.lessonMotion = layer(this.lessonBase)
    this.slots = [0, 1, 2].map((i) => new TraySlot(tray, i))
    this.trayOverlay = layer(tray)
    this.spoolLayers = Config.colors.map(() => layer(play))
    this.effects = layer(play)
    this.fx = new FeedbackSystem(this.audio, this.save, this.particleBatch)
    this.dragNode = layer(play)
    this.glint = layer(play)
    this.weaveView = new WeaveView(play)
    this.tools = new ToolBar(play, this.level.bonusMoves)
    this.toolFx = new ToolEffects(this.level.bonusMoves)
    this.tools.node.visible = this.level.id > lessons
    this.dynamic = [tiles, threads, tray, this.effects, this.dragNode, this.glint, this.previewLayer]
  }
  private resize() {
    this.cancel()
    this.cachedBoard = null
    this.litEdge = null
    const w = Laya.stage.width,
      h = Laya.stage.height
    if (w <= 0 || h <= 0) return
    const { top, bottom } = insets(this.platform, h)
    const viewportWidth = Math.min(w, (h * 750) / 1334)
    this.margin = (w - viewportWidth) / 2
    const s = Math.min(viewportWidth / 750, (h - top - bottom) / 1334)
    const extra = clamp((h - top - bottom) / s - 1334, 0, 340)
    this.root.scale(s, s)
    this.root.pos((w - 750 * s) / 2, top + (h - top - bottom - s * (1334 + extra)) / 2)
    layout.head = extra * 0.22
    layout.top = 252 + extra * 0.39
    layout.spool = 975 + extra * 0.56
    layout.tray = 1117 + extra * 0.75
    layout.trayHeight = 196 + Math.min(44, extra * 0.28)
    layout.tools = 1272 + extra * 0.93
    layout.mid = extra / 2
    this.journey.node.y = this.hud.panel.y = layout.mid
    this.ranking?.resize()
    this.profile?.resize()
    const g = this.bg.graphics
    g.clear()
    const home = this.phase === 'home' || this.ranking?.fromHome
    if (home) homeCloth(g, w / 2, h / 2, viewportWidth, h, s)
    else pic(g, 'fur', w / 2, h / 2, (h * 750) / 1334, h)
    const bars = this.borders.graphics
    bars.clear()
    if (this.margin > 0) {
      const left = -this.root.x / s,
        y = -this.root.y / s
      bars.drawRect(left, y, this.margin / s, h / s, '#000000')
      bars.drawRect(left + (w - this.margin) / s, y, this.margin / s, h / s, '#000000')
    }
    if (!home) {
      for (const s of this.spools) s.invalidate()
      this.pattern.visible = false
      this.tools.layout()
      this.frame.graphics.clear()
      pic(this.frame.graphics, 'board', 375, layout.top + 328, 736)
      this.hud.layout()
    }
    this.updateDebug()
    if (this.paused && this.phase !== 'home') this.render(0, this.elapsed)
  }
  private out(e: Laya.Event) {
    if (e.nativeEvent?.type === 'mouseout') this.cancel()
  }
  private visibility() {
    if (!Laya.stage.isVisibility) this.hide()
    else this.show()
  }
  private cancelTool() {
    this.selectedTool = this.aimCell = -1
    this.aimTouch = null
  }
  private cancel() {
    this.cancelTool()
    this.auto?.resetGesture()
    if (this.phase === 'drag' || this.settling) {
      this.drag = null
      this.released = false
      if (!this.settling) this.enter('ready')
    }
  }
  private enter(state: Phase) {
    this.phase = state
    this.elapsed = 0
    this.updateDebug()
  }
  private updateDebug() {
    const y = this.phase === 'home' ? this.journey.barY + layout.mid : this.hud.pauseY
    this.debug?.layout(y, this.auto?.progress, this.paused || this.phase === 'ranking' || !!this.hud.picker || !!this.profile || !!this.dailyPanel, this.phase === 'home')
  }
  private debugAction(action: DebugAction, id: number) {
    if (action === 'stop') {
      this.cancel()
      this.auto = null
      this.updateDebug()
      return
    }
    if (!this.playReady) {
      this.pendingDebug = action
      this.restart(id)
      return
    }
    if (action === 'auto' || action === 'play' || id !== this.level.id || this.phase !== 'ready') {
      if (this.dailyDay == null || id !== this.level.id) this.save.setLevel(id)
      this.restart(id)
    }
    if (action === 'auto') this.auto = new AutoPlay(id)
    if (action === 'win' || action === 'lose') {
      this.auto = null
      if (this.phase === 'intro') {
        this.enter('ready')
        this.render(0, 0)
      }
      if (action === 'win') {
        this.knit.total = this.knit.shown = this.level.goal
        for (const s of this.spools) s.wraps = s.capacity
      } else this.moves = 0
      this.finish()
    }
    this.updateDebug()
  }
  private autoStep(dt: number) {
    if (this.phase === 'ranking' && this.elapsed >= 3150) return this.closeRanking()
    if (this.phase === 'win' && this.elapsed >= 2100) return this.debugAction('stop', this.level.id)
    if (this.phase === 'over') return this.debugAction('stop', this.level.id)
    if (this.phase !== 'ready' && this.phase !== 'drag') return
    const sample = this.auto.sample(dt, this.hand, !!this.drag)
    if (!sample) return this.debugAction('stop', this.level.id)
    if (sample.action === 'wait') return
    const pointer = {
      stageX: this.root.x + sample.x * this.root.scaleX,
      stageY: this.root.y + sample.y * this.root.scaleY,
      touchId: autoTouch,
    } as Laya.Event
    if (sample.action === 'pick') this.down(pointer)
    else if (sample.action === 'move') this.move(pointer)
    else {
      if (!this.drag?.valid) return this.debugAction('stop', this.level.id)
      this.up(pointer)
    }
  }
  private down(e: Laya.Event) {
    if (this.hidden || this.pendingLevel || this.pendingPanel) return
    if (e.stageX < this.margin || e.stageX > Laya.stage.width - this.margin) return
    if (this.rewards.pending) {
      // Allow a restart to abandon an unanswered local provider.
      if (
        this.phase === 'over' &&
        Math.abs((e.stageY - this.root.y) / this.root.scaleY - layout.mid - 1047) < 48 &&
        Math.abs((e.stageX - this.root.x) / this.root.scaleX - 375) < 150
      )
        this.restart()
      return
    }
    if (this.aimTouch != null) return
    const x = (e.stageX - this.root.x) / this.root.scaleX,
      y = (e.stageY - this.root.y) / this.root.scaleY
    const py = y - layout.mid
    if (this.dailyPanel) {
      const action = this.dailyPanel.tap(x, py)
      if (action === 'close') this.closeDaily()
      else if (action === 'play') {
        const day = this.dailyPanel.day
        this.restart(dailyLevel(day), false, day)
      }
      return
    }
    if (this.profile) {
      const action = this.profile.tap(x, py)
      if (action === 'save' || action === 'cancel') this.closeProfile(action === 'save')
      else if (action === 'change') {
        this.audio.stopPreview()
        this.audio.play('Button')
      }
      return
    }
    if (this.hud.picker) return this.skinTap(x, py)
    if (this.phase === 'ranking') {
      if ((this.ranking.fromHome || this.elapsed >= 360) && this.ranking.closeAt(x, py)) this.closeRanking()
      return
    }
    if (this.debug && !this.paused && e.touchId !== autoTouch) {
      if (
        (!this.drag || this.auto) &&
        this.debug.tap(x, y, this.level.id, !!this.auto, (action, id) => this.debugAction(action, id))
      )
        return
      if (this.auto) {
        if (this.hud.hitsPause(x, y) && this.phase !== 'win') this.pause()
        return
      }
    }
    if (this.paused) {
      const localY = py - this.hud.panelOffset
      if (this.hud.hitsClose(x, localY)) return this.resume()
      if (x < 114 || x > 636) return
      if (this.phase !== 'home' && this.hud.hitsSkins(x, localY)) return this.openSkins()
      if (Math.abs(localY - resumeY) < 62 && Math.abs(x - 375) < 245) return this.resume()
      if (Math.abs(localY - navigationY - 10) < 50 && this.phase !== 'home' && Math.abs(x - 375) > 18) {
        if (x < 375) this.restart()
        else this.home()
        return
      }
      const row = menuRows.find(({ y }) => Math.abs(localY - y) < 51)
      if (!row) return
      const d = this.save.data
      d[row.key] = !d[row.key]
      if (row.key === 'effects' && !d.effects) this.audio.reset()
      this.save.save()
      this.audio.play('Button')
      this.hud.toggle(row.key)
      if (row.key === 'shake') this.audio.haptic('light')
      return
    }
    if (this.phase === 'home') {
      const control = this.journey.homeControl(x, py)
      if (control === 'settings') this.pause()
      else if (control === 'ranking') this.openHomeRanking()
      else if (control === 'play') this.restart()
      else if (control === 'daily') this.openDaily()
      else if (control === 'profile') this.openProfile()
      return
    }
    if (this.phase === 'win' || this.phase === 'over') {
      if (this.elapsed < 360 || Math.abs(x - 375) > 243) return
      if (Math.abs(py - 948) < 65) {
        if (this.phase === 'over') {
          if (this.rewards.pending) return
          this.session.log('revive_select')
          this.session.flush()
          this.rewards.request('revive', (result) => {
            if (result === 'completed' && this.phase === 'over') this.revive()
            else this.session.log('reward_' + result)
          })
        } else if (this.dailyDay == null && this.level.id < last) {
          this.session.log('next')
          this.restart(this.level.id + 1)
        } else this.home()
      } else if (
        Math.abs(py - 1047) < 48 &&
        (this.phase === 'win' ? this.dailyDay == null && this.level.id < last : Math.abs(x - 375) < 150)
      ) {
        if (this.phase === 'over') this.restart()
        else this.home()
      }
      return
    }
    if (this.phase === 'drag' || this.phase === 'return') return
    if (this.hud.hitsPause(x, y)) {
      this.pause()
      return
    }
    if (this.phase !== 'ready' && !this.settling) return
    let board = this.board
    if (this.settling) {
      // Never buffer a move past a lesson the player has not seen yet.
      if (this.tutorial.scripted) return
      if (this.drag || !this.moves || Math.abs(y - layout.tray) > layout.trayHeight / 2) return
      const remaining = this.rounds.slice(this.roundIndex + (this.phase === 'drop' ? 1 : 0))
      if (this.knit.total + remaining.reduce((sum, r) => sum + r.hit.cells.length, 0) >= this.level.goal)
        return
      board = this.rounds[this.rounds.length - 1].drop.next
      if (!playable(board, this.hand)) return
    }
    if (
      this.tools.node.visible &&
      !this.tutorial.scripted &&
      y >= layout.tools - 52 &&
      y <= layout.tools + 55
    ) {
      this.gravityCue = null
      const i = this.uses.findIndex((_, i) => Math.abs(x - toolX(i)) < 67)
      if (i >= 0 && i !== 1 && i !== 4 && this.uses[i] && (i !== 2 || this.history.length)) {
        this.cancelTool()
        this.selectedTool = i
        this.aimTouch = e.touchId
      } else if (i >= 0) this.boost(i)
      return
    }
    if (this.selectedTool === 4 || this.selectedTool === 1) {
      this.aimTouch = e.touchId
      this.move(e)
      return
    }
    if (Math.abs(y - layout.tray) > layout.trayHeight / 2) return
    const slot = Math.round((x - 145) / 230),
      p = this.hand[slot]
    if (!p || (this.tutorial.scripted && slot !== this.tutorial.target?.slot)) return
    this.gravityCue = null
    if (this.tutorial.lesson) this.tutorial.resetGesture()
    this.audio.music()
    this.audio.play('Pickup')
    this.drag = new DragController(p, slot, e.touchId, board, this.weave)
    if (!this.settling) this.enter('drag')
    this.move(e)
  }
  private async openSkins() {
    if (this.loadingSkins) return
    const { hud, phase, paused } = this
    this.audio.play('Button')
    this.loadingSkins = true
    try {
      await loadOutfits()
      if (
        hud !== this.hud ||
        this.root.destroyed ||
        this.phase !== phase ||
        this.profile ||
        this.paused !== paused ||
        this.debug?.opened ||
        this.pendingLevel ||
        this.pendingPanel
      )
        return
      hud.openSkins((id) => this.audio.previewSkin(id))
      this.updateDebug()
    } catch (error) {
      console.error(error)
    } finally {
      this.loadingSkins = false
    }
  }
  private skinTap(x: number, y: number) {
    const choice = this.hud.picker.tap(x, y)
    if (choice == null) return
    this.closeSkins(choice)
  }
  private closeSkins(choice: number) {
    this.audio.stopPreview()
    if (choice >= 0) {
      this.save.data.skin = useSkin(choice)
      this.save.save()
      this.cachedBoard = null
      for (const slot of this.slots) slot.hide()
      this.dragNode.graphics.clear()
      // Repaint the frozen frame without advancing a turn, gravity or the tutorial.
      if (this.paused) this.render(0, this.elapsed)
      else this.journey.home()
    }
    this.hud.show(this.paused ? 'pause' : '')
    this.audio.play('Button')
    this.updateDebug()
  }
  private openDaily() {
    if (!this.playReady) {
      this.pendingPanel = 'daily'
      this.warmPlay()
      return
    }
    this.pendingPanel = null
    this.dailyPanel = new DailyChallenge(this.hud.panel, this.save.data, this.save.data.reduced)
    this.updateDebug()
    this.audio.play('Button')
  }
  private closeDaily() {
    this.dailyPanel = null
    this.hud.show('')
    this.updateDebug()
    this.audio.play('Button')
  }
  private openProfile() {
    if (!this.playReady) {
      this.pendingPanel = 'profile'
      this.warmPlay()
      return
    }
    this.pendingPanel = null
    const { profile, reduced, skin } = this.save.data
    this.profile = new Profile(this.hud.panel, profile, this.root, reduced, skin, (id) => this.audio.previewSkin(id))
    this.updateDebug()
    this.audio.play('Button')
  }
  private closeProfile(apply: boolean) {
    this.profile.input.dispose()
    this.audio.stopPreview()
    if (apply) {
      this.save.data.profile = this.profile.draft
      this.save.data.skin = useSkin(this.profile.skin)
      this.save.save()
      this.journey.refreshProfile()
    }
    this.profile = null
    this.hud.show('')
    this.updateDebug()
    this.audio.play('Button')
  }
  private resume() {
    this.paused = false
    this.updateDebug()
    this.hud.show('')
    if (this.phase !== 'home') this.audio.music()
    this.audio.play('Button')
  }
  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.repeat && this.back()) e.preventDefault()
  }
  // Return false at the root so a native host can handle Back itself.
  back() {
    if (this.hidden || this.debug?.opened || this.rewards.pending || this.pendingLevel || this.pendingPanel)
      return false
    if (this.dailyPanel) this.closeDaily()
    else if (this.profile) {
      if (this.profile.input.open) this.profile.input.finish()
      else this.closeProfile(false)
    } else if (this.hud.picker) this.closeSkins(-1)
    else if (this.paused) this.resume()
    else if (this.phase === 'ranking') this.closeRanking()
    else if (this.phase === 'win' || this.phase === 'over') this.home()
    else if (this.phase === 'ready') this.pause()
    else return this.phase !== 'home'
    return true
  }
  private pause() {
    this.cancel()
    this.paused = true
    this.updateDebug()
    this.hud.show(this.phase === 'home' ? 'settings' : 'pause')
    this.audio.music(false)
    this.audio.play('Button')
  }
  private clearTool(target: number | { center: number }) {
    const i = this.selectedTool
    this.cancelTool()
    const { rounds, weave } = resolve(this.board, target, this.weave)
    if (!rounds.length) return this.audio.play('Invalid')
    this.session.log('tool', ['shuffle', 'snip', 'undo', 'moves', 'ball'][i])
    this.uses[i]--
    this.history = []
    this.weave = weave
    this.rounds = rounds
    this.guidedClear = false
    this.roundIndex = 0
    this.tutorial.dismiss()
    this.toolFx.press(i)
    this.fx.dismissNotice()
    if (i === 4) this.audio.play('Tumble')
    this.clear(i === 1)
  }
  private boost(i: number) {
    if (i === 3 && this.toolFx.pendingMoves) return
    if (!this.uses[i] || (i === 2 && !this.history.length)) {
      this.audio.play('Invalid')
      return
    }
    const active = this.selectedTool === i
    this.cancelTool()
    if (i === 1 || i === 4) {
      if (!active) this.selectedTool = i
      if (!active && i === 4) {
        let best = 0
        for (let k = 0; k < 64; k++) {
          const count = patchCells(this.board, k).length
          if (count > best) {
            best = count
            this.aimCell = k
          }
        }
        if (!best) {
          this.cancelTool()
          return this.audio.play('Invalid')
        }
      }
      this.toolFx.press(i)
      this.audio.play('Pickup')
      return
    }
    if (i === 0) {
      const hand = shuffleRemaining(this.board, this.hand, this.rng, this.level.weights)
      if (!hand) return this.audio.play('Invalid')
      this.toolFx.motion = { kind: 'shuffle', old: this.hand }
      this.hand = hand
      this.history = []
      this.dealt = this.now
      this.tutorial.dismiss()
    } else if (i === 2) {
      const prev = this.history.pop()
      this.toolFx.motion = { kind: 'undo', slot: prev.slot, cell: prev.cell }
      this.board = prev.board
      this.hand = prev.hand
      this.rng.seed = prev.seed
      this.knit.shown = this.knit.total = prev.yarn
      this.flights = []
      this.spools.forEach((s, i) => {
        s.pending = 0
        s.wraps = prev.wraps[i]
      })
      this.moves++
      this.gravityCue = prev.weave.direction !== this.weave.direction ? 'point' : null
      this.weave = prev.weave
      this.streak = prev.streak
      this.fx.dismissNotice()
      this.dealt = this.now - 500
    } else this.moves += this.level.bonusMoves
    this.session.log('tool', ['shuffle', 'snip', 'undo', 'moves', 'ball'][i])
    this.uses[i]--
    this.toolFx.press(i)
    this.audio.play(['Unravel', 'Snip', 'Undo', 'Bonus'][i])
    if (this.toolFx.motion) this.enter('tool')
  }
  private move(e: Laya.Event) {
    if (this.debug?.opened) return
    if (this.aimTouch != null && e.touchId === this.aimTouch) {
      if (this.selectedTool !== 4 && this.selectedTool !== 1) return
      const col = Math.floor(((e.stageX - this.root.x) / this.root.scaleX - 47) / 82)
      const row = Math.floor(((e.stageY - this.root.y) / this.root.scaleY - layout.top) / 82)
      const cell = col >= 0 && col < 8 && row >= 0 && row < 8 ? row * 8 + col : -1
      if (cell >= 0 && (this.selectedTool === 1 ? row !== this.aimCell >> 3 : cell !== this.aimCell))
        this.audio.play('Snap')
      this.aimCell = cell
      return
    }
    const d = this.drag
    if (!d || this.released || (this.phase !== 'drag' && !this.settling) || e.touchId !== d.id) return
    const x = (e.stageX - this.root.x) / this.root.scaleX,
      y = (e.stageY - this.root.y) / this.root.scaleY
    const target = this.tutorial.target
    if (this.tutorial.scripted && target) {
      const landing = this.tutorial.snap(d.piece, x, y)
      if (landing) {
        if (d.move(landing.x, landing.y)) this.audio.play('Snap')
      } else d.move(x, y, false)
    } else if (d.move(x, y)) this.audio.play('Snap')
  }
  private up(e: Laya.Event) {
    if (this.debug?.opened) return
    if (this.aimTouch != null && e.touchId === this.aimTouch) {
      if (e.nativeEvent?.type === 'touchcancel') return this.cancelTool()
      const tool = this.selectedTool
      if (tool !== 4 && tool !== 1) {
        const x = (e.stageX - this.root.x) / this.root.scaleX,
          y = (e.stageY - this.root.y) / this.root.scaleY
        this.cancelTool()
        if (Math.abs(x - toolX(tool)) < 67 && Math.abs(y - layout.tools) < 56) this.boost(tool)
        return
      }
      this.move(e)
      if (this.aimCell < 0) return this.cancelTool()
      if (tool === 1) {
        const row = this.aimCell >> 3
        if (!this.board.slice(row * 8, row * 8 + 8).some((v) => v >= 0)) return this.cancelTool()
        return this.clearTool(row)
      }
      return this.clearTool({ center: this.aimCell })
    }
    if (
      !this.drag ||
      this.released ||
      (this.phase !== 'drag' && !this.settling) ||
      e.touchId !== this.drag.id
    )
      return
    if (e.nativeEvent?.type === 'touchcancel') {
      this.cancel()
      return
    }
    this.move(e)
    if (this.settling) {
      if (this.drag.valid) this.released = true
      else this.cancel()
      return
    }
    this.commitDrag()
  }
  private commitDrag() {
    const d = this.drag
    if (!d.valid) {
      this.tutorial.resetGesture()
      this.audio.play('Invalid')
      this.enter('return')
      return
    }
    this.history.push({
      slot: d.slot,
      cell: d.x + d.y * 8,
      board: this.board,
      hand: this.hand.slice(),
      weave: this.weave,
      streak: this.streak,
      seed: this.rng.seed,
      yarn: this.knit.total,
      wraps: this.spools.map((s) => s.wraps + s.pending),
    })
    if (this.history.length > 2) this.history.shift()
    this.session.log('first_place')
    this.guidedClear = this.tutorial.scripted
    this.gravityCue = null
    this.moves--
    this.board = d.plan.board
    this.hand[d.slot] = null
    const result = resolveMove(d.plan)
    this.rounds = result.rounds
    this.weave = result.weave
    if (!this.rounds.length) this.streak = 0
    this.roundIndex = 0
    for (const i of d.plan.echoes) this.fx.burst(X(i), Y(i), d.piece.color, 5, 0)
    this.audio.play(d.plan.echoes.length ? 'Twins' : 'Place')
    if (!this.auto) this.audio.haptic('light')
    this.enter('place')
    for (const i of shapes[d.piece.shape].offsets) {
      const j = i + d.x + 8 * d.y
      this.fx.burst(X(j), Y(j), d.piece.color, 4, 0)
    }
  }
  private deal() {
    this.hand = nextHand(this.level, this.rng, this.weave.deal + 1)
    if (this.weave.spinning) {
      this.gravityCue = this.weave.direction
    }
    this.weave = weaveFor(this.level.id, this.weave.deal + 1)
    this.dealt = this.now
    this.audio.play('Deal')
  }
  private clear(snip = false) {
    const r = this.rounds[this.roundIndex]
    const final =
      this.roundIndex === this.rounds.length - 1 && this.knit.total + r.hit.cells.length >= this.level.goal
    this.unravel = new YarnUnravelSystem(
      r,
      this.level.id <= lessons && this.knit.total === 0,
      this.spools,
      snip,
      final,
    )
    if (this.roundIndex === 0) {
      this.drag = null
      if (
        !this.tutorial.scripted &&
        !this.hand.some(Boolean) &&
        this.moves > 0 &&
        this.knit.total + this.rounds.reduce((sum, round) => sum + round.hit.cells.length, 0) <
          this.level.goal
      ) {
        this.deal()
      }
    }
    this.flights.push(this.unravel)
    if (!this.auto)
      this.audio.haptic(
        r.reward.empty || r.hit.count >= 4
          ? 'heavy'
          : r.hit.count > 1 || this.streak > 0
            ? 'medium'
            : 'light',
      )
    this.streak++
    this.session.log('first_clear')
    if (this.streak > 1) this.session.log('first_chain')
    if (!snip && r.center == null)
      this.fx.clear(r, this.streak, this.roundIndex === this.rounds.length - 1, this.unravel.hold)
    this.enter('unravel')
  }
  private finish() {
    this.cancelTool()
    const pickup = this.settling && this.drag
    this.rounds = []
    if (pickup) {
      this.enter('drag')
      if (this.released) {
        this.released = false
        this.commitDrag()
      }
      return
    }
    this.drag = null
    if (this.knit.total >= this.level.goal) {
      this.tutorial.dismiss()
      this.enter(this.flights.length ? 'collect' : 'flip')
      return
    }
    if (!this.hand.some(Boolean)) this.deal()
    // Only now are the settled board, actual tray and gravity all for the next move.
    if (this.guidedClear) this.tutorial.advance(this.board, this.hand, this.weave)
    if (this.moves <= 0 || !playable(this.board, this.hand)) {
      if (this.flights.length) this.enter('collect')
      else this.result(false)
    } else this.enter('ready')
  }
  private revive() {
    this.session.revivedRun()
    this.audio.reset()
    const { extra, refill, moves, hand } = rescue(this.board, this.hand, this.moves)
    this.moves = moves
    this.hand = hand
    this.history = []
    if (refill) this.dealt = this.now + dealAt
    this.fx.dismissNotice()
    this.revival = this.journey.startRevival(extra, refill)
    this.enter('revive')
    this.audio.play('Revive')
  }
  private openHomeRanking() {
    // The podium and knitted designs load in the background after home appears.
    if (!this.playReady) {
      this.pendingPanel = 'ranking'
      this.warmPlay()
      return
    }
    this.pendingPanel = null
    const { lastWin, rankScore, profile, reduced, quality } = this.save.data
    const before = lastWin?.before ?? rankScore
    this.enter('ranking')
    this.journey.reset('ranking')
    this.ranking = new Leaderboard(
      this.journey.node,
      before,
      rankScore - before,
      profile,
      this.audio,
      reduced,
      quality,
      false,
      true,
    )
    this.audio.play('Button')
  }
  private closeRanking() {
    if (this.ranking.fromHome) {
      this.ranking = null
      this.enter('home')
      this.journey.home()
      this.audio.play('Button')
      return
    }
    this.session.log('ranking_close', String(Math.round(this.elapsed)))
    if (this.level.id < last) this.session.log('next_available')
    this.session.flush()
    this.ranking = null
    this.enter('win')
    this.journey.result(true, this.level, this.knit.total, this.moves)
    this.audio.play('Victory')
  }
  private result(win: boolean) {
    const id = this.level.id,
      d = this.save.data
    this.session.end(win, Math.max(0, this.level.goal - this.knit.total), this.moves ? 'blocked' : 'moves')
    this.audio.music(false)
    if (win) {
      const daily = this.dailyDay != null
      if (daily) this.score = finishDaily(d, this.dailyDay)
      else {
        if (id === 1) d.guide = true
        d.cleared = Math.max(d.cleared, id)
        this.score = id % 5 === 0 ? Config.winPoints.special : Config.winPoints.normal
        d.best = Math.max(d.best, this.score)
      }
      const before = d.rankScore
      if (this.score) {
        d.lastWin = { level: id, before }
        d.rankScore += this.score
        this.hud.score.set(d.rankScore)
      }
      this.save.save()
      if (daily) {
        this.enter('win')
        this.journey.result(true, this.level, this.knit.total, this.moves, false, this.score)
        this.audio.play('Victory')
        this.audio.haptic('heavy')
        return
      }
      this.enter('ranking')
      this.journey.reset('ranking')
      this.ranking = new Leaderboard(
        this.journey.node,
        before,
        this.score,
        d.profile,
        this.audio,
        this.save.data.reduced,
        this.save.data.quality,
        !this.auto,
      )
      if (!this.auto) this.audio.haptic('heavy')
      this.audio.play('Stars1')
      return
    }
    this.enter('over')
    this.audio.play('Defeat')
    this.journey.result(win, this.level, this.knit.total, this.moves, !playable(this.board, this.hand))
  }
  private tick() {
    if (this.hidden || this.debug?.opened) return false
    if (this.pendingPanel && this.playReady) {
      if (this.pendingPanel === 'daily') this.openDaily()
      else if (this.pendingPanel === 'profile') this.openProfile()
      else this.openHomeRanking()
    }
    if (this.pendingLevel && this.playReady) {
      const action = this.pendingDebug
      this.pendingDebug = null
      if (action) this.debugAction(action, this.pendingLevel)
      else this.restart(this.pendingLevel)
    }
    if (this.dailyPanel) return this.dailyPanel.draw(Math.min(64, Laya.timer.delta))
    if (this.profile) return this.profile.draw(Math.min(64, Laya.timer.delta))
    if (this.paused || this.hud.picker) return this.hud.animatePanel(Math.min(64, Laya.timer.delta))
    this.session.tick(Math.min(250, Laya.timer.delta))
    this.save.data.quality = this.budget.sample(Laya.timer.delta, this.save.data.quality)
    this.acc += Math.min(64, Laya.timer.delta)
    if (!this.budget.due(this.acc, Config.quality[this.save.data.quality].fps)) return false
    const dt = this.acc
    this.acc = 0
    if (this.auto) this.autoStep(dt)
    const prev = this.elapsed
    this.elapsed += dt
    this.now += dt
    if (this.phase === 'ranking') {
      this.ranking.draw(this.elapsed)
      return
    }
    if (this.phase === 'home' || this.phase === 'win' || this.phase === 'over') return this.journey.draw(dt)
    this.render(dt, prev)
    const t = this.elapsed
    switch (this.phase) {
      case 'revive':
        if (t >= reviveTime) {
          this.journey.node.visible = false
          this.revival = null
          this.enter('ready')
          this.audio.music()
        }
        break
      case 'tool':
        if (t >= this.toolFx.duration) {
          this.toolFx.motion = null
          this.enter('ready')
        }
        break
      case 'intro':
        if (prev < previewTime - 540 && t >= previewTime - 540) this.audio.play('Flip')
        if (t >= previewTime) {
          // The opening lessons introduce gravity on the actual clear. Later levels
          // announce it on the first playable frame without a new input lock.
          if (this.level.id > lessons) this.gravityCue = 'point'
          this.enter('ready')
        }
        break
      case 'return':
        if (t >= a.return) {
          this.enter('ready')
          this.drag = null
        }
        break
      case 'place':
        if (t >= a.place) {
          if (this.rounds.length) this.clear()
          else this.finish()
        }
        break
      case 'unravel': {
        const u = this.unravel,
          r = u.round
        if (prev < u.hold && t >= u.hold) {
          this.audio.play('Clear')
        }
        const cue = u.snip ? sweepEnd : r.center != null ? u.hold + 120 : 330
        if (prev < cue && t >= cue) {
          if (u.snip || r.center != null) this.fx.clear(r, this.streak, this.rounds.length === 1)
          this.audio.play(
            'Combo' + Math.min(4, Math.max(this.streak - 1, r.reward.level - 1 + 2 * (r.reward.chain - 1))),
          )
        }
        if (t >= u.duration) {
          if (r.reward.level === 5) for (const s of this.spools) s.wind(2)
          this.knit.add(r.hit.cells.length)
          this.knit.shown = this.knit.total
          const teaching = this.guidedClear && !this.save.data.reduced
          const focus = this.roundIndex === 0 && this.tutorial.target?.showGravity
          this.drop = new DropView(r, teaching ? 2.4 : undefined, focus)
          this.enter('drop')
          if (this.drop.duration && !this.drop.focus) this.audio.play('Fall')
        }
        break
      }
      case 'drop':
        if (this.drop.focus && prev < this.drop.fallAt && t >= this.drop.fallAt) this.audio.play('Fall')
        if (t >= this.drop.duration) {
          this.board = this.rounds[this.roundIndex++].drop.next
          if (this.roundIndex < this.rounds.length) this.clear()
          else this.finish()
        }
        break
      case 'collect':
        if (!this.flights.length) this.finish()
        break
      case 'flip':
        if (prev < returnTime - 540 && t >= returnTime - 540) this.audio.play('Flip')
        if (t >= returnTime) {
          for (const s of this.spools) s.beginUnwind()
          this.enter('knit')
        }
        break
      case 'knit': {
        const stitch = Math.floor(t / Config.feedback.needle)
        if (Math.floor(prev / Config.feedback.needle) !== stitch)
          this.audio.play(stitch % 2 ? 'Knit' : 'Pull')
        if (t >= sewingTime) {
          this.audio.play('Complete')
          this.fx.burst(375, layout.top + 330, 2, 62, 7)
          this.enter('celebrate')
        }
        break
      }
      case 'celebrate':
        if (prev < 660 && t >= 660) this.audio.play('Giggle')
        if (t >= Config.feedback.celebrate) this.result(true)
        break
    }
    // The frame above still showed the previous animation. Paint the new
    // target before accepting the next pointer event, even on a slow device.
    if (this.phase === 'ready' && this.elapsed === 0 && this.tutorial.scripted) this.render(0, 0)
  }
  private render(dt: number, prev: number) {
    const [tiles, threads, tray] = this.dynamic,
      g = tiles.graphics,
      f = threads.graphics
    const d = this.drag,
      t = this.elapsed,
      phase = this.phase,
      reduced = this.save.data.reduced
    const dragging = phase === 'drag' || (this.settling && !!d),
      intro = phase === 'intro',
      placing = phase === 'place'
    if (this.curtain) {
      if (!intro || t >= hemTime || reduced) {
        this.curtain.destroy()
        this.curtain = null
      } else {
        liftHem(this.curtain, t, Laya.stage.height / this.root.scaleY, -this.root.y / this.root.scaleY)
      }
    }
    const hit = dragging ? d.hit : placing ? this.rounds[0]?.hit : null
    // The drag plan is immutable until the pointer changes cells. The lighting
    // can stay in place while the preview, yarn spools and needle keep moving.
    const cacheTiles = phase === 'ready' || phase === 'over' || phase === 'drag'
    const lighting = hit?.count ? hit : null
    const reuse = cacheTiles && this.board === this.cachedBoard && lighting === this.cachedHit
    this.cachedBoard = cacheTiles ? this.board : null
    this.cachedHit = lighting
    if (!reuse) g.clear()
    if (f.cmds.length) f.clear()
    for (let i = 2; i < this.dynamic.length; i++) {
      if (this.dynamic[i] === this.dragNode && (dragging || phase === 'return')) continue
      const graphics = this.dynamic[i].graphics
      if (graphics.cmds.length) graphics.clear()
    }
    this.ribbon.begin()
    const zoom = phase === 'unravel' && this.unravel.round.reward.empty ? this.unravel.round.reward.level : 0
    const falling = phase === 'drop' && this.drop.focus
    const focus = falling ? wave(t / this.drop.duration) : 0
    camera(this.world, zoom ? t / this.unravel.duration : 0, zoom, this.save.data.shake, reduced, focus)
    // Quiet the outgoing threads quickly. They always fly down, even on an upward fall.
    this.effects.alpha = falling ? 1 - 0.95 * clamp(t / 190) * clamp((this.drop.duration - t) / 360) : 1
    tray.alpha = 1 - 0.55 * focus
    const face =
      intro || phase === 'flip' ? this.turn.draw(g, this.board, this.level.id, t, intro, reduced) : 'tiles'
    this.frame.visible = face !== 'turn'
    // Keep the 56 outline stitches behind the moving fabric in their own display list.
    const showPattern = face === 'pattern' || phase === 'knit'
    if (showPattern && !this.pattern.visible) {
      this.pattern.graphics.clear()
      patternFace(this.pattern.graphics, this.level.id, 0, 0, reduced)
    }
    this.pattern.visible = showPattern
    if (phase === 'knit') sewPattern(g, this.level.id, t, this.spools, this.ribbon, this.fx.quality)
    else if (phase === 'celebrate') patternFace(g, this.level.id, 1, t, reduced)
    else if (phase === 'unravel') {
      this.unravel.draw(g, f, t, prev, this.fx, this.tileBatch, this.threadBatch)
    } else if (phase === 'drop') this.drop.draw(g, t, prev, this.fx, reduced)
    else if (face === 'tiles' && !reuse) {
      const batch = dragging && hit?.count ? this.tileBatch : null
      const surface = batch || g
      this.litSpools = 0
      if (hit?.count) g.drawRect(47, layout.top, 656, 656, 'rgba(7,14,37,0.12)')
      for (let i = 0; i < 64; i++) {
        const c = this.board[i]
        if (c < 0) continue
        const active = hit?.count && hit.cells.indexOf(i) >= 0
        // Only the new stitches compress. Neighbours and highlighted lines stay anchored.
        const land =
          placing &&
          !reduced &&
          (shapes[d.piece.shape].offsets.indexOf(i - d.x - 8 * d.y) >= 0 || d.plan.echoes.indexOf(i) >= 0)
        const pulse = land
          ? wave(t / (a.place * 0.58)) * 0.07 - wave((t - a.place * 0.58) / (a.place * 0.42)) * 0.018
          : 0
        block(
          surface,
          c,
          X(i),
          Y(i) + pulse * 41,
          82 * (1 + pulse * 0.42),
          82 * (1 - pulse),
          hit?.count && !active ? 0.88 : 1,
        )
        if (active) this.litSpools |= 1 << c
      }
      batch?.flush(g)
      if (hit?.count && !dragging) tension(f, hit, t, reduced)
    }
    if (lighting && (phase === 'drag' || placing)) {
      for (const s of this.spools) if (this.litSpools & (1 << s.color)) s.wind(hit.count > 1 ? 0.54 : 0.28)
    }
    if (phase === 'drag') preview(this.previewLayer.graphics, d, reduced ? 0 : this.now)
    if (this.flights.length) {
      const trails = this.effects.graphics
      if (dragging) {
        trails.save()
        trails.alpha(0.48)
      }
      let alive = 0
      // The moving tail keeps less than 55% of the flight curve visible.
      // Keep full resolution for the long continuous strands used in knitting.
      const samples = Config.quality[this.fx.quality].samples
      this.ribbon.beginBatch(Math.max(10, Math.ceil(samples * 0.6)))
      for (const flight of this.flights) {
        if (flight.fly(trails, dt, this.spools, this.ribbon, this.fx)) this.flights[alive++] = flight
      }
      this.flights.length = alive
      this.ribbon.endBatch(trails)
      for (const flight of this.flights) flight.drawWave(trails, this.fx)
      if (dragging) trails.restore()
    }
    if (phase === 'unravel' && this.unravel.snip)
      drawScissors(this.effects.graphics, this.unravel.round.hit.rows[0], t, reduced)
    if (this.settling && dragging) preview(this.glint.graphics, d, reduced ? 0 : this.now)
    if (phase === 'unravel' && this.unravel.round.center != null)
      drawBallBurst(this.effects.graphics, this.unravel.round, t, this.ribbon, this.fx.quality, reduced)
    if (this.selectedTool === 4 && this.aimCell >= 0)
      previewBall(f, this.board, this.aimCell, reduced ? 0 : this.now)
    if (this.selectedTool === 0) {
      this.hand.forEach((piece, i) => {
        if (piece) hem(f, slotX(i) - 104, slotY() - 65, 208, 130, 30)
      })
    } else if (this.selectedTool === 3) {
      hem(f, layout.movesX - 118, layout.counterY - 36, 236, 72, 33)
    } else if (this.selectedTool === 2 && this.history.length) {
      const last = this.history[this.history.length - 1]
      for (const offset of shapes[last.hand[last.slot].shape].offsets) {
        const i = last.cell + offset
        pic(f, 'b' + last.hand[last.slot].color, X(i), Y(i), 80, 80, 0.68)
        hem(f, X(i) - 39, Y(i) - 39, 78, 78, 13)
      }
      hem(f, slotX(last.slot) - 104, slotY() - 65, 208, 130, 30)
      pic(f, 'rewindSpool', slotX(last.slot), slotY(), 78)
    }
    if (this.selectedTool === 1) {
      for (let i = 0; i < 8; i++) {
        if (this.board.slice(i * 8, i * 8 + 8).some((v) => v >= 0)) {
          const y = layout.top + i * 82 + 41
          if (this.aimCell >= 0) {
            if (this.aimCell >> 3 !== i) continue
            hem(f, 47, y - 40, 656, 80, 15)
            pic(f, 'sewnLine', 381, y, 634, 19)
          }
          pic(f, 'tool1', 37, y, this.aimCell >= 0 ? 68 : 48)
        }
      }
    }
    const cue = this.gravityCue
    const target = this.tutorial.target
    this.lessonBase.visible =
      !!target &&
      this.selectedTool < 0 &&
      (phase === 'ready' || (dragging && d.slot === target.slot && !d.valid))
    let hint = 0
    if (this.lessonBase.visible) {
      const motion = this.lessonMotion.graphics
      motion.clear()
      hint = this.tutorial.draw(
        this.lessonBase.graphics,
        motion,
        this.glint.graphics,
        this.hand[target.slot],
        dt,
        reduced,
        dragging,
      )
    }
    this.slots.forEach((slot, i) => {
      const p = this.hand[i]
      if (!p || this.toolFx.hides(i) || ((dragging || phase === 'return') && i === d.slot)) return slot.hide()
      const u = back((this.now - this.dealt - i * 80) / 260),
        h = i === target?.slot ? hint : 0,
        size = unit(p, u * (1 + h * 0.045))
      slot.draw(
        p,
        size,
        h,
        this.tutorial.lesson && i !== target.slot,
        this.save.data.skin,
      )
    })
    if (dragging || phase === 'return') {
      if (dragging) d.age += dt
      d.draw(this.dragNode, dragging ? -1 : t)
      if (dragging && hit?.count) {
        if (d.clearsBoard) {
          clearPreview(this.glint.graphics, d.age - d.changed, reduced)
        } else tension(this.glint.graphics, hit, d.age - d.changed, reduced)
      }
    }
    const overlay = this.trayOverlay.graphics
    const edge = dragging && !this.released ? d.weave.direction : null
    if (!edge || edge !== this.litEdge) {
      if (overlay.cmds.length) overlay.clear()
      if (edge) inspectGravity(overlay, edge)
      this.litEdge = edge
    }
    this.trayOverlay.alpha = edge ? clamp(d.age / 95) * (hit?.count ? 1 : 0.52) : 1
    const weaveTime = reduced ? 0 : this.now
    if (this.settling && !dragging && !falling) {
      this.weaveView.node.visible = false
      // A new tray can already be ready for buffered input while the old one is still falling.
      settlingWeave(f, overlay, this.rounds[this.roundIndex].weave, this.weave, weaveTime)
    } else if (
      face === 'tiles' &&
      (intro || dragging || placing || phase === 'ready' || phase === 'return' || phase === 'tool')
    ) {
      this.weaveView.draw(
        placing ? d.weave : this.weave,
        (dragging && d.valid) || placing ? d.plan : phase === 'ready' ? this.tutorial.demonstration : null,
        weaveTime,
        placing,
      )
    } else this.weaveView.node.visible = false
    // Finish the old tray's cascades before illustrating the change of gravity.
    if (cue && phase === 'ready') {
      const duration = cue === 'point' ? directionDuration : turnDuration
      if (t >= duration || this.selectedTool >= 0) this.gravityCue = null
      else if (cue === 'point')
        pointGravity(this.weaveView.overlay, this.weave.direction, t / duration, reduced)
      else showTurn(this.weaveView.overlay, cue, t / duration, reduced)
    }
    if (phase === 'knit' && this.threadBatch)
      drawUnwinding(this.spools, this.spoolLayers, dt, reduced, this.threadBatch)
    else {
      for (const s of this.spools)
        s.draw(this.spoolLayers[s.color].graphics, dt, reduced, phase === 'flip' ? t : -1)
    }
    this.toolFx.draw(this.effects.graphics, dt, t, this.hand, this.ribbon, this.fx, reduced)
    this.fx.draw(this.effects.graphics, dt, dragging, !this.guidedClear || this.fx.notice.text === 'Perfect!')
    if (this.revival) {
      this.journey.release(t)
      this.revival.draw(t, this.hand, reduced)
    }
    const pending = this.revival ? this.revival.pending(t) : this.toolFx.pendingMoves
    this.hud.update(this.moves - pending)
    const pop = 1 + (this.revival?.extra ? wave((t - 1240) / 350) : this.toolFx.movePulse) * 0.18
    this.hud.counter.scale(pop, pop)
    this.tools.node.alpha = this.tutorial.lesson ? 0.22 : 1
    this.tools.update(this.uses, this.selectedTool, this.history.length > 0, this.toolFx, this.now, reduced)
  }
}
