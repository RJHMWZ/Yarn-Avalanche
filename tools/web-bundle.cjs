const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const root = path.resolve(__dirname, '..')
const exported = root + '/release/bytedancegame/libs'
const engine =
  process.env.LAYA_LIBS ||
  (fs.existsSync(exported + '/laya.core.js') ? exported : 'F:/softwares/LayaAirIDE/resources/engine/libs')
const libs = ['core', 'webgl_2D']

// Both exports ship the same assets. Preserve stable order for TT texture indices.
const unused = new Set([
  'CatHappy.mp3',
  'GameOver.mp3',
  'Icon_Trophy_Gold_l.png',
  'RankingPodium_1.png',
  'RankingPodium_2.png',
  'RankingPodium_3.png',
])
function resources() {
  const files = []
  for (const dir of ['resources/yarn/', 'resources/audio/']) {
    for (const name of fs.readdirSync(root + '/assets/' + dir).sort()) {
      if (!unused.has(name) && /\.(png|jpg|mp3)$/.test(name)) files.push(dir + name)
    }
  }
  return files
}

function bundle(standalone = false, minify = false) {
  const uuid = JSON.parse(fs.readFileSync(root + '/src/Main.ts.meta')).uuid
  const src = fs.readFileSync(root + '/src/Main.ts', 'utf8')
  if (
    !uuid ||
    !src.includes('@regClass()') ||
    JSON.parse(fs.readFileSync(root + '/assets/Scene.ls'))._$comp[0]._$type !== uuid
  )
    throw Error('Main.ts and Scene.ls do not match')
  const contents = src.replace('@regClass()', '@regClass(' + JSON.stringify(uuid) + ')')
  return esbuild.buildSync({
    stdin: { contents, loader: 'ts', resolveDir: root + '/src' },
    tsconfig: root + '/tsconfig.json',
    target: 'es2018',
    bundle: true,
    format: 'iife',
    globalName: 'Yarn',
    minify,
    define: { YARN_STANDALONE: String(standalone) },
    write: false,
  }).outputFiles[0].text
}
module.exports = { root, engine, libs, bundle, resources }
