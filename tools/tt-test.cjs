const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const server = require('./preview.cjs')(0)
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const errors = []
    p.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    await p.addInitScript((native) => {
      const api = {
        buzzes: [],
        vibrateShort({ type }) {
          this.buzzes.push(type)
        },
        getSystemInfoSync: () => ({ screenHeight: 844, safeArea: { top: 35, bottom: 814 } }),
        getMenuButtonLayout: () => ({ bottom: 82 }),
        onShow(fn) {
          this.show = fn
        },
        onHide(fn) {
          this.hide = fn
        },
      }
      if (native) {
        api.getMenuButtonBoundingClientRect = api.getMenuButtonLayout
        delete api.getMenuButtonLayout
        window.TTMinis = { game: api }
      }
      window.mockGame = api
      if (!native) window.tt = api
    }, process.argv.includes('--native'))
    await p.goto('http://127.0.0.1:' + server.address().port)
    await p.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game, null, { timeout: 12000 })
    assert.ok(
      await p.evaluate(() => {
        window.game = scene.getComponent(Yarn.Main).game
        game.restart(6)
        return (game.root.y / Laya.stage.height) * 844 >= 85
      }),
    )
    await p.waitForFunction(() => game.phase === 'ready')
    await p.evaluate(() => {
      game.tutorial.idle = 8000
    })
    await p.waitForFunction(() => game.tutorial.suggestion, null, { timeout: 3000 })
    const result = await p.evaluate(() => {
      const tray = game.hud.base.graphics.cmds[0]
      game.down({
        touchId: 1,
        stageX: game.root.x + 375 * game.root.scaleX,
        stageY: game.root.y + (tray.y + tray.height / 2) * game.root.scaleY,
      })
      const phase = game.phase
      mockGame.hide()
      return [phase, game.hidden, !game.drag, game.elapsed]
    })
    assert.deepEqual(result.slice(0, 3), ['drag', true, true])
    await p.waitForTimeout(300)
    assert.equal(await p.evaluate(() => game.elapsed), result[3])
    await p.evaluate(() => mockGame.show())
    await p.waitForFunction(() => !game.hidden && game.phase === 'ready' && game.elapsed > 0, null, {
      timeout: 3000,
    })
    assert.deepEqual(
      await p.evaluate(() => {
        game.audio.haptic('heavy')
        game.save.data.shake = false
        game.audio.haptic('light')
        const stats = JSON.parse(Laya.LocalStorage.getItem('YarnAvalanche.stats.v1'))
        return [stats.counts.launch, stats.counts.background, mockGame.buzzes]
      }),
      [1, 1, ['heavy']],
    )
    const snapshot = await p.evaluate(() => {
      const tap = (x, y, id = 5) => ({
        touchId: id,
        stageX: game.root.x + x * game.root.scaleX,
        stageY: game.root.y + y * game.root.scaleY,
      })
      const initial = game.uses.slice()
      for (const i of [0, 3]) {
        game.down(tap(85 + i * 145, game.tools.badges[i].y))
        game.up(tap(0, 0))
      }
      const unchanged = JSON.stringify(initial) === JSON.stringify(game.uses)
      game.moves = 0
      game.result(false)
      game.elapsed = 600
      let callback,
        requests = 0
      game.rewards.provider = (_, cb) => {
        requests++
        callback = cb
      }
      const press = () => game.down(tap(375, 948 + game.journey.node.y))
      press()
      press()
      callback('cancelled')
      const cancelled = game.phase === 'over' && game.moves === 0
      press()
      mockGame.hide()
      callback('completed')
      callback('completed')
      const held = game.moves === 0
      mockGame.show()
      game.session.flush()
      const stats = JSON.parse(Laya.LocalStorage.getItem('YarnAvalanche.stats.v1'))
      return [
        unchanged,
        requests,
        cancelled,
        held,
        game.moves,
        game.phase,
        stats.counts.revive,
        stats.counts['L6.loss.moves'],
      ]
    })
    assert.deepEqual(snapshot, [true, 2, true, true, 5, 'revive', 1, 1])
    assert.deepEqual(errors, [])
    console.log('TT mock: insets, hint, drag cancellation, suspend and resume OK')
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
