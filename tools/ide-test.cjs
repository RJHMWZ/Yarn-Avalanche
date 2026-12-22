const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
const { target } = require('./guide-test.cjs')
async function run() {
  require('fs').mkdirSync(__dirname + '/../temp', { recursive: true })
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 450, height: 800 } })
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      console.log(m.type(), m.text().slice(0, 300))
    })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.stack.slice(0, 450))
    })
    await page.goto('http://localhost:18090/')
    await page.waitForTimeout(2400)
    const snap = async (n) => page.screenshot({ path: __dirname + '/../temp/ide-' + n + '.png' })
    await snap('home')
    await page.mouse.click(225, 624)
    await page.waitForTimeout(2100)
    await snap('start')
    const first = target(1), second = target(1, 1)
    await page.mouse.move(first.from * 0.6, 668)
    await page.mouse.down()
    await page.mouse.move(first.toX * 0.6, first.toY * 0.6, { steps: 5 })
    await page.waitForTimeout(260)
    await snap('preview')
    await page.mouse.up()
    await page.waitForTimeout(460)
    await snap('pull')
    // Wait for the full guided fall, including on a slow IDE preview.
    await page.waitForFunction(() => {
      const scene = Laya.Scene.root.getChildAt(0)
      const game = scene?.components?.find(c => c.game)?.game
      return game?.phase === 'ready' && game.tutorial.target?.slot === 2 && game.hand[2]?.shape === 'box'
    })
    await snap('after-fall')
    await page.mouse.move(second.from * 0.6, 670)
    await page.mouse.down()
    await page.mouse.move(second.toX * 0.6, second.toY * 0.6, { steps: 5 })
    await page.waitForTimeout(260)
    await snap('corner-preview')
    await page.mouse.up()
    await page.waitForFunction(() => {
      const data = JSON.parse(Laya.LocalStorage.getItem('YarnAvalanche.v1') || '{}')
      return data.cleared === 1
    })
    await snap('end')
    const data = await page.evaluate(() => Laya.LocalStorage.getItem('YarnAvalanche.v1'))
    console.log(data)
    assert.equal(JSON.parse(data).best, 3000)
    assert.equal(JSON.parse(data).rankScore, 3000)
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
}
run()
