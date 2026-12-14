require('esbuild').buildSync({
  entryPoints: [__dirname + '/test.ts'],
  bundle: true,
  platform: 'node',
  outfile: __dirname + '/../temp/test.cjs',
})
require('../temp/test.cjs')
