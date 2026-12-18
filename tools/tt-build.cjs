// Reuse the IDE's platform adapter, engine and project settings. Never overwrite the IDE export.
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const root = path.resolve(__dirname, '..')
const template = path.resolve(process.env.LAYA_TT_TEMPLATE || root + '/release/bytedancegame')
const out = root + '/release/bytedancegame-optimized'
if (!fs.existsSync(template + '/game.js') || path.relative(template, out) === '')
  throw Error('Export the project for ByteDance in LayaAir first, or set LAYA_TT_TEMPLATE to the IDE export.')
const read = (file) => fs.readFileSync(path.join(template, file), 'utf8')
const files = new Map()
const add = (file, contents) => files.set(file, Buffer.from(contents))
const target = 'es2018'
const minify = (js) => esbuild.transformSync(js, { minify: true, target }).code
const boot = read('game.js').replace(/require\(["']libs\/laya\.ui2\.js["']\);?/g, '')
for (const [, file] of boot.matchAll(/require\(["']([^"']+)["']\)/g)) {
  if (file === 'js/index.js' || file === 'js/bundle.js') continue
  if (!/^(libs\/)?[\w.-]+\.js$/.test(file)) throw Error('Unknown TT dependency ' + file)
  add(file, read(file))
}
if (!files.has('libs/laya.core.js') || !files.has('libs/laya.adapter-bytedance.js'))
  throw Error('Unexpected LayaAir engine export')
add('game.js', minify(boot))
const manifest = JSON.parse(read('game.json'))
manifest.deviceOrientation = 'portrait'
add('game.json', JSON.stringify(manifest, null, 2))
for (const file of ['project.config.json', 'Scene.ls']) add(file, read(file))

const index = read('js/index.js')
const configExpr = /JSON\.parse\(\x60(.*?)\x60\)/s
const config = JSON.parse(index.match(configExpr)?.[1] || '{}')
if (
  config.startupScene !== 'Scene.ls' ||
  config.pkgs?.length !== 1 ||
  config.pkgs[0].path !== '' ||
  config.pkgs[0].hash ||
  config.pkgs[0].remoteUrl
)
  throw Error('Expected a single local package and Scene.ls in the LayaAir export')
delete config.addons?.['laya.ui']
config.UI = { alwaysIncludeDefaultSkin: false }
add('js/index.js', minify(index.replace(configExpr, () => JSON.stringify(config))))

const mainId = JSON.parse(read('Scene.ls'))._$comp[0]._$type
const src = fs.readFileSync(root + '/src/Main.ts', 'utf8')
if (!mainId || !src.includes('@regClass()')) throw Error('Unable to register Main with Scene.ls')
const bundle = esbuild.buildSync({
  stdin: {
    contents: src.replace('@regClass()', '@regClass(' + JSON.stringify(mainId) + ')'),
    loader: 'ts',
    resolveDir: root + '/src',
  },
  tsconfig: root + '/tsconfig.json',
  target,
  bundle: true,
  minify: true,
  write: false,
})
add('js/bundle.js', bundle.outputFiles[0].contents)

// Keep the IDE's texture import settings. File indices change when the UI atlas is removed.
const metadata = JSON.parse(read('fileconfig.json')).config
const images = []
const skip = new Set([
  'Icon_Trophy_Gold_l.png',
  'RankingPodium_1.png',
  'RankingPodium_2.png',
  'RankingPodium_3.png',
  'CatHappy.mp3',
  'GameOver.mp3',
])
for (const dir of ['yarn', 'audio']) {
  const prefix = 'resources/' + dir + '/'
  const base = root + '/assets/' + prefix
  for (const name of fs.readdirSync(base).sort()) {
    if (skip.has(name) || !/\.(png|jpg|mp3)$/.test(name)) continue
    add(prefix + name, fs.readFileSync(base + name))
    if (dir === 'yarn') images.push(name)
  }
}
const settings = images.map((name, i) => {
  const ext = path.extname(name).slice(1)
  const entry = metadata.find((item) => item.t === 0 && item.files?.[0].ext === ext)
  if (!entry) throw Error('No texture import settings for ' + name)
  return { ...entry, i }
})
add('fileconfig.json', JSON.stringify({ files: { 'resources/yarn': images }, config: settings }))
if (fs.existsSync(out)) {
  for (const file of fs.readdirSync(out, { recursive: true })) {
    if (!files.has(file.replaceAll('\\', '/')) && fs.statSync(path.join(out, file)).isFile())
      throw Error('Unexpected file in optimized export. Move it before rebuilding: ' + file)
  }
}
const sizes = {}
for (const [name, data] of files) {
  fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true })
  fs.writeFileSync(path.join(out, name), data)
  const group = name.includes('/') ? path.posix.dirname(name) : 'platform'
  sizes[group] = (sizes[group] || 0) + data.length
}
console.table(sizes)
console.log(
  out,
  files.size,
  'files,',
  Object.values(sizes).reduce((a, b) => a + b),
  'bytes',
)
