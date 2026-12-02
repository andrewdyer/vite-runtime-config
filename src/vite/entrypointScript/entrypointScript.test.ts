// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { checkValue } from '@/vite/checkValue';
import { trimValue } from '@/vite/trimValue';
import type { RuntimeSettings, RuntimeSettingType } from '@/vite/types';

import entrypointScript from './entrypointScript';

const settings: RuntimeSettings = {
  apiOrigin: { env: 'API_ORIGIN', type: 'origin' },
  docsUrl: { env: 'DOCS_URL', type: 'url' },
  label: { env: 'LABEL' },
  sentryDsn: { env: 'SENTRY_DSN', type: 'url', optional: true },
};

const valid = {
  API_ORIGIN: 'https://api.example.com/',
  DOCS_URL: 'https://docs.example.com/guide?v=2',
  LABEL: 'Staging EU',
};

describe('entrypointScript', () => {
  let dir: string;
  let out: string;

  /**
   * Runs the generated script with only the given environment, as a container would.
   */
  const run = (env: Record<string, string>) => {
    const script = path.join(dir, '40-runtime-config.sh');
    writeFileSync(script, entrypointScript(settings, out));

    return spawnSync('sh', [script], {
      env: { PATH: process.env.PATH, ...env },
      encoding: 'utf8',
    });
  };

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'vite-runtime-config-'));
    out = path.join(dir, 'config.js');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('should write the settings to config.js, leaving out an unset optional one', () => {
    const result = run(valid);

    expect(result.status).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(
      'window.__RUNTIME_CONFIG__ = {"apiOrigin":"https://api.example.com","docsUrl":"https://docs.example.com/guide?v=2","label":"Staging EU"};\n'
    );
  });

  it('should write an optional setting when it is set', () => {
    const result = run({
      ...valid,
      SENTRY_DSN: 'https://key@sentry.example.com/1',
    });

    expect(result.status).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain(
      '"sentryDsn":"https://key@sentry.example.com/1"'
    );
  });

  it('should write JSON the browser can read', () => {
    run(valid);

    const window: { __RUNTIME_CONFIG__?: unknown } = {};
    new Function('window', readFileSync(out, 'utf8'))(window);

    expect(window.__RUNTIME_CONFIG__).toEqual({
      apiOrigin: 'https://api.example.com',
      docsUrl: 'https://docs.example.com/guide?v=2',
      label: 'Staging EU',
    });
  });

  it('should fail, naming the variable, when a required setting is missing', () => {
    const result = run({ ...valid, LABEL: '' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('vite-runtime-config: LABEL must be set');
  });

  it.each([
    ['API_ORIGIN', 'https://api.example.com/v1', 'with no path'],
    ['API_ORIGIN', 'api.example.com', 'must be an http(s) origin'],
    ['API_ORIGIN', 'https://x.com";alert(1)//', 'plain http(s) origin'],
    ['DOCS_URL', 'https://docs.example.com/a b', 'must not contain'],
    ['DOCS_URL', 'https://x.com/";alert(1)//', 'must not contain'],
    ['LABEL', 'say "hi"', 'must not contain'],
    ['LABEL', 'back\\slash', 'must not contain'],
    ['LABEL', 'line\nbreak', 'must not contain'],
    ['API_ORIGIN', 'https://api.example.com:abc', 'valid host and port'],
    ['API_ORIGIN', 'https://api.example.com?x=1', 'with no path'],
    ['DOCS_URL', 'https://?', 'valid host and port'],
  ])('should refuse %s=%j', (env, value, message) => {
    const result = run({ ...valid, [env]: value });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(message);
  });

  it.each(['http://[::1]:3000', 'http://api_server:8080/'])(
    'should accept %s as an origin',
    (value) => {
      const result = run({ ...valid, API_ORIGIN: value });

      expect(result.status).toBe(0);
    }
  );

  it.each([
    ['origin', 'https://api.example.com'],
    ['origin', 'http://[::1]:3000'],
    ['origin', 'https://api.example.com:abc'],
    ['origin', 'https://api.example.com/v1'],
    ['origin', 'https://key@api.example.com'],
    ['url', 'https://key@sentry.example.com/1'],
    ['url', 'https://docs.example.com:8443/a?b=c#d'],
    ['url', 'https://?'],
    ['url', 'https://docs.example.com/a b'],
  ] as const)('should agree with the dev server on %s %j', (type, value) => {
    const devAccepts = (() => {
      try {
        checkValue('VALUE_UNDER_TEST', value, type);

        return true;
      } catch {
        return false;
      }
    })();
    const script = path.join(dir, 'check.sh');
    writeFileSync(
      script,
      entrypointScript({ x: { env: 'VALUE_UNDER_TEST', type } }, out)
    );
    const result = spawnSync('sh', [script], {
      env: { PATH: process.env.PATH, VALUE_UNDER_TEST: value },
      encoding: 'utf8',
    });

    expect(result.status === 0).toBe(devAccepts);
  });

  it('should trim surrounding whitespace, newlines included, before checking each value', () => {
    const result = run({
      API_ORIGIN: '  https://api.example.com/  ',
      DOCS_URL: '\thttps://docs.example.com/guide?v=2 ',
      LABEL: 'Staging EU\n',
    });

    expect(result.status).toBe(0);
    expect(readFileSync(out, 'utf8')).toBe(
      'window.__RUNTIME_CONFIG__ = {"apiOrigin":"https://api.example.com","docsUrl":"https://docs.example.com/guide?v=2","label":"Staging EU"};\n'
    );
  });

  it('should fail when a required setting is only whitespace', () => {
    const result = run({ ...valid, LABEL: '   ' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('vite-runtime-config: LABEL must be set');
  });

  it('should leave out an optional setting of only whitespace', () => {
    const result = run({ ...valid, SENTRY_DSN: ' \t ' });

    expect(result.status).toBe(0);
    expect(readFileSync(out, 'utf8')).not.toContain('sentryDsn');
  });

  describe('should handle whitespace as the dev server does', () => {
    const padding = [' ', '\t', '\n', '\v', '\f', '\r', '\u00a0'];
    const cases = (['string', 'url', 'origin'] as const).flatMap(
      (type): [RuntimeSettingType, string][] => {
        const base =
          type === 'string' ? 'Staging EU' : 'https://api.example.com';

        return padding.flatMap((pad) => [
          [type, `${pad}${base}${pad}`],
          [type, `${pad}${pad}`],
        ]);
      }
    );

    it.each(cases)('for %s %j', (type, value) => {
      const devResult = (() => {
        const trimmed = trimValue(value);

        if (!trimmed) {
          return undefined;
        }

        try {
          return checkValue('VALUE_UNDER_TEST', trimmed, type);
        } catch {
          return undefined;
        }
      })();
      const script = path.join(dir, 'check.sh');
      writeFileSync(
        script,
        entrypointScript({ x: { env: 'VALUE_UNDER_TEST', type } }, out)
      );
      const result = spawnSync('sh', [script], {
        env: { PATH: process.env.PATH, VALUE_UNDER_TEST: value },
        encoding: 'utf8',
      });
      const scriptResult =
        result.status === 0
          ? (() => {
              const window: { __RUNTIME_CONFIG__?: { x?: string } } = {};
              new Function('window', readFileSync(out, 'utf8'))(window);

              return window.__RUNTIME_CONFIG__?.x;
            })()
          : undefined;

      expect(scriptResult).toBe(devResult);
    });
  });

  it('should check an optional setting when it is set', () => {
    const result = run({ ...valid, SENTRY_DSN: 'not a url' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('SENTRY_DSN must be an http(s) URL');
  });

  it('should refuse an output path containing a quote', () => {
    expect(() => entrypointScript(settings, "/srv/it's/config.js")).toThrow(
      "can't contain a quote"
    );
  });
});
