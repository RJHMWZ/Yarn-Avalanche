const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const offline = process.argv.includes('--html')
const canvas = process.argv.includes('--canvas')
const server = offline ? null : require('./preview.cjs')(0)
require('fs').mkdirSync(__dirname + '/../temp', { recursive: true })
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const p = await browser.newPage({ viewport: { width: 450, height: 800 }, offline })
    if (canvas) {
      await p.addInitScript(() => {
        const players = new WeakSet()
        const play = HTMLMediaElement.prototype.play
        window.playerCount = 0
        HTMLMediaElement.prototype.play = function (...args) {
          if (!players.has(this)) {
            players.add(this)
            window.playerCount++
          }
          return play.apply(this, args)
        }
      })
    }
    p.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    const url = offline
      ? require('node:url').pathToFileURL(__dirname + '/../release/Yarn-Avalanche.html').href
      : 'http://127.0.0.1:' + server.address().port
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240))
    })
    p.on('request', (r) => {
      if (offline && r.url() !== url && !/^(data|blob):/.test(r.url())) errors.push(r.url())
    })
    p.on('requestfailed', (r) => errors.push(r.url().slice(0, 120)))
    const connect = async () => {
      await p.waitForFunction(() => window.yarnMain?.game || window.scene?.getComponent(Yarn.Main)?.game)
      await p.evaluate(() => {
        window.game = (window.yarnMain || window.scene.getComponent(Yarn.Main)).game
      })
      assert.equal(await p.locator('#yarnCanvas').count(), Number(canvas))
    }
    await p.goto(url)
    await connect()
    if (!offline) await p.evaluate(() => (game.save.data.music = false))
    const click = (x, y) => p.mouse.click(x * 0.6, y * 0.6)
    const snap = (name) => p.screenshot({ path: __dirname + '/../temp/debug-' + name + '.png' })
    const wait = (phase) => p.waitForFunction((s) => game.phase === s, phase, { timeout: 16000 })
    const saved = () => p.evaluate(() => localStorage.getItem('YarnAvalanche.v1'))
    const reload = async () => {
      await p.reload()
      await connect()
      await wait('home')
    }
    const choose = async (level) => {
      await click(await p.evaluate(() => game.debug.button.x), 78)
      await p.waitForFunction(() => game.debug.opened)
      const i = level - 1
      await click(143 + (i % 5) * 116, 294 + Math.floor(i / 5) * 68)
      assert.equal(await p.evaluate(() => game.debug.selected), level)
    }
    const checkStock = async () => {
      assert.deepEqual(await p.evaluate(() => game.uses), Array(5).fill(99))
      assert.deepEqual(await p.evaluate(() => game.tools.values.map((t) => t.text)), Array(5).fill('99'))
    }
    await snap('home')
    await choose(50)
    assert.equal(await p.evaluate(() => game.debug.hits.length), 55)
    await snap('panel')
    await click(229, 991)
    await wait('ready')
    assert.equal(await p.evaluate(() => game.level.id), 50)
    await checkStock()
    await choose(8)
    await click(229, 991)
    await wait('ready')
    await checkStock()
    await snap('tools')
    await click(520, 1272)
    await p.waitForFunction(() => game.tools.values[3].text === '98')
    assert.deepEqual(await p.evaluate(() => game.uses), [99, 99, 99, 98, 99])
    await click(80, 78)
    await click(270, 990)
    await wait('ready')
    await checkStock()
    await choose(8)
    await click(521, 1084)
    await wait('over')
    await p.waitForTimeout(650)
    await snap('loss')
    await reload()
    assert.equal(await p.evaluate(() => game.level.id), 8)
    await choose(13)
    await click(229, 1084)
    await wait('ranking')
    await p.waitForTimeout(550)
    await click(375, 1134)
    await wait('win')
    assert.equal(await p.evaluate(() => game.level.id), 13)
    assert.equal(JSON.parse(await saved()).rankScore, 3000)
    await choose(3)
    await click(521, 991)
    await wait('drag')
    await click(await p.evaluate(() => game.debug.button.x), 78)
    const age = await p.evaluate(() => game.elapsed)
    await p.waitForTimeout(310)
    assert.equal(await p.evaluate(() => game.elapsed), age)
    await click(521, 991)
    assert(await p.evaluate(() => !game.auto && !game.drag && game.phase === 'ready'))
    await checkStock()
    await p.evaluate(() => {
      game.save.data.music = false
    })
    // Each Auto play action demonstrates only the chosen level.
    for (let id = 1; id <= 50; id++) {
      await choose(id)
      await click(521, 991)
      const state = await p.evaluate((id) => {
        for (let t = 0; t < 4500; t++) {
          if (game.phase === 'win' && game.level.id === id) break
          if (!game.auto) throw Error('Auto stopped on ' + game.level.id + ' ' + game.phase)
          game.acc = 95
          game.tick()
        }
        for (let t = 0; t < 25; t++) {
          game.acc = 95
          game.tick()
        }
        return [game.level.id, game.phase, game.save.data.cleared, !!game.auto]
      }, id)
      assert.deepEqual(state, [id, 'win', id, false])
    }
    assert.equal(JSON.parse(await saved()).cleared, 50)
    assert(!('stars' in JSON.parse(await saved())))
    if (canvas) {
      const count = await p.evaluate(() => window.playerCount)
      assert(count > 0 && count <= 24, 'Unexpected number of audio elements: ' + count)
      console.log('Canvas audio elements used across 50 levels:', count)
    }
    assert.deepEqual(errors, [])
    console.log('Level selection, 99 boosters, restart, loss, win, stopping autoplay and 50 auto wins passed')
  } finally {
    await browser.close()
  }
}
run().finally(() => server?.close())
