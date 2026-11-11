// Metro must watch the repo root so edits in `packages/*` hot reload into the app.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// expo-sqlite's web worker imports its WASM runtime as a module. Web still uses
// the KV adapter at runtime, but Metro resolves the native package graph first.
config.resolver.assetExts.push('wasm');

module.exports = config;
