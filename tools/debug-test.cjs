const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const server = require('./preview.cjs')(0)
require('fs').mkdirSync(__dirname + '/../temp', { recursive: true })
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const p = await browser.newPage({ viewport: { width: 450, height: 800 } })
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    await p.goto('http://127.0.0.1:' + server.address().port)
    await p.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    await p.evaluate(() => {
      window.game = scene.getComponent(Yarn.Main).game
      game.save.data.music = false
    })
    const click = (x, y) => p.mouse.click(x * 0.6, y * 0.6)
    const snap = (name) => p.screenshot({ path: __dirname + '/../temp/debug-' + name + '.png' })
    const wait = (phase) => p.waitForFunction((s) => game.phase === s, phase, { timeout: 16000 })
    const saved = () => p.evaluate(() => Laya.LocalStorage.getItem('YarnAvalanche.v1'))
    const reload = async () => {
      await p.reload()
      await p.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
      await p.evaluate(() => { window.game = window.scene.getComponent(Yarn.Main).game })
      await wait('home')
    }
    await snap('home')
    await click(655, 83)
    await p.waitForFunction(() => game.debug?.opened, null, { timeout: 2500 })
    await snap('panel')
    await click(521, 499)
    await wait('drag')
    await p.waitForTimeout(430)
    await snap('drag')
    await click(655, 78)
    assert(await p.evaluate(() => game.debug.opened))
    const age = await p.evaluate(() => game.elapsed)
    await p.waitForTimeout(310)
    assert.equal(await p.evaluate(() => game.elapsed), age)
    await click(229, 641)
    assert.equal(await p.evaluate(() => game.debug.speed), 1.5)
    await click(229, 641)
    assert.equal(await p.evaluate(() => game.debug.speed), 0.75)
    await click(229, 641)
    await click(521, 1097)
    await wait('win')
    await p.waitForFunction(() => !game.auto)
    assert.equal(JSON.parse(await saved()).rankScore, 3080)
    await click(655, 78)
    await click(512, 390)
    await click(512, 390)
    await click(521, 499)
    await wait('drag')
    await click(655, 78)
    await click(229, 1097)
    assert(await p.evaluate(() => !game.auto && !game.drag && game.phase === 'ready' && game.level.id === 3))
    await click(655, 78)
    await snap('tools')
    await click(229, 807)
    assert.equal(await p.evaluate(() => game.moves), 17)
    await click(520, 1272)
    assert.equal(await p.evaluate(() => game.uses[3]), 1)
    await click(655, 78)
    await click(521, 807)
    assert.equal(await p.evaluate(() => game.uses[3]), 2)
    await click(655, 78)
    await click(521, 901)
    await wait('over')
    await click(655, 78)
    await click(613, 390)
    await click(229, 499)
    await wait('ready')
    assert.equal(await p.evaluate(() => game.level.id), 13)
    assert.equal(JSON.parse(await saved()).cleared, 12)
    await reload()
    assert.equal(await p.evaluate(() => game.level.id), 13)
    await click(375, 1040)
    await wait('ready')
    await click(655, 78)
    await click(229, 901)
    await wait('ranking')
    await p.waitForTimeout(550)
    await click(375, 1134)
    await wait('win')
    await p.waitForFunction(() => game.elapsed >= 400)
    await click(375, 1064)
    await wait('home')
    assert.equal(await p.evaluate(() => game.level.id), 14)
    await click(655, 83)
    await click(137, 390)
    await click(229, 499)
    await wait('ready')
    await reload()
    assert.equal(await p.evaluate(() => game.level.id), 4)
    const beforeReset = await saved()
    assert(JSON.parse(beforeReset).rankScore > 3080)
    await click(655, 83)
    await click(375, 1000)
    await snap('confirm')
    await click(229, 797)
    assert.equal(await saved(), beforeReset)
    await click(375, 1000)
    await click(521, 797)
    await wait('home')
    await reload()
    assert.deepEqual(JSON.parse(await saved()), {
      cleared:0,stars:Array(50).fill(0),best:0,rankScore:0,music:true,guide:false,shake:true,reduced:false,quality:2
    })
    assert.equal(await p.evaluate(() => game.level.id), 1)
    await p.evaluate(() => game.save.data.music = false)
    await click(655, 83)
    await click(521, 641)
    await click(521, 499)
    // Advance the same gesture clock in fixed increments for the full campaign regression.
    for (let id = 1; id <= 50; id++) {
      const state = await p.evaluate((id) => {
        for (let t = 0; t < 4500; t++) {
          if (game.phase === 'win' && game.level.id === id) break
          if (!game.auto) throw Error('Auto stopped on ' + game.level.id + ' ' + game.phase)
          game.acc = 95
          game.tick()
        }
        return [game.level.id, game.phase, game.save.data.stars[id - 1]]
      }, id)
      assert.deepEqual(state, [id, 'win', 3])
    }
    await p.evaluate(() => {
      for (let i = 0; i < 25; i++) {
        game.acc = 95
        game.tick()
      }
    })
    assert(await p.evaluate(() => !game.auto))
    assert.equal(JSON.parse(await saved()).cleared, 50)
    assert(JSON.parse(await saved()).stars.every(stars => stars === 3))
    assert.deepEqual(errors, [])
    console.log('Persisted level edits, reset, takeover and 50 saved auto wins passed')
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
