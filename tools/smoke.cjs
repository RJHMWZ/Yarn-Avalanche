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
    await page.mouse.click(225, 690)
    await page.waitForTimeout(280)
    await snap('album')
    await page.mouse.click(119, 170)
    await page.waitForTimeout(2100)
    await snap('start')
    await page.mouse.move(225, 668)
    await page.mouse.down()
    await page.mouse.move(225, 415, { steps: 7 })
    await pause(380)
    await snap('drag')
    await page.mouse.up()
    await pause(520)
    await snap('tear')
    await pause(580)
    await snap('drop')
    await pause(1330)
    await snap('knit')
    await pause(2000)
    await snap('end')
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
