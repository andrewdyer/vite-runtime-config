import { chmod, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { type Connect, loadEnv, type Plugin, type ResolvedConfig } from 'vite';

import { assertSettings } from '@/vite/assertSettings';
import { checkValue } from '@/vite/checkValue';
import { entrypointScript } from '@/vite/entrypointScript';
import { trimValue } from '@/vite/trimValue';
import type { RuntimeSettings } from '@/vite/types';

/**
 * Describes where and how the build writes the container's start-up script, set through
 * {@link RuntimeConfigOptions.entrypoint}.
 */
export interface RuntimeConfigEntrypointOptions {
  /**
   * The directory the script is written to, relative to Vite's root. Copy it into the image's
   * `/docker-entrypoint.d/`.
   *
   * @defaultValue `'docker-entrypoint.d'`
   */
  outDir?: string;
  /**
   * The script's file name. The default's `40-` prefix makes nginx's entrypoint run it after its
   * own scripts.
   *
   * @defaultValue `'40-runtime-config.sh'`
   */
  fileName?: string;
  /**
   * The directory nginx serves the app from, where the script writes `config.js`. A trailing
   * slash is dropped.
   *
   * @defaultValue `'/usr/share/nginx/html'`
   */
  htmlRoot?: string;
}

/**
 * Describes the options accepted by runtimeConfig.
 */
export interface RuntimeConfigOptions {
  /**
   * The app's runtime settings, keyed by the name it reads each one by, such as `apiUrl`.
   */
  settings: RuntimeSettings;
  /**
   * Where the build writes the container's start-up script, or false to write none.
   *
   * @remarks
   * When omitted, the script is written using the defaults of
   * {@link RuntimeConfigEntrypointOptions}.
   */
  entrypoint?: RuntimeConfigEntrypointOptions | false;
}

/**
 * Creates the Vite plugin that serves the app's runtime settings as `/config.js`, and generates
 * the script that writes it in the container.
 *
 * @param options - The app's settings, and where to write the start-up script.
 * @returns The plugin, to add to the `plugins` array of the Vite config.
 * @throws {@link Error}
 * Thrown when a setting's declaration is invalid, and when the dev or preview server starts
 * without a required setting or with an invalid value.
 *
 * @remarks
 * - Adds `<script src="/config.js"></script>` to `index.html`, before the app's own scripts.
 * - Serves `/config.js` in development and preview from the environment, `.env` files included,
 *   or each setting's `development` value.
 * - On `vite build`, writes the start-up script, by default to
 *   `docker-entrypoint.d/40-runtime-config.sh`.
 *   Nothing is added to the build's output, which names no hostnames.
 */
function runtimeConfig(options: RuntimeConfigOptions): Plugin {
  const { settings, entrypoint = {} } = options;
  assertSettings(settings);

  let config: ResolvedConfig;

  const configPath = () => `${config.base}config.js`;

  /**
   * Resolves each setting from the environment or its development value, trimming and checking
   * each. A value of only whitespace counts as not set.
   */
  const developmentSettings = (): Record<string, string> => {
    const env = loadEnv(config.mode, config.envDir || config.root, '');
    const values: Record<string, string> = {};

    for (const [name, definition] of Object.entries(settings)) {
      const value =
        trimValue(env[definition.env] ?? '') ||
        trimValue(definition.development ?? '');

      if (!value) {
        if (definition.optional) {
          continue;
        }

        throw new Error(
          `vite-runtime-config: set ${definition.env} or give ${name} a development value.`
        );
      }

      values[name] = checkValue(
        definition.env,
        value,
        definition.type ?? 'string'
      );
    }

    return values;
  };

  /**
   * Answers requests for `/config.js` with the development settings.
   */
  const serve = (): Connect.NextHandleFunction => {
    const body = `window.__RUNTIME_CONFIG__ = ${JSON.stringify(developmentSettings())};\n`;

    return (request, response, next) => {
      if (request.url?.split('?')[0] !== configPath()) {
        next();

        return;
      }

      response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      response.end(body);
    };
  };

  return {
    name: 'vite-runtime-config',
    configResolved(resolved) {
      config = resolved;
    },
    transformIndexHtml() {
      return [
        {
          tag: 'script',
          attrs: { src: configPath() },
          injectTo: 'head-prepend',
        },
      ];
    },
    configureServer(server) {
      server.middlewares.use(serve());
    },
    configurePreviewServer(server) {
      server.middlewares.use(serve());
    },
    async writeBundle() {
      if (entrypoint === false || config.command !== 'build') {
        return;
      }

      const outDir = path.resolve(
        config.root,
        entrypoint.outDir ?? 'docker-entrypoint.d'
      );
      const file = path.join(
        outDir,
        entrypoint.fileName ?? '40-runtime-config.sh'
      );
      const htmlRoot = (entrypoint.htmlRoot ?? '/usr/share/nginx/html').replace(
        /\/$/,
        ''
      );
      await mkdir(outDir, { recursive: true });
      await writeFile(
        file,
        entrypointScript(settings, `${htmlRoot}/config.js`)
      );
      await chmod(file, 0o755);
    },
  };
}

export default runtimeConfig;
