const { chromium } = require('playwright-core'),
  start = require('./preview.cjs')
require('fs').mkdirSync(__dirname + '/../temp', { recursive: true })
const server = start(0)
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 450, height: 800 } })
    page.on('console', (m) => console.log(m.type(), m.text().slice(0, 600)))
    page.on('pageerror', (e) => console.log(e.stack?.slice(0, 600)))
    page.on('response', (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status())
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    const pause = (t) => page.waitForTimeout(t)
    const snap = async (n) => {
      await page.screenshot({ path: __dirname + '/../temp/' + n + '.png' })
      console.log(
        n,
        await page.evaluate(() => {
          let g = window.scene?.getComponent(Yarn.Main)?.game
          return [g?.phase, g?.score, g?.knit.shown, g?.drag?.x, g?.drag?.y, g?.elapsed]
        }),
      )
    }
    await pause(2200)
    await snap('home')
    await page.mouse.click(225, 624)
    await page.waitForTimeout(2100)
    await snap('start')
    await page.mouse.move(225, 668)
    await page.mouse.down()
    await page.mouse.move(225, 435, { steps: 7 })
    await pause(380)
    await snap('drag')
    await page.mouse.up()
    await pause(520)
    await snap('tear')
    await page.waitForFunction(() => scene.getComponent(Yarn.Main).game.phase === 'drop')
    await snap('drop')
    await page.waitForFunction(() => scene.getComponent(Yarn.Main).game.phase === 'ready')
    await snap('after-fall')
    await page.mouse.move(363, 670)
    await page.mouse.down()
    await page.mouse.move(299, 287, { steps: 7 })
    await pause(260)
    await snap('column')
    await page.mouse.up()
    await page.waitForFunction(() => scene.getComponent(Yarn.Main).game.phase === 'knit')
    await pause(850)
    await snap('knit')
    await page.waitForFunction(() => scene.getComponent(Yarn.Main).game.phase === 'ranking')
    await snap('end')
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
