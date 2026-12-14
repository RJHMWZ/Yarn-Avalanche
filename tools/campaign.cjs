process.chdir(__dirname + '/..')
require('esbuild').buildSync({
  entryPoints: ['tools/campaign.ts'],
  bundle: true,
  platform: 'node',
  outfile: 'temp/campaign.cjs',
})
require('../temp/campaign.cjs')
