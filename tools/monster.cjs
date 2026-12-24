// Legacy build entry point. The garden renderer owns the board, tray and menus.
module.exports = require('./garden.cjs')
if (require.main === module) module.exports()
