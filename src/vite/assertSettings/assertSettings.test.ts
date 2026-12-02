// @vitest-environment node
import assertSettings from './assertSettings';

describe('assertSettings', () => {
  it('should accept valid declarations', () => {
    expect(() =>
      assertSettings({
        apiUrl: { env: 'API_URL', type: 'url' },
        sentryDsn: { env: 'SENTRY_DSN', optional: true },
      })
    ).not.toThrow();
  });

  it('should refuse a name that is not an identifier', () => {
    expect(() => assertSettings({ 'api-url': { env: 'API_URL' } })).toThrow(
      '"api-url" isn\'t a valid setting name'
    );
  });

  it('should refuse a name containing $, which the shell would expand', () => {
    expect(() => assertSettings({ $api: { env: 'API' } })).toThrow(
      '"$api" isn\'t a valid setting name'
    );
  });

  it('should refuse __proto__, which a plain object ignores', () => {
    const settings = JSON.parse('{"__proto__":{"env":"PROTO"}}');

    expect(() => assertSettings(settings)).toThrow(
      '"__proto__" isn\'t a valid setting name'
    );
  });

  it.each(['json', 'value'])(
    'should refuse %s as an environment variable name, which the script uses',
    (env) => {
      expect(() => assertSettings({ apiUrl: { env } })).toThrow(
        `apiUrl's env, "${env}", is used by the start-up script`
      );
    }
  );

  it('should refuse an environment variable name that could break the script', () => {
    expect(() =>
      assertSettings({ apiUrl: { env: 'API_URL; rm -rf /' } })
    ).toThrow("apiUrl's env");
  });

  it('should refuse an unknown type', () => {
    expect(() =>
      assertSettings({
        apiUrl: { env: 'API_URL', type: 'number' as 'string' },
      })
    ).toThrow("apiUrl's type");
  });
});
