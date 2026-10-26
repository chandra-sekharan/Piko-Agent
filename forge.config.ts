import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { cp } from 'node:fs/promises';
import path from 'node:path';

// Vite leaves these out of the bundle (see vite.main.config.ts), so they're copied into the app.
// sherpa-onnx-node loads its native part from the package for this platform, like sherpa-onnx-linux-x64.
const RUNTIME_MODULES = [
  'sherpa-onnx-node',
  `sherpa-onnx-${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`,
  'playwright-core',
];

const config: ForgeConfig = {
  packagerConfig: {
    // Native libraries can't load from inside the asar archive.
    asar: { unpack: '**/node_modules/sherpa-onnx-*/**' },
  },
  hooks: {
    packageAfterCopy: async (_config, buildPath) => {
      for (const name of RUNTIME_MODULES) {
        await cp(path.join(__dirname, 'node_modules', name), path.join(buildPath, 'node_modules', name), { recursive: true });
      }
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({}),
    new MakerZIP({}, ['darwin']),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: {
            main: 'src/main/index.ts',
          },
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: {
            preload: 'src/preload/index.ts',
          },
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
  ],
};

export default config;
