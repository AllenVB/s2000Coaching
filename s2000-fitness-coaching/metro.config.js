// The app reads the website's type and helper files (frontend/src/types, and the calculators in frontend/src/lib)
// instead of keeping copies, so Metro has to watch those folders too. The files it reads import nothing from
// node_modules.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
config.watchFolders = [
  ...(config.watchFolders ?? []),
  path.resolve(__dirname, '../frontend/src/types'),
  path.resolve(__dirname, '../frontend/src/lib'),
]

module.exports = config
