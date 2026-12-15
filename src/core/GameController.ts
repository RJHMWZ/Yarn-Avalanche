import { Level, startLevel, last, starsForWin } from './Levels'
import { Journey } from '../ui/Journey'
import { ToolBar } from '../ui/ToolBar'
import { BoardTurn, previewTime, returnTime } from '../board/BoardTurn'
import { patternFace, sewingTime, sewPattern } from '../character/Pattern'
import { back, Config, clamp, Random, wave } from './GameConfig'
import { Board, place, playable } from '../board/BoardModel'
import { generate, Piece, shapes } from '../board/PieceGenerator'
import { resolve, Round } from '../board/CascadeSystem'
import { DropView } from '../board/BoardView'
import { DragController, drawPiece, unit } from '../input/DragController'
import { preview, tension, clearPreview } from '../input/PlacementPreview'
import { FirstExperienceController } from '../tutorial/FirstExperienceController'
import { AudioManager, SaveManager } from '../services/AudioManager'
import { camera } from '../feedback/CameraEffects'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { YarnUnravelSystem } from '../yarn/YarnUnravelSystem'
import { YarnSpool } from '../yarn/YarnSpool'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { KnittingSystem } from '../character/KnittingSystem'
import { GameHUD, menuRows, navigationY, resumeY } from '../ui/GameHUD'
import { layer, layout, block, pic, slotX, X, Y } from '../ui/Art'
type Phase =
  | 'home'
  | 'album'
  | 'win'
  | 'intro'
  | 'ready'
  | 'drag'
  | 'return'
  | 'place'
  | 'unravel'
  | 'drop'
  | 'collect'
  | 'flip'
  | 'knit'
  | 'celebrate'
  | 'over'
const a = Config.anim
export class GameController {
  journey: Journey
  tools: ToolBar
  level: Level
  moves = 0
  uses: number[] = []
  cutting = false
  history: {
    board: Board
    hand: Piece[]
    score: number
    streak: number
    seed: number
    yarn: number
    wraps: number[]
  }[] = []
  glint: Laya.Sprite
  root: Laya.Sprite
  bg: Laya.Sprite
  private turn = new BoardTurn()
  frame: Laya.Sprite
  world: Laya.Sprite
  effects: Laya.Sprite
  dragNode: Laya.Sprite
  dynamic: Laya.Sprite[]
  save = new SaveManager()
  audio = new AudioManager(this.save)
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
  elapsed = 0
  now = 0
  paused = false
  score = 0
  dealt = 0
  cachedBoard: Board = null
  acc = 0
  constructor(private host: Laya.Sprite) {
    const st = Laya.stage,
      E = Laya.Event
    st.designWidth = 750
    st.designHeight = 1334
    st.scaleMode = Laya.Stage.SCALE_FULL
    st.on(E.RESIZE, this, this.resize)
    st.on(E.BLUR, this, this.cancel)
    st.on(E.VISIBILITY_CHANGE, this, this.visibility)
    st.on(E.MOUSE_OUT, this, this.out)
    st.on(E.MOUSE_DOWN, this, this.down)
    st.on(E.MOUSE_MOVE, this, this.move)
    st.on(E.MOUSE_UP, this, this.up)
    this.home()
    Laya.timer.frameLoop(1, this, this.tick)
  }
  destroy() {
    Laya.stage.offAllCaller(this)
    Laya.timer.clearAll(this)
    this.audio.reset()
    this.root.destroy()
    this.bg.destroy()
  }
  private home() {
    this.restart(Math.min(last, this.save.data.cleared + 1), true)
  }
  restart(id = this.level.id, home = false) {
    const start = startLevel(id)
    this.level = start.level
    this.moves = this.level.moves
    this.uses = this.level.boosts.slice()
    this.history = []
    this.flights = []
    this.released = false
    this.cutting = false
    this.cachedBoard = null
    this.audio.reset()
    if (this.root) {
      this.root.destroy()
      this.bg.destroy()
    }
    this.bg = layer(this.host)
    this.root = layer(this.host)
    const play = layer(this.root)
    play.visible = !home
    this.hud = new GameHUD(play, this.save, id)
    this.world = layer(play)
    this.frame = layer(this.world)
    const tiles = layer(this.world),
      threads = layer(this.world),
      tray = layer(play)
    this.effects = layer(play)
    this.fx = new FeedbackSystem(play, this.audio, this.save)
    this.dragNode = layer(play)
    this.glint = layer(play)
    this.tools = new ToolBar(play)
    this.journey = new Journey(this.root, this.save)
    this.hud.buildPanel(this.root)
    this.dynamic = [tiles, threads, tray, this.effects, this.dragNode, this.glint]
    this.knit = new KnittingSystem(this.level.goal)
    this.spools = Config.colors.map(
      (_, i) =>
        new YarnSpool(i, Math.floor((this.level.goal + Config.colors.length - 1 - i) / Config.colors.length)),
    )
    this.rng = start.rng
    this.tutorial = new FirstExperienceController(id)
    this.tools.node.visible = !this.tutorial.scripted
    this.streak = this.score = this.now = this.acc = 0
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
    }
  }
  private resize() {
    this.cancel()
    this.cachedBoard = null
    const w = Laya.stage.width,
      h = Laya.stage.height
    const api = (globalThis as any).tt
    const info = api?.getSystemInfoSync?.(),
      safe = info?.safeArea
    const top = safe ? (safe.top * h) / info.screenHeight : 0,
      bottom = safe ? h * (1 - safe.bottom / info.screenHeight) : 0
    const s = Math.min(w / 750, (h - top - bottom) / 1318)
    const extra = clamp((h - top - bottom) / s - 1334, -16, 340)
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
    this.tools.layout()
    const g = this.bg.graphics
    g.clear()
    const bw = Math.max(w, (h * 750) / 1334)
    pic(g, 'cloth', w / 2, h / 2, bw, (bw * 1334) / 750)
    this.frame.graphics.clear()
    pic(this.frame.graphics, 'board', 375, layout.top + 328, 736)
    this.hud.layout()
    if (this.paused && this.phase !== 'home') this.render(0, this.elapsed)
  }
  private out(e: Laya.Event) {
    if (e.nativeEvent?.type === 'mouseout') this.cancel()
  }
  private visibility() {
    if (!Laya.stage.isVisibility) this.cancel()
  }
  private cancel() {
    if (this.phase === 'drag' || this.settling) {
      this.drag = null
      this.released = false
      if (!this.settling) this.enter('ready')
    }
  }
  private enter(state: Phase) {
    this.phase = state
    this.elapsed = 0
  }
  private down(e: Laya.Event) {
    const x = (e.stageX - this.root.x) / this.root.scaleX,
      y = (e.stageY - this.root.y) / this.root.scaleY
    const py = y - layout.mid
    if (this.paused) {
      if (x < 130 || x > 620) return
      if (Math.abs(py - resumeY) < 50) {
        this.paused = false
        this.hud.show('')
        this.audio.music()
        return
      }
      if (Math.abs(py - navigationY) < 38 && this.phase !== 'home') {
        if (x < 375) this.restart()
        else this.home()
        return
      }
      const row = menuRows.find(({ y }) => Math.abs(py - y) < 40)
      if (!row) return
      const d = this.save.data
      d[row.key] = !d[row.key]
      if (row.key === 'music' && !d.music) this.audio.reset()
      this.save.save()
      this.audio.play('Snap')
      this.hud.panelMode = ''
      this.hud.show(this.phase === 'home' ? 'settings' : 'pause')
      return
    }
    if (this.phase === 'home') {
      if (Math.hypot(x - 84, py - 83) < 60) this.pause()
      else if (Math.abs(x - 375) < 252 && Math.abs(py - this.journey.playY) < 67) this.restart()
      else if (Math.abs(x - 375) < 237 && Math.abs(py - this.journey.bookY) < 63) {
        this.enter('album')
        this.journey.album(Math.floor((this.level.id - 1) / 10))
        this.audio.play('Knit')
      }
      return
    }
    if (this.phase === 'album') {
      if (Math.hypot(x - 84, py - 83) < 62) {
        this.enter('home')
        this.journey.home()
        return
      }
      if (Math.abs(py - 1224) < 70 && Math.abs(Math.abs(x - 375) - 195) < 70) {
        this.journey.album(this.journey.page + (x > 375 ? 1 : -1))
        this.audio.play('Knit')
        return
      }
      const col = x >= 375 ? 1 : 0,
        row = Math.round((py - 285) / 186)
      if (row < 0 || row >= 5 || Math.abs(py - 285 - row * 186) > 89 || Math.abs(x - 201 - col * 348) > 169)
        return
      const id = this.journey.page * 10 + row * 2 + col + 1
      if (id <= this.save.data.cleared + 1) this.restart(id)
      else this.audio.play('Invalid')
      return
    }
    if (this.phase === 'win' || this.phase === 'over') {
      if (this.elapsed < 360 || Math.abs(x - 375) > 243) return
      if (Math.abs(py - 948) < 65) {
        if (this.phase === 'over') this.revive()
        else if (this.level.id < last) this.restart(this.level.id + 1)
        else {
          this.home()
          this.enter('album')
          this.journey.album(4)
        }
      } else if (Math.abs(py - 1064) < 48 && (this.phase === 'win' || Math.abs(x - 375) < 150)) {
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
      if (this.drag || !this.moves || Math.abs(y - layout.tray) > layout.trayHeight / 2) return
      const remaining = this.rounds.slice(this.roundIndex + (this.phase === 'drop' ? 1 : 0))
      if (this.knit.total + remaining.reduce((sum, r) => sum + r.hit.cells.length, 0) >= this.level.goal)
        return
      board = this.rounds[this.rounds.length - 1].drop.next
      if (!playable(board, this.hand)) return
    }
    if (!this.tutorial.scripted && y >= layout.tools - 52 && y <= layout.tools + 55) {
      const i = Math.round((x - 110) / 177)
      if (i >= 0 && i < 4 && Math.abs(x - 110 - 177 * i) < 72) this.boost(i)
      return
    }
    if (this.cutting) {
      const row = Math.floor((y - layout.top) / 82)
      if (
        row >= 0 &&
        row < 8 &&
        x >= 47 &&
        x <= 703 &&
        this.board.slice(8 * row, 8 * row + 8).some((v) => v >= 0)
      ) {
        this.cutting = false
        this.uses[1]--
        this.history = []
        this.rounds = resolve(this.board, this.rng, row).rounds
        this.roundIndex = 0
        this.tutorial.setStep(-1)
        this.audio.play('Snip')
        this.clear()
      } else {
        this.cutting = false
        this.audio.play('Invalid')
      }
      return
    }
    if (Math.abs(y - layout.tray) > layout.trayHeight / 2) return
    const slot = Math.round((x - 145) / 230),
      p = this.hand[slot]
    if (!p || (this.tutorial.scripted && slot !== this.tutorial.target?.slot)) return
    this.audio.music()
    this.audio.play('Pickup')
    this.drag = new DragController(p, slot, e.touchId, board)
    if (!this.settling) this.enter('drag')
    this.move(e)
  }
  private pause() {
    this.cancel()
    this.paused = true
    this.hud.show(this.phase === 'home' ? 'settings' : 'pause')
    this.audio.music(false)
  }
  private boost(i: number) {
    if (!this.uses[i] || (i === 2 && !this.history.length)) {
      this.audio.play('Invalid')
      return
    }
    if (i === 1) {
      this.cutting = !this.cutting
      if (this.cutting) this.fx.popup('Tap a row to snip', layout.top + 145, 38)
      this.audio.play('Pickup')
      return
    }
    this.cutting = false
    if (i === 0) {
      const free = this.hand.map(Boolean)
      let hand: Piece[]
      for (let n = 0; n < 24; n++) {
        const next = generate(this.rng, this.level.weights)
        hand = free.map((v, j) => (v ? next[j] : null))
        if (playable(this.board, hand) && hand.some((p, j) => p && p.shape !== this.hand[j].shape)) break
      }
      if (!playable(this.board, hand)) {
        this.audio.play('Invalid')
        return
      }
      this.hand = hand
      this.history = []
      this.dealt = this.now
      this.tutorial.setStep(-1)
    } else if (i === 2) {
      const prev = this.history.pop()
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
      this.score = prev.score
      this.streak = prev.streak
      this.dealt = this.now
    } else this.moves += 5
    this.uses[i]--
    this.audio.play(['Shuffle', 'Snip', 'Undo', 'Combo1'][i])
    this.fx.burst(375, layout.tray, 2, 24, 7)
    this.fx.popup(['Fresh pieces!', '', 'One step back', '+5 moves'][i], layout.top + 334)
  }
  private move(e: Laya.Event) {
    const d = this.drag
    if (!d || this.released || (this.phase !== 'drag' && !this.settling) || e.touchId !== d.id) return
    const x = (e.stageX - this.root.x) / this.root.scaleX,
      y = (e.stageY - this.root.y) / this.root.scaleY
    const target = this.tutorial.target
    if (this.tutorial.scripted && target) {
      const shape = shapes[d.piece.shape]
      const cx = 47 + (target.x + shape.w / 2) * 82
      const cy = layout.top + (target.y + shape.h / 2) * 82
      if (Math.abs(x - cx) < 70 && y >= cy - 26 && y <= cy + Config.anim.lift + 54) {
        if (d.move(cx, cy + Config.anim.lift)) this.audio.play('Snap')
      } else {
        d.move(x, y)
        d.valid = false
        d.hit = null
      }
    } else if (d.move(x, y)) this.audio.play('Snap')
  }
  private up(e: Laya.Event) {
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
      this.audio.play('Invalid')
      this.enter('return')
      return
    }
    this.history.push({
      board: this.board,
      hand: this.hand.slice(),
      score: this.score,
      streak: this.streak,
      seed: this.rng.seed,
      yarn: this.knit.total,
      wraps: this.spools.map((s) => s.wraps + s.pending),
    })
    if (this.history.length > 2) this.history.shift()
    this.moves--
    this.board = place(this.board, d.piece, d.x, d.y)
    this.hand[d.slot] = null
    this.addScore(shapes[d.piece.shape].offsets.length * Config.score.place)
    this.rounds = resolve(this.board, this.rng).rounds
    if (!this.rounds.length) this.streak = 0
    this.roundIndex = 0
    this.tutorial.setStep(this.tutorial.scripted ? this.level.moves - this.moves : -1)
    if (this.level.id === 1 && this.rounds.length) {
      this.save.data.guide = true
      this.save.save()
    }
    this.audio.play('Place')
    this.enter('place')
    for (const i of shapes[d.piece.shape].offsets) {
      const j = i + d.x + 8 * d.y
      this.fx.burst(X(j), Y(j), d.piece.color, 4, 0)
    }
  }
  private addScore(n: number) {
    this.score += n
    if (this.score > this.save.data.best) {
      this.save.data.best = this.score
      this.save.save()
    }
  }
  private clear() {
    const r = this.rounds[this.roundIndex]
    this.unravel = new YarnUnravelSystem(r, this.level.id <= 3 && this.knit.total === 0, this.spools)
    if (this.roundIndex === 0) {
      this.drag = null
      if (
        !this.hand.some(Boolean) &&
        this.moves > 0 &&
        this.knit.total + this.rounds.reduce((sum, round) => sum + round.hit.cells.length, 0) <
          this.level.goal
      ) {
        this.hand = generate(this.rng, this.level.weights)
        this.dealt = this.now
      }
    }
    this.flights.push(this.unravel)
    this.fx.clear(r, ++this.streak, this.roundIndex === this.rounds.length - 1)
    this.enter('unravel')
  }
  private finish() {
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
      this.enter(this.flights.length ? 'collect' : 'flip')
      return
    }
    if (!this.hand.some(Boolean)) {
      this.hand = generate(this.rng, this.level.weights)
      this.dealt = this.now
    }
    if (this.moves <= 0 || !playable(this.board, this.hand)) {
      if (this.flights.length) this.enter('collect')
      else this.result(false)
    } else this.enter('ready')
  }
  private revive() {
    this.audio.reset()
    if (this.moves <= 0) this.moves = 5
    if (!playable(this.board, this.hand)) {
      // A settled board always has a free cell, even if no larger shape fits.
      this.hand = this.hand.map((p, i) => ({ shape: 'one', color: p ? p.color : i }))
      this.dealt = this.now
    }
    this.journey.node.visible = false
    this.enter('ready')
    this.audio.music()
    this.audio.play('Snap')
    this.fx.burst(375, layout.tray, 2, 20, 7)
  }
  private result(win: boolean) {
    const id = this.level.id,
      d = this.save.data
    const stars = starsForWin(id, this.moves)
    this.enter(win ? 'win' : 'over')
    if (win) {
      d.cleared = Math.max(d.cleared, id)
      d.stars[id - 1] = Math.max(d.stars[id - 1], stars)
      this.save.save()
      this.audio.play('Victory')
    } else this.audio.play('Defeat')
    this.audio.music(false)
    this.journey.result(win, this.level, this.knit.total, this.moves, stars)
  }
  private tick() {
    if (this.paused) return
    this.acc += Math.min(64, Laya.timer.delta)
    if (this.acc < 1000 / Config.quality[this.save.data.quality].fps - 1.5) return
    const dt = this.acc
    this.acc = 0
    const prev = this.elapsed
    this.elapsed += dt
    this.now += dt
    if (this.phase === 'home' || this.phase === 'album' || this.phase === 'win' || this.phase === 'over') {
      this.journey.draw(dt)
      return
    }
    this.render(dt, prev)
    const t = this.elapsed
    switch (this.phase) {
      case 'intro':
        if (t >= previewTime) this.enter('ready')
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
          this.audio.play('Unravel')
        }
        if (prev < 330 && t >= 330) {
          this.audio.play(
            'Combo' + Math.min(4, Math.max(this.streak - 1, r.reward.level - 1 + 2 * (r.reward.chain - 1))),
          )
          if (r.reward.level === 5) this.fx.burst(375, layout.top + 385, 0, 75, 7)
        }
        if (t >= u.duration) {
          if (r.reward.level === 5) for (const s of this.spools) s.wind(2)
          this.addScore(r.reward.points)
          this.knit.add(r.hit.cells.length)
          this.knit.shown = this.knit.total
          this.drop = new DropView(r)
          this.enter('drop')
          if (this.drop.duration) this.audio.play('Fall')
        }
        break
      }
      case 'drop':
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
        if (t >= returnTime) {
          for (const s of this.spools) s.beginUnwind()
          this.enter('knit')
        }
        break
      case 'knit':
        if (Math.floor(prev / Config.feedback.needle) !== Math.floor(t / Config.feedback.needle))
          this.audio.play('Knit')
        if (t >= sewingTime) {
          this.audio.play('Complete')
          this.fx.burst(375, layout.top + 330, 2, 62, 7)
          this.enter('celebrate')
        }
        break
      case 'celebrate':
        if (t >= Config.feedback.celebrate) this.result(true)
        break
    }
  }
  private render(dt: number, prev: number) {
    const [tiles, threads, tray] = this.dynamic,
      g = tiles.graphics,
      f = threads.graphics,
      b = tray.graphics
    const idle = this.phase === 'ready' || this.phase === 'over'
    const reuse = idle && this.board === this.cachedBoard
    this.cachedBoard = idle ? this.board : null
    for (const n of this.dynamic) if (n !== tiles || !reuse) n.graphics.clear()
    this.ribbon.begin()
    const d = this.drag,
      t = this.elapsed,
      phase = this.phase,
      reduced = this.save.data.reduced
    const dragging = phase === 'drag' || (this.settling && !!d),
      intro = phase === 'intro',
      placing = phase === 'place'
    const hit = dragging ? d.hit : placing ? this.rounds[0]?.hit : null
    const zoom = phase === 'unravel' ? this.unravel.round.reward.level : 0
    camera(this.world, zoom ? t / this.unravel.duration : 0, zoom, this.save.data.shake, reduced, 1)
    const face =
      intro || phase === 'flip' ? this.turn.draw(g, this.board, this.level.id, t, intro, reduced) : 'tiles'
    this.frame.visible = face !== 'turn'
    if (face === 'pattern') patternFace(g, this.level.id, 0, 0, reduced)
    else if (phase === 'knit') sewPattern(g, this.level.id, t, this.spools, this.ribbon, this.fx.quality)
    else if (phase === 'celebrate') patternFace(g, this.level.id, 1, t, reduced)
    else if (phase === 'unravel') this.unravel.draw(g, f, t, prev, this.fx)
    else if (phase === 'drop') this.drop.draw(g, t, prev, this.fx)
    else if (face === 'tiles' && !reuse) {
      if (hit?.count) g.drawRect(47, layout.top, 656, 656, 'rgba(7,14,37,0.12)')
      for (let i = 0; i < 64; i++) {
        const c = this.board[i]
        if (c < 0) continue
        const active = hit?.count && hit.cells.indexOf(i) >= 0
        const stretch = active
          ? 0.052 +
            0.022 * Math.sin(this.now * 0.014 - (hit.rows.indexOf(i >> 3) >= 0 ? i % 8 : 7 - (i >> 3)) * 0.8)
          : 0
        const land = placing && shapes[d.piece.shape].offsets.indexOf(i - d.x - 8 * d.y) >= 0
        const pulse = land ? wave(t / a.place) * 0.105 : 0
        const ripple =
          placing && !land ? wave((t - Math.hypot((i % 8) - d.x, (i >> 3) - d.y) * 29) / 110) * 0.055 : 0
        const size = 82 * (1 + stretch + ripple)
        block(
          g,
          c,
          X(i),
          Y(i) + pulse * 34,
          size * (1 + pulse),
          size * (1 - pulse),
          hit?.count && !active ? 0.88 : 1,
        )
        if (active) {
          this.spools[c].wind(hit.count > 1 ? 0.54 : 0.28)
          const row = hit.rows.indexOf(i >> 3) >= 0
          const u = ((this.now * 0.16) % 82) - 41
          pic(g, 'halo', X(i) + (row ? u : 0), Y(i) + (row ? 0 : -u), row ? 28 : 70, row ? 70 : 28, 0.26)
        }
      }
      if (dragging) preview(g, d, this.now)
      if (hit?.count && !dragging) tension(f, hit, t)
    }
    if (this.flights.length) {
      const trails = this.effects.graphics
      if (dragging) {
        trails.save()
        trails.alpha(0.48)
      }
      this.flights = this.flights.filter((flight) =>
        flight.fly(trails, dt, this.spools, this.ribbon, this.fx),
      )
      if (dragging) trails.restore()
    }
    if (this.settling && dragging) preview(this.glint.graphics, d, this.now)
    if (this.cutting) {
      for (let i = 0; i < 8; i++) {
        if (this.board.slice(i * 8, i * 8 + 8).some((v) => v >= 0)) {
          const y = layout.top + i * 82 + 41
          pic(f, 'badge1', 54, y, 53, 54)
          pic(f, 'icon2', 54, y, 36, 34)
          for (let j = 0; j < 19; j++) f.drawLine(89 + j * 32, y, 104 + j * 32, y, '#ffedac', 3)
        }
      }
    }
    const target = this.tutorial.target
    const hint =
      target && !this.cutting && (phase === 'ready' || (dragging && d.slot === target.slot && !d.valid))
        ? this.tutorial.draw(b, this.glint.graphics, this.hand[target.slot], dt, reduced, dragging)
        : 0
    this.hand.forEach((p, i) => {
      if (!p || ((dragging || phase === 'return') && i === d.slot)) return
      const u = back((this.now - this.dealt - i * 80) / 260),
        h = i === target?.slot ? hint : 0
      if (h) pic(b, 'halo', slotX(i), layout.tray, 222, 220, h)
      drawPiece(b, p, slotX(i), layout.tray - h * 14, unit(p) * u * (1 + h * 0.045), 1 + h)
      if (h) pic(b, 'shine', slotX(i) + 51, layout.tray - 61, 33 * h)
    })
    if (dragging || phase === 'return') {
      if (dragging) d.age += dt
      d.draw(this.dragNode, dragging ? -1 : t)
      if (dragging && hit?.count) {
        if (d.clearsBoard) {
          const shape = shapes[d.piece.shape]
          clearPreview(
            this.glint.graphics,
            47 + (d.x + shape.w / 2) * 82,
            layout.top + (d.y + shape.h / 2) * 82,
            d.age - d.changed,
            reduced,
          )
        } else tension(this.glint.graphics, hit, d.age - d.changed)
      }
    }
    for (const s of this.spools) s.draw(b, dt, reduced)
    this.fx.draw(this.effects.graphics, dt)
    this.hud.update(this.save.data.best, this.moves, dt)
    this.tools.update(this.uses, this.cutting, this.history.length > 0)
  }
}
