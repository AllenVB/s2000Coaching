// The app reads the website's type and helper files (frontend/src/types) instead of keeping copies, so Metro has to
// watch that folder too. Those files import nothing from node_modules.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../frontend/src/types')]

module.exports = config
