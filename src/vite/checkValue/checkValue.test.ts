// @vitest-environment node
import checkValue from './checkValue';

describe('checkValue', () => {
  it('should drop an origin’s trailing slash', () => {
    expect(checkValue('API', 'https://api.example.com/', 'origin')).toBe(
      'https://api.example.com'
    );
    expect(checkValue('API', 'http://localhost:3000', 'origin')).toBe(
      'http://localhost:3000'
    );
  });

  it.each([
    'api.example.com',
    'https://api.example.com/v1',
    'ftp://api.example.com',
    'https://',
    'https://api.example.com";alert(1)//',
    'https://api.example.com:abc',
    'https://api.example.com?x=1',
    'https://key@api.example.com',
  ])('should refuse %s as an origin', (value) => {
    expect(() => checkValue('API', value, 'origin')).toThrow(
      'API must be a plain http(s) origin'
    );
  });

  it.each([
    'http://[::1]:3000',
    'http://api_server:8080',
    'https://api.example.com',
  ])('should accept %s as an origin', (value) => {
    expect(checkValue('API', value, 'origin')).toBe(value);
  });

  it('should accept a URL with a path and query', () => {
    expect(
      checkValue('API', 'https://api.example.com/v1?region=eu#top', 'url')
    ).toBe('https://api.example.com/v1?region=eu#top');
  });

  it.each([
    'api.example.com/v1',
    'https://api.example.com/a b',
    'https://api.example.com/"',
    'https://api.example.com/<script>',
    'https://?',
    'https://api.example.com:abc/v1',
  ])('should refuse %s as a URL', (value) => {
    expect(() => checkValue('API', value, 'url')).toThrow(
      'API must be an http(s) URL'
    );
  });

  it('should accept a URL with user information, such as a Sentry DSN', () => {
    expect(checkValue('DSN', 'https://key@sentry.example.com/1', 'url')).toBe(
      'https://key@sentry.example.com/1'
    );
  });

  it('should accept text with spaces', () => {
    expect(checkValue('LABEL', 'Staging EU', 'string')).toBe('Staging EU');
  });

  it.each(['say "hi"', 'back\\slash', 'line\nbreak'])(
    'should refuse %j as text',
    (value) => {
      expect(() => checkValue('LABEL', value, 'string')).toThrow(
        'LABEL must not contain'
      );
    }
  );
});
