import {
  optionalRuntimeSetting,
  RUNTIME_CONFIG_GLOBAL,
  runtimeSetting,
  setRuntimeSettings,
} from './runtimeSetting';

describe('runtimeSetting', () => {
  afterEach(() => {
    setRuntimeSettings(undefined);
  });

  it('should read settings from the global /config.js sets', () => {
    expect(RUNTIME_CONFIG_GLOBAL).toBe('__RUNTIME_CONFIG__');
  });

  it('should return a setting', () => {
    setRuntimeSettings({ apiUrl: 'https://api.example.com' });

    expect(runtimeSetting('apiUrl')).toBe('https://api.example.com');
  });

  it('should throw, naming the setting, when /config.js did not run', () => {
    expect(() => runtimeSetting('apiUrl')).toThrow(
      "apiUrl isn't configured: /config.js must set it."
    );
  });

  it('should throw when the setting is empty or not a string', () => {
    (window as unknown as Record<string, unknown>)[RUNTIME_CONFIG_GLOBAL] = {
      apiUrl: '',
      retries: 3,
    };

    expect(() => runtimeSetting('apiUrl')).toThrow();
    expect(() => runtimeSetting('retries')).toThrow();
  });
});

describe('optionalRuntimeSetting', () => {
  afterEach(() => {
    setRuntimeSettings(undefined);
  });

  it('should return a setting', () => {
    setRuntimeSettings({
      sentryDsn: 'https://key@sentry.example.com/1',
    });

    expect(optionalRuntimeSetting('sentryDsn')).toBe(
      'https://key@sentry.example.com/1'
    );
  });

  it('should return undefined when the setting is missing, empty or not a string', () => {
    expect(optionalRuntimeSetting('sentryDsn')).toBeUndefined();

    (window as unknown as Record<string, unknown>)[RUNTIME_CONFIG_GLOBAL] = {
      sentryDsn: '',
      retries: 3,
    };

    expect(optionalRuntimeSetting('sentryDsn')).toBeUndefined();
    expect(optionalRuntimeSetting('retries')).toBeUndefined();
  });
});

describe('setRuntimeSettings', () => {
  it('should set the global /config.js would, and clear it', () => {
    setRuntimeSettings({ apiUrl: 'https://api.example.com' });

    expect(
      (window as unknown as Record<string, unknown>)[RUNTIME_CONFIG_GLOBAL]
    ).toEqual({ apiUrl: 'https://api.example.com' });

    setRuntimeSettings(undefined);

    expect(
      (window as unknown as Record<string, unknown>)[RUNTIME_CONFIG_GLOBAL]
    ).toBeUndefined();
  });
});
