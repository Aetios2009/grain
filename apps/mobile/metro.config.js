const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');
const sharedRoot = path.resolve(monorepoRoot, 'packages/shared');

const config = getDefaultConfig(projectRoot);

// Watch monorepo shared package and root node_modules for pnpm workspace resolution
config.watchFolders = [monorepoRoot, sharedRoot];

config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

config.resolver.extraNodeModules = {
  '@grain/shared': sharedRoot,
};

module.exports = config;
