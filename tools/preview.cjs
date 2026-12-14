const http = require('http'),
  path = require('path'),
  fs = require('fs'),
  esbuild = require('esbuild')
const engine = process.env.LAYA_LIBS || 'F:/softwares/LayaAirIDE/resources/engine/libs'
const root = path.resolve(__dirname, '..')
const libs = ['core', 'webgl_2D']
const html =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Yarn Avalanche</title>' +
  libs.map((s) => '<script src="/laya.' + s + '.js"></script>').join('') +
  '<body><script src="/game.js"></script><script>Laya.init(750,1334).then(()=>Laya.Scene.open("Scene.ls")).then(s=>window.scene=s).catch(e=>console.error(e.stack))</script>'
function start(port = 7350) {
  const server = http.createServer((req, res) => {
    const file = new URL(req.url, 'http://localhost').pathname
    if (file === '/') {
      res.setHeader('Content-Type', 'text/html')
      return res.end(html)
    }
    if (file === '/favicon.ico') {
      res.statusCode = 204
      return res.end()
    }
    if (file === '/game.js') {
      const src = fs
        .readFileSync(root + '/src/Main.ts', 'utf8')
        .replace(
          '@regClass()',
          '@regClass("' + JSON.parse(fs.readFileSync(root + '/src/Main.ts.meta')).uuid + '")',
        )
      const out = esbuild.buildSync({
        stdin: { contents: src, loader: 'ts', resolveDir: root + '/src' },
        tsconfig: root + '/tsconfig.json',
        target: 'es2018',
        bundle: true,
        format: 'iife',
        globalName: 'Yarn',
        write: false,
      })
      res.setHeader('Content-Type', 'application/javascript')
      return res.end(out.outputFiles[0].contents)
    }
    const base = path.resolve(file.startsWith('/laya.') ? engine : root + '/assets'),
      abs = path.resolve(base, '.' + file)
    if (!abs.startsWith(base + path.sep) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      res.statusCode = 404
      return res.end()
    }
    res.setHeader(
      'Content-Type',
      {
        '.ls': 'application/json',
        '.js': 'application/javascript',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.mp3': 'audio/mpeg',
      }[path.extname(abs)] || 'application/octet-stream',
    )
    fs.createReadStream(abs).pipe(res)
  })
  return server.listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port))
}
module.exports = start
if (require.main === module) start()
