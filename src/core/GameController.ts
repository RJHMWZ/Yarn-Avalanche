import { Level, startLevel, last } from './Levels'
import { Journey } from '../ui/Journey'
import { ToolBar } from '../ui/ToolBar'
import { drawPattern } from '../character/Pattern'
import { back, Config, clamp, Random, wave, ease } from './GameConfig'
import { Board, place, playable } from '../board/BoardModel'
import { generate, Piece, shapes } from '../board/PieceGenerator'
import { resolve, Round } from '../board/CascadeSystem'
import { DropView } from '../board/BoardView'
import { DragController, drawPiece, unit } from '../input/DragController'
import { preview, tension } from '../input/PlacementPreview'
import { FirstExperienceController } from '../tutorial/FirstExperienceController'
import { AudioManager, SaveManager } from '../services/AudioManager'
import { camera } from '../feedback/CameraEffects'
import { FeedbackSystem } from '../feedback/FeedbackSystem'
import { YarnUnravelSystem } from '../yarn/YarnUnravelSystem'
import { YarnSpool } from '../yarn/YarnSpool'
import { YarnRibbon } from '../yarn/YarnRibbon'
import { KnittingSystem } from '../character/KnittingSystem'
import { CatAnimator } from '../character/CatAnimator'
import { GameHUD } from '../ui/GameHUD'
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
  history: { board: Board; hand: Piece[]; score: number; seed: number; yarn: number; chain: number }[] = []
  glint: Laya.Sprite
  root: Laya.Sprite
  bg: Laya.Sprite
  frame: Laya.Sprite
  world: Laya.Sprite
  catNode: Laya.Sprite
  meter: Laya.Sprite
  effects: Laya.Sprite
  dragNode: Laya.Sprite
  dynamic: Laya.Sprite[]
  save = new SaveManager()
  audio = new AudioManager(this.save)
  hud: GameHUD
  fx: FeedbackSystem
  cat: CatAnimator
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
  unravel: YarnUnravelSystem
  drop: DropView
  phase: Phase
  elapsed = 0
  now = 0
  paused = false
  score = 0
  maxChain = 0
  dealt = 0
  cachedBoard: Board = null
  startKnit = 0
  knitColors: number[] = []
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
    this.hud = new GameHUD(play, this.save)
    this.catNode = layer(play)
    this.meter = layer(play)
    this.world = layer(play)
    this.frame = layer(this.world)
    const tiles = layer(this.world),
      threads = layer(this.world),
      tray = layer(play)
    this.effects = layer(play)
    this.fx = new FeedbackSystem(play, this.audio, this.save)
    this.dragNode = layer(play)
    this.glint = layer(play)
    this.tools = new ToolBar(play, this.level)
    this.journey = new Journey(this.root, this.save)
    this.hud.buildPanel(this.root)
    this.dynamic = [tiles, threads, tray, this.effects, this.dragNode, this.catNode, this.meter, this.glint]
    this.cat = new CatAnimator()
    this.knit = new KnittingSystem(this.level.goal)
    this.spools = Config.colors.map((_, i) => new YarnSpool(i))
    this.rng = start.rng
    this.tutorial = new FirstExperienceController(id === 1 && !this.save.data.guide)
    this.score = this.now = this.maxChain = this.acc = 0
    this.dealt = 380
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
    layout.top = 260 + extra * 0.39
    layout.spool = 983 + extra * 0.56
    layout.tray = 1113 + extra * 0.75
    layout.tools = 1247 + extra * 0.93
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
    if (this.phase === 'drag') {
      this.drag = null
      this.enter('ready')
      this.cat.look = 0
      this.cat.react('Idle')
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
      if (py > 851 && py < 952) {
        this.paused = false
        this.hud.show('')
        this.audio.music()
        return
      }
      if (py > 954 && py < 1040 && this.phase !== 'home') {
        if (x < 375) this.restart()
        else this.home()
        return
      }
      const j = Math.round((py - 465) / 76),
        d = this.save.data
      if (j < 0 || j > 4) return
      const key = (['music', 'sound', 'shake', 'reduced'] as const)[j]
      if (j === 4) d.quality = (d.quality + 1) % 3
      else d[key] = !d[key]
      this.save.save()
      this.audio.play('Snap')
      this.hud.panelMode = ''
      this.hud.show(this.phase === 'home' ? 'settings' : 'pause')
      return
    }
    if (this.phase === 'home') {
      if (Math.hypot(x - 663, py - 83) < 60) this.pause()
      else if (Math.abs(x - 375) < 260 && Math.abs(py - 838) < 78) this.restart()
      else if ((Math.abs(x - 375) < 230 && Math.abs(py - 989) < 60) || Math.abs(py - 1180) < 100) {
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
        if (this.phase === 'over') this.restart()
        else if (this.level.id < last) this.restart(this.level.id + 1)
        else {
          this.home()
          this.enter('album')
          this.journey.album(4)
        }
      } else if (Math.abs(py - 1064) < 48) this.home()
      return
    }
    if (this.phase === 'drag' || this.phase === 'return') return
    if (Math.hypot(x - 670, y - layout.head - 107) < 54) {
      this.pause()
      return
    }
    if (this.phase !== 'ready') return
    if (y >= layout.tools - 52 && y <= layout.tools + 84) {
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
        this.tutorial.enabled = false
        this.audio.play('Snip')
        this.clear()
      } else {
        this.cutting = false
        this.audio.play('Invalid')
      }
      return
    }
    if (Math.abs(y - layout.tray) > 84) return
    const slot = Math.round((x - 145) / 230),
      p = this.hand[slot]
    if (!p) return
    this.audio.music()
    this.audio.play('Pickup')
    this.drag = new DragController(p, slot, e.touchId, this.board)
    this.enter('drag')
    this.move(e)
  }
  private pause() {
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
      this.tutorial.enabled = false
    } else if (i === 2) {
      const prev = this.history.pop()
      this.board = prev.board
      this.hand = prev.hand
      this.rng.seed = prev.seed
      this.knit.shown = this.knit.total = prev.yarn
      this.moves++
      this.score = prev.score
      this.maxChain = prev.chain
      this.dealt = this.now
    } else this.moves += 5
    this.uses[i]--
    this.audio.play(['Shuffle', 'Snip', 'Undo', 'Combo1'][i])
    this.fx.burst(375, layout.tray, 2, 24, 7)
    this.fx.popup(['Fresh pieces!', '', 'One step back', '+5 moves'][i], layout.top + 334)
  }
  private move(e: Laya.Event) {
    const d = this.drag
    if (this.phase !== 'drag' || e.touchId !== d.id) return
    const x = (e.stageX - this.root.x) / this.root.scaleX,
      y = (e.stageY - this.root.y) / this.root.scaleY
    if (d.move(x, y)) this.audio.play('Snap')
    this.cat.look = clamp((x - 375) / 280, -1, 1)
    this.cat.react(d.hit?.count ? 'Excited' : 'LookAtPiece')
  }
  private up(e: Laya.Event) {
    if (this.phase !== 'drag' || e.touchId !== this.drag.id) return
    if (e.nativeEvent?.type === 'touchcancel') {
      this.cancel()
      return
    }
    this.move(e)
    const d = this.drag
    this.cat.look = 0
    this.cat.react('Idle')
    if (!d.valid) {
      this.audio.play('Invalid')
      this.enter('return')
      return
    }
    this.history.push({
      board: this.board,
      hand: this.hand.slice(),
      score: this.score,
      seed: this.rng.seed,
      yarn: this.knit.total,
      chain: this.maxChain,
    })
    if (this.history.length > 2) this.history.shift()
    this.moves--
    this.board = place(this.board, d.piece, d.x, d.y)
    this.hand[d.slot] = null
    this.addScore(shapes[d.piece.shape].offsets.length * Config.score.place)
    this.rounds = resolve(this.board, this.rng).rounds
    this.roundIndex = 0
    this.tutorial.enabled = false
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
    this.unravel = new YarnUnravelSystem(r, this.tutorial.time > 0 && this.knit.total === 0)
    this.fx.clear(r)
    this.enter('unravel')
    this.maxChain = Math.max(this.maxChain, r.reward.chain)
    this.cat.react(
      r.reward.level === 5
        ? 'Celebrate'
        : r.reward.level >= 4
          ? 'Jump'
          : r.reward.chain > 1
            ? 'Surprise'
            : 'Happy',
    )
  }
  private finish() {
    this.drag = null
    this.rounds = []
    this.cat.react('Idle')
    if (this.knit.total >= this.level.goal) {
      this.result(true)
      return
    }
    if (!this.hand.some(Boolean)) {
      this.hand = generate(this.rng, this.level.weights)
      this.dealt = this.now
    }
    if (this.moves <= 0 || !playable(this.board, this.hand)) this.result(false)
    else this.enter('ready')
  }
  private result(win: boolean) {
    const id = this.level.id,
      d = this.save.data
    const stars =
      1 + Number(this.moves >= this.level.moves * 0.12) + Number(this.moves >= this.level.moves * 0.25)
    this.enter(win ? 'win' : 'over')
    if (win) {
      d.cleared = Math.max(d.cleared, id)
      d.stars[id - 1] = Math.max(d.stars[id - 1], stars)
      this.save.save()
      this.audio.play('Stars' + stars)
    } else this.audio.play('GameOver')
    this.audio.music(false)
    this.cat.react(win ? 'Celebrate' : 'Sad')
    this.journey.result(win, this.level, this.score, this.maxChain, this.knit.total, this.moves, stars)
  }
  private get shortKnit() {
    return this.rounds.length === 1 && this.knit.total < this.knit.goal
  }
  private get knitDuration() {
    return this.shortKnit ? Config.feedback.fastKnit : a.knit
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
      if (this.phase === 'win' || this.phase === 'over') {
        this.catNode.graphics.clear()
        if (this.level.id === 1) this.cat.draw(this.catNode, dt, this.knit, false, this.save.data.reduced)
        else
          drawPattern(
            this.catNode,
            this.level.id,
            this.knit.total / this.level.goal,
            this.now,
            false,
            this.save.data.reduced,
          )
      }
      this.journey.draw(dt)
      return
    }
    this.render(dt, prev)
    const t = this.elapsed
    switch (this.phase) {
      case 'intro':
        if (t > 775) this.enter('ready')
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
          this.audio.play('Spool')
        }
        if (prev < 330 && t >= 330) {
          this.audio.play('Combo' + Math.min(4, r.reward.level - 1 + 2 * (r.reward.chain - 1)))
          if (r.reward.level === 5) this.fx.burst(375, layout.top + 385, 0, 75, 7)
        }
        if (t >= u.duration) {
          if (r.reward.level === 5) for (const s of this.spools) s.wind(2, true)
          this.addScore(r.reward.points)
          this.knit.add(r.hit.cells.length)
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
          else {
            this.startKnit = this.knit.shown
            this.knitColors = []
            for (const r of this.rounds)
              for (const i of r.hit.cells)
                if (this.knitColors.indexOf(r.board[i]) < 0) this.knitColors.push(r.board[i])
            this.enter('knit')
          }
        }
        break
      case 'knit': {
        if (Math.floor(prev / Config.feedback.needle) !== Math.floor(t / Config.feedback.needle))
          this.audio.play('Knit')
        if (t >= this.knitDuration) {
          this.knit.shown = this.knit.total
          const done = this.knit.progress >= this.knit.goal
          this.cat.react(done ? 'Celebrate' : 'Purr')
          this.audio.play(done ? 'Complete' : 'CatHappy')
          this.fx.burst(375, layout.head + 205, 2, done ? 75 : 18, done ? 7 : 2)
          if (done) this.fx.popup(this.level.name + ' complete!', layout.top + 164, 54)
          this.enter('celebrate')
        }
        break
      }
      case 'celebrate': {
        const done = this.knit.progress >= this.knit.goal
        if (
          t >=
          (done
            ? Config.feedback.celebrate
            : this.shortKnit
              ? Config.feedback.fastPurr
              : Config.feedback.purr)
        ) {
          this.finish()
        }
        break
      }
    }
  }
  private render(dt: number, prev: number) {
    const [tiles, threads, tray] = this.dynamic,
      g = tiles.graphics,
      f = threads.graphics,
      b = tray.graphics
    const idle =
      this.phase === 'ready' || this.phase === 'over' || this.phase === 'celebrate' || this.phase === 'knit'
    const reuse = idle && this.board === this.cachedBoard
    this.cachedBoard = idle ? this.board : null
    for (const n of this.dynamic) if (n !== tiles || !reuse) n.graphics.clear()
    this.ribbon.begin()
    const d = this.drag,
      t = this.elapsed,
      phase = this.phase,
      reduced = this.save.data.reduced
    const dragging = phase === 'drag',
      intro = phase === 'intro',
      placing = phase === 'place'
    const hit = dragging ? d.hit : placing ? this.rounds[0]?.hit : null
    const zoom = phase === 'unravel' ? this.unravel.round.reward.level : 0
    camera(
      this.world,
      zoom ? t / this.unravel.duration : 0,
      zoom,
      this.save.data.shake,
      reduced,
      intro ? 0.81 + 0.19 * back(t / 535) : 1,
    )
    if (phase === 'unravel') this.unravel.draw(g, f, this.world, t, prev, this.spools, this.ribbon, this.fx)
    else if (phase === 'drop') this.drop.draw(g, t, prev, this.fx)
    else if (!reuse) {
      if (hit?.count) g.drawRect(47, layout.top, 656, 656, 'rgba(7,14,37,0.12)')
      for (let i = 0; i < 64; i++) {
        const c = this.board[i]
        if (c < 0) continue
        const active = hit?.count && hit.cells.indexOf(i) >= 0
        const stretch = active
          ? 0.052 +
            0.022 * Math.sin(this.now * 0.014 - (hit.rows.indexOf(i >> 3) >= 0 ? i % 8 : 7 - (i >> 3)) * 0.8)
          : 0
        const pop = intro ? back((t - (7 - (i >> 3)) * 46 - (i % 8) * 11) / 300) : 1
        const land = placing && shapes[d.piece.shape].offsets.indexOf(i - d.x - 8 * d.y) >= 0
        const pulse = land ? wave(t / a.place) * 0.105 : 0
        const ripple =
          placing && !land ? wave((t - Math.hypot((i % 8) - d.x, (i >> 3) - d.y) * 29) / 110) * 0.055 : 0
        const size = 82 * pop * (1 + stretch + ripple)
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
    this.hud.potential(dragging && d.valid ? d.gain : 0)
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
    const hint = phase === 'ready' && !this.cutting ? this.tutorial.draw(b, dt, reduced) : 0
    this.hand.forEach((p, i) => {
      if (!p || ((dragging || phase === 'return') && i === d.slot)) return
      const u = back((this.now - this.dealt - i * 80) / 260),
        h = i === Config.target.slot ? hint : 0
      if (h) pic(b, 'halo', slotX(i), layout.tray, 222, 220, h)
      drawPiece(b, p, slotX(i), layout.tray - h * 14, unit(p) * u * (1 + h * 0.045), 1 + h)
      if (h) pic(b, 'shine', slotX(i) + 51, layout.tray - 61, 33 * h)
    })
    if (dragging || phase === 'return') {
      if (dragging) d.age += dt
      d.draw(this.dragNode, dragging ? -1 : t)
      if (dragging && hit?.count) tension(this.glint.graphics, hit, d.age - d.changed)
    }
    if (phase === 'knit') {
      const progress = ease((t - 175) / (this.knitDuration - 175))
      this.knit.shown = this.startKnit + (this.knit.total - this.startKnit) * progress
      for (let i = 0; i < this.knitColors.length; i++) {
        const c = this.knitColors[i],
          s = this.spools[c],
          v = (t - i * 35) / (this.knitDuration - 180)
        s.wind(0.7)
        const left = c < 3
        this.ribbon.thread(
          this.effects.graphics,
          s.x,
          s.y - 38,
          375 + (left ? -111 : 111),
          layout.head + 86,
          0,
          (left ? -1 : 1) * (215 + Math.abs(c - 2.5) * 23),
          c,
          7,
          t,
          this.fx.quality,
          clamp((v - 0.54) * 2.18),
          ease(v * 1.37),
        )
      }
    }
    for (const s of this.spools) s.draw(b, dt, reduced)
    if (this.level.id !== 1)
      drawPattern(
        this.catNode,
        this.level.id,
        this.knit.progress / this.knit.goal,
        this.now,
        phase === 'knit',
        reduced,
      )
    else this.cat.draw(this.catNode, dt, this.knit, phase === 'knit', reduced)
    this.cat.bar(this.meter.graphics, this.knit)
    this.fx.draw(this.effects.graphics, dt)
    this.hud.update(this.score, dt)
    this.tools.update(this.moves, this.knit.shown, this.uses, this.cutting, this.history.length > 0)
  }
}
