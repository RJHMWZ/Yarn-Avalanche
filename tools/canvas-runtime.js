// Offline fallback for the 2D drawing calls used by this game's Main and GameController.
async function startCanvas(assets, loadGame) {
  const canvas = document.createElement('canvas')
  canvas.id = 'yarnCanvas'
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none;z-index:9000'
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw Error('Canvas 2D unavailable')
  const commands = [
    'save',
    'restore',
    'translate',
    'rotate',
    'scale',
    'alpha',
    'drawRect',
    'drawRoundRect',
    'drawCircle',
    'drawLine',
    'drawLines',
    'drawPoly',
    'drawCurves',
    'drawTexture',
    'drawTriangles',
  ]
  // A skipped update or settled modal can reuse the last frame. Graphic edits,
  // pointer events and resizes still invalidate it outside the game clock.
  let dirty = true
  class Graphics {
    constructor() {
      this.cmds = []
    }
    clear() {
      if (this.cmds.length) dirty = true
      this.cmds.length = 0
    }
  }
  for (const op of commands)
    Graphics.prototype[op] = function (...args) {
      dirty = true
      this.cmds.push({ op, args })
    }
  class Sprite {
    constructor() {
      this.x = this.y = this.pivotX = this.pivotY = this.rotation = 0
      this.alpha = this.scaleX = this.scaleY = 1
      this.visible = true
      this.graphics = new Graphics()
      this.children = []
    }
    pos(x, y) {
      this.x = x
      this.y = y
      return this
    }
    scale(x, y) {
      this.scaleX = x
      this.scaleY = y
      return this
    }
    size(w, h) {
      this.width = w
      this.height = h
      return this
    }
    pivot(x, y) {
      this.pivotX = x
      this.pivotY = y
      return this
    }
    addChild(n) {
      n.removeSelf()
      dirty = true
      this.children.push(n)
      n.parent = this
      return n
    }
    get numChildren() {
      return this.children.length
    }
    getChildAt(i) {
      return this.children[i]
    }
    destroyChildren() {
      if (this.children.length) dirty = true
      while (this.children.length) {
        const child = this.children.pop()
        child.parent = null
        child.destroy()
      }
    }
    removeSelf() {
      if (this.parent) {
        dirty = true
        this.parent.children.splice(this.parent.children.indexOf(this), 1)
        this.parent = null
      }
      return this
    }
    destroy() {
      this.destroyed = true
      this.removeSelf()
      this.destroyChildren()
      this.graphics.clear()
    }
    localToGlobal(p, copy, root) {
      let { x, y } = p
      for (let s = this; s && s !== root; s = s.parent) {
        const a = (s.rotation * Math.PI) / 180,
          u = (x - s.pivotX) * s.scaleX,
          v = (y - s.pivotY) * s.scaleY
        x = s.x + u * Math.cos(a) - v * Math.sin(a)
        y = s.y + v * Math.cos(a) + u * Math.sin(a)
      }
      return { x, y }
    }
  }
  class Text extends Sprite {}
  class Point {
    setTo(x, y) {
      this.x = x
      this.y = y
    }
  }
  class Texture {
    constructor(image, x = 0, y = 0, w = image.width, h = image.height) {
      this.image = image
      this.width = w
      this.height = h
      const l = x / image.width,
        t = y / image.height,
        r = (x + w) / image.width,
        b = (y + h) / image.height
      this.uv = [l, t, r, t, r, b, l, b]
      this.tints = new Map()
    }
    static createFromTexture(tex, ...rect) {
      return new Texture(tex.image, ...rect)
    }
    tinted(color) {
      if (!this.tints.has(color)) {
        const surface = document.createElement('canvas')
        surface.width = this.width
        surface.height = this.height
        const c = surface.getContext('2d')
        c.drawImage(
          this.image,
          this.uv[0] * this.image.width,
          this.uv[1] * this.image.height,
          this.width,
          this.height,
          0,
          0,
          this.width,
          this.height,
        )
        c.globalCompositeOperation = 'source-in'
        c.fillStyle = color
        c.fillRect(0, 0, this.width, this.height)
        if (this.tints.size >= 16) this.tints.delete(this.tints.keys().next().value)
        this.tints.set(color, surface)
      }
      return this.tints.get(color)
    }
  }
  function texture(tex, x, y, w, h, matrix, alpha = 1, color, blend, uv = tex.uv) {
    const img = color ? tex.tinted(color) : tex.image
    const left = color ? tex.uv[0] : 0,
      top = color ? tex.uv[1] : 0
    const sw = (uv[2] - uv[0]) * tex.image.width,
      sh = (uv[5] - uv[1]) * tex.image.height
    if (sw <= 0 || sh <= 0 || alpha <= 0) return
    const old = alpha < 1 ? ctx.globalAlpha : 1
    if (alpha < 1) ctx.globalAlpha = old * alpha
    ctx.drawImage(img, (uv[0] - left) * tex.image.width, (uv[1] - top) * tex.image.height, sw, sh, x, y, w, h)
    if (alpha < 1) ctx.globalAlpha = old
  }
  // Board turns, knitted patterns and yarn use paired vertices in texture strips.
  function strips(tex, x, y, v, uv, indices, matrix, alpha, color) {
    // A moving cut across a flat image has a level baseline and varying source V.
    // Clipping once keeps the entire image stationary below the stitch line.
    const last = v.length - 4
    if (
      indices.length === (last / 4) * 6 &&
      v[0] === v[2] &&
      v[3] === v[last + 3] &&
      v[0] < v[last] &&
      (uv[1] > tex.uv[1] + 1e-6 || uv[last + 1] > tex.uv[1] + 1e-6)
    ) {
      const w = v[last] - v[0],
        h = (w * tex.height) / tex.width
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x + v[0], y + v[3])
      for (let i = 0; i <= last; i += 4) ctx.lineTo(x + v[i], y + v[i + 1])
      ctx.lineTo(x + v[last], y + v[3])
      ctx.clip()
      texture(tex, x + v[0], y + v[3] - h, w, h, matrix, alpha, color)
      ctx.restore()
      return
    }
    const img = color ? tex.tinted(color) : tex.image
    const left = color ? tex.uv[0] : 0,
      top = color ? tex.uv[1] : 0
    // A single mesh can contain many separate strands. The index buffer skips
    // the gap between them. Restore the parent transform just once per mesh.
    ctx.save()
    if (alpha < 1) ctx.globalAlpha *= alpha
    const { a, b, c, d, e, f } = ctx.getTransform()
    for (let i = 0; i < indices.length; i += 6) {
      const j = indices[i] * 2
      const w = (uv[j + 4] - uv[j]) * tex.image.width,
        h = (uv[j + 3] - uv[j + 1]) * tex.image.height
      if (w <= 0 || h <= 0) continue
      const dx = v[j + 4] - v[j],
        dy = v[j + 5] - v[j + 1],
        ux = v[j + 2] - v[j],
        uy = v[j + 3] - v[j + 1],
        px = v[j] + x,
        py = v[j + 1] + y
      ctx.setTransform(
        a * dx + c * dy,
        b * dx + d * dy,
        a * ux + c * uy,
        b * ux + d * uy,
        a * px + c * py + e,
        b * px + d * py + f,
      )
      ctx.drawImage(
        img,
        (uv[j] - left) * tex.image.width,
        (uv[j + 1] - top) * tex.image.height,
        w,
        h,
        0,
        0,
        1 + 0.6 / Math.max(1, Math.hypot(dx, dy)),
        1,
      )
    }
    ctx.restore()
  }
  function paint(fill, line, width = 1) {
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (line) {
      ctx.strokeStyle = line
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  function draw({ op, args }, mask = false) {
    const [x, y, w, h] = args
    if (op === 'drawTexture') return texture(...args)
    if (op === 'drawTriangles') return strips(...args)
    if (op === 'alpha') {
      ctx.globalAlpha *= x
      return
    }
    if (!op.startsWith('draw')) {
      ctx[op](...args)
      return
    }
    ctx.beginPath()
    switch (op) {
      case 'drawRoundRect':
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, args.slice(4, 8))
        else ctx.rect(x, y, w, h)
        if (mask) return ctx.clip()
        return paint(...args.slice(8))
      case 'drawRect':
        ctx.rect(x, y, w, h)
        return paint(...args.slice(4))
      case 'drawCircle':
        ctx.arc(x, y, Math.max(0, w), 0, Math.PI * 2)
        return paint(...args.slice(3))
      case 'drawLine':
        ctx.moveTo(x, y)
        ctx.lineTo(w, h)
        return paint(null, args[4], args[5])
      default:
        ctx.moveTo(x + w[0], y + w[1])
        if (op === 'drawCurves') {
          for (let i = 2; i + 3 < w.length; i += 4)
            ctx.quadraticCurveTo(x + w[i], y + w[i + 1], x + w[i + 2], y + w[i + 3])
        } else for (let i = 2; i < w.length; i += 2) ctx.lineTo(x + w[i], y + w[i + 1])
        if (op === 'drawPoly') {
          ctx.closePath()
          return paint(...args.slice(3))
        }
        return paint(null, h, args[4])
    }
  }
  function render(n) {
    if (!n.visible || n.alpha <= 0 || !n.scaleX || !n.scaleY) return
    if (!n.children.length && !n.graphics.cmds.length && !(n instanceof Text)) return
    ctx.save()
    if (n.x || n.y) ctx.translate(n.x, n.y)
    if (n.rotation) ctx.rotate((n.rotation * Math.PI) / 180)
    if (n.scaleX !== 1 || n.scaleY !== 1) ctx.scale(n.scaleX, n.scaleY)
    if (n.pivotX || n.pivotY) ctx.translate(-n.pivotX, -n.pivotY)
    if (n.alpha < 1) ctx.globalAlpha *= n.alpha
    if (n.mask) for (const cmd of n.mask.graphics.cmds) draw(cmd, true)
    for (const cmd of n.graphics.cmds) draw(cmd)
    if (n instanceof Text && n.text) {
      const x = n.align === 'left' ? 0 : n.width / 2,
        y = n.height / 2
      ctx.font = (n.bold ? 'bold ' : '') + n.fontSize + 'px Arial, sans-serif'
      ctx.textAlign = n.align
      ctx.textBaseline = 'middle'
      if (n.stroke) {
        ctx.strokeStyle = n.strokeColor
        ctx.lineWidth = n.stroke * 2
        ctx.strokeText(n.text, x, y)
      }
      ctx.fillStyle = n.color
      ctx.fillText(n.text, x, y)
    }
    for (const child of n.children) render(child)
    ctx.restore()
  }
  const stage = new Sprite(),
    listeners = new Map()
  stage.on = (event, owner, fn) => listeners.set(event, { owner, fn })
  stage.offAllCaller = (owner) => {
    for (const [event, entry] of listeners) if (entry.owner === owner) listeners.delete(event)
  }
  const send = (event, arg) => {
    dirty = true
    const listener = listeners.get(event)
    if (listener) listener.fn.call(listener.owner, arg)
  }
  const Event = {
    RESIZE: 'resize',
    BLUR: 'blur',
    VISIBILITY_CHANGE: 'visible',
    MOUSE_OUT: 'out',
    MOUSE_DOWN: 'pointerdown',
    MOUSE_MOVE: 'pointermove',
    MOUSE_UP: 'pointerup',
  }
  const resize = () => {
    const ratio = Math.min(2, devicePixelRatio || 1)
    stage.size(innerWidth, innerHeight)
    canvas.width = innerWidth * ratio
    canvas.height = innerHeight * ratio
    ctx.scale(ratio, ratio)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    send('resize')
  }
  resize()
  window.addEventListener('resize', resize)
  window.addEventListener('blur', () => send('blur'))
  document.addEventListener('visibilitychange', () => {
    stage.isVisibility = !document.hidden
    send('visible')
  })
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (e) => {
      if (type === 'pointercancel') return send('blur')
      if (type === 'pointerdown') canvas.setPointerCapture(e.pointerId)
      send(type, { touchId: e.pointerId, stageX: e.clientX, stageY: e.clientY, nativeEvent: e })
    })
  }
  const tasks = []
  const timer = {
    currTimer: 0,
    delta: 0,
    frameOnce(count, owner, fn) {
      tasks.push({ count, owner, fn })
    },
    frameLoop(count, owner, fn) {
      tasks.push({ count, owner, fn, repeat: count })
    },
    clear(owner, fn) {
      for (let i = tasks.length - 1; i >= 0; i--)
        if (tasks[i].owner === owner && (!fn || tasks[i].fn === fn)) tasks.splice(i, 1)
    },
    clearAll(owner) {
      this.clear(owner)
    },
  }
  // Reuse a bounded number of media elements across cascades and retries.
  // Stale play() rejections must never stop a newer clip in the same slot.
  const sounds = new Map()
  const idle = []
  const maxVoices = 24
  let music
  const SoundManager = {
    playSound(url, loop = false) {
      if (!idle.length && sounds.size >= maxVoices) {
        for (const voice of sounds.values()) {
          if (voice === music) continue
          voice.stop()
          break
        }
      }
      const el = idle.pop() || new Audio()
      if (el.src === assets[url]) el.currentTime = 0
      else el.src = assets[url]
      el.loop = loop
      const channel = {
        stop() {
          if (sounds.get(el) !== channel) return
          el.onended = el.onerror = null
          el.pause()
          sounds.delete(el)
          idle.push(el)
          if (music === channel) music = null
        },
        set volume(gain) {
          if (sounds.get(el) === channel)
            el.volume = Math.min(1, gain * (loop ? SoundManager.musicVolume : SoundManager.soundVolume))
        },
      }
      sounds.set(el, channel)
      channel.volume = 1
      el.onended = el.onerror = channel.stop
      el.play().catch(channel.stop)
      if (loop) music = channel
      return channel
    },
    playMusic(url) {
      this.stopMusic()
      this.playSound(url, true)
    },
    stopMusic() {
      music?.stop()
    },
    stopAll() {
      for (const channel of sounds.values()) channel.stop()
    },
  }
  const runtime = {
    stage,
    timer,
    Event,
    Sprite,
    Text,
    Point,
    Texture,
    SoundManager,
    Stage: { SCALE_FULL: 'full', SCREEN_NONE: 'none' },
    Script: class {},
    regClass: () => () => {},
    Loader: { IMAGE: 'image' },
    Base64Tool: { decode: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer },
    LocalStorage: {
      getItem: (key) => localStorage.getItem(key),
      setItem: (key, value) => localStorage.setItem(key, value),
    },
    loader: {
      load: (file) =>
        new Promise((resolve, reject) => {
          const image = new Image()
          image.onload = () => resolve(new Texture(image))
          image.onerror = () => reject(Error('图片加载失败 ' + file))
          image.src = assets[file]
        }),
    },
  }
  const { Main } = loadGame(runtime)
  const main = new Main()
  main.owner = stage
  await main.onStart()
  let last = performance.now()
  function frame(now) {
    timer.delta = now - last
    timer.currTimer = last = now
    for (let i = tasks.length - 1; i >= 0; i--) {
      const task = tasks[i]
      if (--task.count > 0) continue
      if (task.repeat) task.count = task.repeat
      else tasks.splice(i, 1)
      if (task.fn.call(task.owner) !== false) dirty = true
    }
    if (dirty && !document.hidden) {
      dirty = false
      render(stage)
    }
    if (tasks.length) requestAnimationFrame(frame)
  }
  frame(last)
  return main
}
