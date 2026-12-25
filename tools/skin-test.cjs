// Offline smoke test for all outfits, including normal and reduced-motion touch input.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const sharp = require('sharp')
const { target } = require('./guide-test.cjs')
const names = [
  'Classic',
  'Mochi',
  'Arcade',
  'Buttons',
  'Starlit',
  'Retro',
  'Kitty',
  'Neon',
  'Ink',
  'Cyclops',
  'Pop',
]

// Observe real playback. The Canvas build hands data URLs directly to HTMLAudioElement.
const dir = __dirname + '/../assets/resources/audio/'
const clips = new Map(
  fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.mp3') && f !== 'Music.mp3')
    .map((f) => ['data:audio/mpeg;base64,' + fs.readFileSync(dir + f, 'base64'), f.slice(0, -4)]),
)
async function listen(p) {
  await p.evaluate(() => {
    window.cues = []
    if (window.Laya) {
      const original = Laya.SoundManager.playSound
      Laya.SoundManager.playSound = function (url, ...args) {
        cues.push(url.split('/').pop().slice(0, -4))
        return original.call(this, url, ...args)
      }
    } else {
      const original = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        if (!this.loop) cues.push(this.src)
        return original.call(this)
      }
    }
  })
}

async function atlas() {
  // The last two cells on each sheet are shared shadow and halo frames for TileBatch.
  const samples = Array.from({ length: 6 }, () => [])
  for (const file of ['impFaces', 'faceSkins']) {
    const { data, info } = await sharp(__dirname + '/../assets/resources/yarn/' + file + '.png')
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    assert.deepEqual([info.width, info.height, info.channels], [800, 400, 4])
    for (let i = 0; i < 32; i++) {
      const cell = file + ' ' + i
      let opaque = 0
      const tile = []
      for (let y = 0; y < 100; y++) {
        const row = (Math.floor(i / 8) * 100 + y) * info.width + (i % 8) * 100
        for (let x = 0; x < 100; x++) {
          const p = 4 * (row + x)
          const a = data[p + 3]
          if (x < 2 || x >= 98 || y < 2 || y >= 98) assert.equal(a, 0, 'Atlas bleed in ' + cell)
          if (a > 128) opaque++
          if (i < 30 && x >= 11 && x < 89 && y >= 11 && y < 89) {
            assert(a > 240, 'Hole inside fabric ' + cell)
            tile.push(data[p], data[p + 1], data[p + 2])
          }
        }
      }
      if (i >= 30) {
        assert(opaque > 100, 'Missing shared effect in ' + cell)
        continue
      }
      assert(opaque > 7800, 'Material must cover an entire tile in ' + cell)
      for (const previous of samples[i % 6]) {
        const diff = tile.reduce((sum, v, j) => sum + Math.abs(v - previous[j]), 0) / tile.length
        assert(diff > 10, 'Duplicate material ' + cell)
      }
      samples[i % 6].push(tile)
    }
  }
  assert(samples.every((colors) => colors.length === 10))
}

async function check(canvas) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  const mode = canvas ? 'canvas' : 'webgl'
  try {
    const p = await browser.newPage({
      offline: true,
      hasTouch: true,
      reducedMotion: canvas ? 'reduce' : 'no-preference',
      viewport: canvas ? { width: 390, height: 844 } : { width: 450, height: 800 },
    })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('requestfailed', (req) => errors.push(req.url().slice(0, 100)))
    const file = canvas ? 'Yarn-Avalanche-campaign.html' : 'Yarn-Avalanche.html'
    await p.goto(pathToFileURL(__dirname + '/../release/' + file).href)
    const ready = async () => {
      await p.waitForFunction(() => window.yarnMain?.game?.playReady)
      await p.evaluate(() => {
        window.game = yarnMain.game
      })
      assert.equal(await p.locator('#yarnCanvas').count(), Number(canvas))
    }
    await ready()
    const readCues = async () =>
      (await p.evaluate(() => cues.splice(0)))
        .map((url) => (canvas ? clips.get(url) : url))
        .filter((clip) => clip !== 'Button')
    const coord = async (x, y, home) =>
      p.evaluate(
        ([x, y, home]) => {
          const { root, journey } = game
          const stage = window.Laya?.stage || game.host
          return [
            ((root.x + root.scaleX * x) * innerWidth) / stage.width,
            ((root.y + root.scaleY * (y + (home ? journey.node.y : 0))) * innerHeight) / stage.height,
          ]
        },
        [x, y, home],
      )
    const tap = async (x, y, home = true) => {
      const [px, py] = await coord(x, y, home)
      await p.touchscreen.tap(Math.round(px), Math.round(py))
    }
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('YarnAvalanche.v1') || '{}'))
    const shot = async (name) => {
      await p.waitForTimeout(170)
      await p.screenshot({ path: __dirname + '/../temp/skins-' + mode + '-' + name + '.png' })
    }
    const open = async () => {
      await tap(81, await p.evaluate(() => game.journey.barY))
      await tap(565, 610)
      await p.waitForFunction(() => game.profile?.loaded)
      assert(await p.evaluate(() => game.phase === 'home' && game.profile.tab === 2 && !game.paused))
    }
    const choose = async (id) => {
      const home = await p.evaluate(() => !!game.profile)
      const x = 375 + ((id % 4) - (id < 8 ? 1.5 : 1)) * (home ? 144 : 151)
      await tap(x, (home ? 718 : 508) + Math.floor(id / 4) * (home ? 113 : 192))
      assert.equal(await p.evaluate(() => game.profile?.skin ?? game.hud.picker.selection), id)
    }
    assert.equal(await p.evaluate(() => game.save.data.skin), 0)
    await listen(p)
    await shot('home')
    await open()
    await shot('classic')
    await choose(6)
    await shot('preview')
    await p.waitForTimeout(300)
    assert.deepEqual(await readCues(), ['KittyTwins', 'KittyClear'])
    await choose(1)
    await choose(2)
    await p.waitForTimeout(430)
    assert.deepEqual(await readCues(), ['MochiTwins', 'ArcadeTwins', 'ArcadeClear'])
    await choose(8)
    await tap(651, 172)
    await p.waitForTimeout(430)
    assert.deepEqual(await readCues(), ['InkTwins'])
    assert(await p.evaluate(() => !game.profile && game.save.data.skin === 0))
    await open()
    await choose(5)
    await p.evaluate(() => game.hide())
    await p.evaluate(() => game.show())
    await p.waitForTimeout(430)
    assert.deepEqual(await readCues(), ['RetroTwins'])
    await p.evaluate(() => {
      game.save.data.effects = false
    })
    await choose(4)
    await p.waitForTimeout(430)
    assert.deepEqual(await readCues(), [])
    await tap(651, 172)
    await p.evaluate(() => {
      game.save.data.effects = true
    })
    for (let id = 1; id <= 10; id++) {
      await open()
      await choose(id)
      await p.waitForTimeout(430)
      assert.deepEqual(await readCues(), [names[id] + 'Twins', names[id] + 'Clear'])
      assert.equal(await p.evaluate(() => game.save.data.skin), id - 1)
      await tap(375, 1100)
      assert(await p.evaluate(() => !game.profile && game.phase === 'home'))
      assert.equal((await saved()).skin, id)
    }
    await p.reload()
    await ready()
    await listen(p)
    assert.equal(await p.evaluate(() => game.save.data.skin), 10)
    await tap(375, await p.evaluate(() => game.journey.playY))
    await p.waitForFunction(() => game.phase === 'ready')
    await shot('play')
    await tap(375, 1131)
    // The same position in a level belongs to the tray. A tap can start a return animation.
    await p.waitForFunction(() => game.phase === 'ready')
    assert(await p.evaluate(() => !game.hud.picker && game.save.data.skin === 10 && game.moves === 2))
    // Drag a real opening move after reloading. Check the themed sounds alongside
    // the original combo and winding cues, not just the wardrobe samples.
    const [tray, top] = await p.evaluate(() => {
      const t = game.hud.base.graphics.cmds[0]
      const b = game.frame.graphics.cmds[0]
      return t.args ? [t.args[2] + t.args[4] / 2, b.args[2] + 40] : [t.y + t.height / 2, b.y + 40]
    })
    const dragStep = async (step) => {
      const { from, toX, toY } = target(1, step, top)
      const [x, y] = await coord(from, tray, false)
      const [tx, ty] = await coord(toX, toY, false)
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(tx, ty, { steps: 6 })
      await p.waitForFunction(() => game.drag?.valid)
      await p.mouse.up()
    }
    await dragStep(0)
    await p.waitForFunction(() => game.phase === 'ready' && game.knit.total === 8)
    const played = await readCues()
    for (const cue of ['PopTwins', 'PopClear', 'Combo0', 'Winding'])
      assert(played.includes(cue), played.join(' '))
    assert(!played.some((cue) => ['Twins', 'Place', 'Unravel'].includes(cue)))
    await p.evaluate(() => game.audio.play('Place'))
    await p.waitForTimeout(190)
    await p.evaluate(() => game.audio.play('Place'))
    assert.deepEqual(
      (await readCues()).filter((cue) => cue?.includes('Place')),
      ['PopPlace', 'PopPlace1'],
    )
    await tap(80, await p.evaluate(() => game.hud.pauseY), false)
    assert(await p.evaluate(() => game.paused))
    await tap(375, 1131)
    assert(await p.evaluate(() => game.paused && !game.hud.picker))
    const progress = () =>
      p.evaluate(() => ({
        phase: game.phase,
        now: game.now,
        elapsed: game.elapsed,
        level: game.level.id,
        moves: game.moves,
        board: game.board,
        hand: game.hand,
        weave: game.weave,
        history: game.history,
        seed: game.rng.seed,
        uses: game.uses,
        score: game.score,
        tutorial: [game.tutorial.target, game.tutorial.step, game.tutorial.time],
        yarn: game.knit.total,
        spools: game.spools.map((s) => [s.wraps, s.pending]),
      }))
    const frozen = await progress()
    await p.waitForFunction(() => game.hud.panelAge === 570)
    await shot('pause')
    const openPicker = async () => {
      await tap(375, 898)
      // On reload only the equipped fabric sheet is decoded. The picker needs both.
      await p.waitForFunction(() => !!game.hud.picker, null, { timeout: 5000 })
    }
    await openPicker()
    assert.equal(await p.evaluate(() => game.hud.picker.selection), 10)
    await choose(8)
    await tap(651, 172)
    assert(await p.evaluate(() => game.paused && !game.hud.picker && game.save.data.skin === 10))
    assert.equal((await saved()).skin, 10)
    await openPicker()
    await readCues()
    await choose(6)
    await p.waitForTimeout(430)
    assert.deepEqual(await readCues(), ['KittyTwins', 'KittyClear'])
    await tap(375, 1100)
    await shot('pause-changed')
    assert(await p.evaluate(() => game.paused && !game.hud.picker && !game.audio.playing))
    assert.equal((await saved()).skin, 6)
    assert.deepEqual(await progress(), frozen)
    await tap(375, 780)
    assert(await p.evaluate(() => !game.paused && game.phase === 'ready' && game.audio.playing))
    await shot('resume')
    await dragStep(1)
    await p.waitForFunction(() => game.knit.total === 24)
    const nextCues = await readCues()
    for (const cue of ['KittyTwins', 'KittyClear']) assert(nextCues.includes(cue), nextCues.join(' '))
    assert(!nextCues.some((cue) => cue?.startsWith('Pop')))
    await tap(80, await p.evaluate(() => game.hud.pauseY), false)
    await tap(487, 990)
    await p.waitForFunction(() => game.phase === 'home')
    await open()
    assert.equal(await p.evaluate(() => game.profile.skin), 6)
    await readCues()
    await choose(0)
    await p.waitForTimeout(430)
    assert.deepEqual(await readCues(), ['Twins', 'Unravel'])
    await tap(375, 1100)
    assert.equal((await saved()).skin, 0)
    for (const invalid of [null, 99]) {
      await p.evaluate((value) => {
        const record = { cleared: 6, rankScore: 12000 }
        if (value !== null) record.skin = value
        localStorage.setItem('YarnAvalanche.v1', JSON.stringify(record))
      }, invalid)
      await p.reload()
      await ready()
      assert.deepEqual(
        await p.evaluate(() => [game.save.data.skin, game.level.id, game.save.data.rankScore]),
        [0, 7, 12000],
      )
    }
    assert.deepEqual(errors, [])
    console.log(
      mode,
      'All skins, audio previews, mute, cancellation, in-game sounds, persistence, paused skin change, resume and old saves OK',
    )
  } finally {
    await browser.close()
  }
}
atlas()
  .then(() => check(false))
  .then(() => check(true))
