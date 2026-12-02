/**
 * Represents what a setting's value must be, checked when the container starts and by the dev
 * server.
 *
 * @remarks
 * - `origin`: an `http(s)` origin with no path, such as `https://api.example.com`; a trailing
 *   slash is dropped.
 * - `url`: an `http(s)` URL, with a path, query or fragment if wanted.
 * - `string`: any text without quotes, backslashes or control characters.
 */
export type RuntimeSettingType = 'origin' | 'url' | 'string';

/**
 * Describes one of the app's runtime settings.
 */
export interface RuntimeSettingDefinition {
  /**
   * The environment variable the setting is read from, such as `API_URL`: the container's when
   * it starts, or the dev server's, `.env` files included.
   *
   * @remarks
   * Surrounding ASCII whitespace (spaces, tabs, newlines, vertical tabs, form feeds and carriage
   * returns) is removed before the value is checked, and a value of only whitespace counts as not
   * set. Other spaces, such as U+00A0, are kept.
   */
  env: string;
  /**
   * The rules the value must meet before it's written to `/config.js`.
   *
   * @defaultValue `'string'`
   */
  type?: RuntimeSettingType;
  /**
   * Whether the app runs without the setting. When false, the container won't start, and the dev
   * server won't either, without it.
   *
   * @defaultValue `false`
   */
  optional?: boolean;
  /**
   * The value the dev and preview servers use when the environment variable isn't set, such as
   * `http://localhost:3000`. Never used by the image.
   *
   * @remarks
   * When omitted, the dev and preview servers need the environment variable, unless
   * {@link RuntimeSettingDefinition.optional} is `true`.
   */
  development?: string;
}

/**
 * Describes the app's runtime settings, keyed by the name the app reads each one by, such as
 * `apiUrl`.
 */
export type RuntimeSettings = Record<string, RuntimeSettingDefinition>;
