// @vitest-environment node
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  build,
  createServer,
  type InlineConfig,
  preview,
  type PreviewServer,
  type ViteDevServer,
} from 'vite';

import { runtimeConfig, type RuntimeConfigOptions } from '.';

const options: RuntimeConfigOptions = {
  settings: {
    apiOrigin: {
      env: 'TEST_API_ORIGIN',
      type: 'origin',
      development: 'http://localhost:3000',
    },
    label: { env: 'TEST_LABEL' },
    sentryDsn: { env: 'TEST_SENTRY_DSN', type: 'url', optional: true },
  },
};

describe('runtimeConfig', () => {
  let root: string;
  let server: ViteDevServer | PreviewServer | undefined;

  /**
   * A Vite config for a minimal app in the temporary root, with the plugin.
   */
  const inline = (
    pluginOptions: RuntimeConfigOptions = options
  ): InlineConfig => ({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [runtimeConfig(pluginOptions)],
    server: { port: 0 },
    preview: { port: 0 },
  });

  /**
   * Fetches a path from the running server.
   */
  const get = async (pathname: string) => {
    const address = server?.httpServer?.address() as AddressInfo;

    return fetch(`http://localhost:${address.port}${pathname}`);
  };

  beforeEach(() => {
    // The real path, as macOS's temporary directory is behind a symlink that Vite's build won't follow.
    root = realpathSync(
      mkdtempSync(path.join(tmpdir(), 'vite-runtime-config-'))
    );
    writeFileSync(
      path.join(root, 'index.html'),
      '<!doctype html><html><head><title>app</title></head><body><script type="module" src="/main.ts"></script></body></html>'
    );
    writeFileSync(path.join(root, 'main.ts'), 'console.log("app");\n');
    writeFileSync(path.join(root, '.env'), 'TEST_LABEL=From .env\n');
  });

  afterEach(async () => {
    await server?.close();
    server = undefined;
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });

  it('should refuse invalid declarations at once', () => {
    expect(() =>
      runtimeConfig({ settings: { 'api-url': { env: 'API_URL' } } })
    ).toThrow("isn't a valid setting name");
  });

  describe('in development', () => {
    it('should serve /config.js from .env files and development values, uncached', async () => {
      server = await createServer(inline());
      await server.listen();

      const response = await get('/config.js');

      expect(response.headers.get('content-type')).toBe(
        'text/javascript; charset=utf-8'
      );
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.text()).toBe(
        'window.__RUNTIME_CONFIG__ = {"apiOrigin":"http://localhost:3000","label":"From .env"};\n'
      );
    });

    it('should prefer the environment, and check each value', async () => {
      vi.stubEnv('TEST_API_ORIGIN', 'https://api.example.com/');
      vi.stubEnv('TEST_SENTRY_DSN', 'https://key@sentry.example.com/1');
      server = await createServer(inline());
      await server.listen();

      expect(await (await get('/config.js?t=1')).text()).toBe(
        'window.__RUNTIME_CONFIG__ = {"apiOrigin":"https://api.example.com","label":"From .env","sentryDsn":"https://key@sentry.example.com/1"};\n'
      );
    });

    it('should trim surrounding whitespace before checking each value', async () => {
      vi.stubEnv('TEST_API_ORIGIN', '  https://api.example.com/  ');
      vi.stubEnv('TEST_LABEL', '  Padded  ');
      server = await createServer(inline());
      await server.listen();

      expect(await (await get('/config.js?t=2')).text()).toBe(
        'window.__RUNTIME_CONFIG__ = {"apiOrigin":"https://api.example.com","label":"Padded"};\n'
      );
    });

    it('should treat a value of only whitespace as not set', async () => {
      vi.stubEnv('TEST_API_ORIGIN', '   ');
      vi.stubEnv('TEST_SENTRY_DSN', ' ');
      server = await createServer(inline());
      await server.listen();

      expect(await (await get('/config.js?t=3')).text()).toBe(
        'window.__RUNTIME_CONFIG__ = {"apiOrigin":"http://localhost:3000","label":"From .env"};\n'
      );
    });

    it('should not start with a required setting of only whitespace', async () => {
      vi.stubEnv('TEST_LABEL', '   ');

      await expect(
        createServer(inline()).then((created) => {
          server = created;

          return created.listen();
        })
      ).rejects.toThrow('set TEST_LABEL or give label a development value');
    });

    it('should load /config.js before the app', async () => {
      server = await createServer(inline());
      await server.listen();

      const html = await (await get('/')).text();

      expect(html).toMatch(/<head>\s*<script src="\/config\.js"><\/script>/);
    });

    it('should serve /config.js under the app’s base', async () => {
      server = await createServer({ ...inline(), base: '/app/' });
      await server.listen();

      expect((await get('/app/config.js')).status).toBe(200);
      expect(await (await get('/app/')).text()).toContain(
        '<script src="/app/config.js"></script>'
      );
    });

    it('should not start without a required setting', async () => {
      rmSync(path.join(root, '.env'));

      await expect(
        createServer(inline()).then((created) => {
          server = created;

          return created.listen();
        })
      ).rejects.toThrow('set TEST_LABEL or give label a development value');
    });

    it('should not start with an invalid value', async () => {
      vi.stubEnv('TEST_API_ORIGIN', 'https://api.example.com/v1');

      await expect(
        createServer(inline()).then((created) => {
          server = created;

          return created.listen();
        })
      ).rejects.toThrow('TEST_API_ORIGIN must be a plain http(s) origin');
    });
  });

  describe('on build', () => {
    it('should write the start-up script, and nothing with a hostname to the output', async () => {
      await build(inline());

      const script = path.join(
        root,
        'docker-entrypoint.d',
        '40-runtime-config.sh'
      );
      expect(statSync(script).mode & 0o777).toBe(0o755);
      expect(readFileSync(script, 'utf8')).toContain(
        "> '/usr/share/nginx/html/config.js'"
      );
      expect(existsSync(path.join(root, 'dist', 'config.js'))).toBe(false);
      const html = readFileSync(path.join(root, 'dist', 'index.html'), 'utf8');
      expect(html).toContain('<script src="/config.js"></script>');
      expect(html).not.toContain('localhost');
    });

    it('should write the script where it is told to', async () => {
      await build(
        inline({
          ...options,
          entrypoint: {
            outDir: 'docker',
            fileName: '50-config.sh',
            htmlRoot: '/srv/www/',
          },
        })
      );

      expect(
        readFileSync(path.join(root, 'docker', '50-config.sh'), 'utf8')
      ).toContain("> '/srv/www/config.js'");
    });

    it('should write no script when told not to', async () => {
      await build(inline({ ...options, entrypoint: false }));

      expect(existsSync(path.join(root, 'docker-entrypoint.d'))).toBe(false);
    });
  });

  describe('in preview', () => {
    it('should serve /config.js', async () => {
      await build(inline());
      server = await preview(inline());

      expect(await (await get('/config.js')).text()).toBe(
        'window.__RUNTIME_CONFIG__ = {"apiOrigin":"http://localhost:3000","label":"From .env"};\n'
      );
    });
  });
});
