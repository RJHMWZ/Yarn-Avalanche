// Legacy build entry point. Both optional full-tile material sheets are packed together.
module.exports = require('./face-skins.cjs')
if (require.main === module) module.exports()
