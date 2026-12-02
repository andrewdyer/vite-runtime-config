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
