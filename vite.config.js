import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const sdk = JSON.parse(readFileSync(new URL('./node_modules/spatiall-studio-sdk/package.json', import.meta.url), 'utf8'));

export default defineConfig({
  // Relative asset paths, so the build works under https://<user>.github.io/<repo>/
  base: './',
  define: { __SDK_VERSION__: JSON.stringify(sdk.version) },
});
