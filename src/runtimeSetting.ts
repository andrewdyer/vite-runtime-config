/**
 * The name of the global that `/config.js` sets, holding the deployment's settings.
 */
export const RUNTIME_CONFIG_GLOBAL = '__RUNTIME_CONFIG__';

/**
 * Describes the deployment's settings, keyed by name, as `/config.js` sets them.
 */
export type RuntimeSettingValues = Record<string, string>;

/**
 * Describes the browser window with the global that `/config.js` sets, which is undefined when the
 * script didn't run.
 */
type WindowWithSettings = Window & {
  [RUNTIME_CONFIG_GLOBAL]?: Record<string, unknown>;
};

/**
 * Updates the deployment's settings, replacing them as `/config.js` does in the browser.
 *
 * @param settings - The settings, or undefined to clear them.
 *
 * @remarks
 * For tests, which have no `/config.js`: call it in the test setup, before the app's modules read
 * their settings.
 */
export function setRuntimeSettings(
  settings: RuntimeSettingValues | undefined
): void {
  (window as WindowWithSettings)[RUNTIME_CONFIG_GLOBAL] = settings;
}

/**
 * Returns one of the deployment's settings, or undefined when it isn't set.
 *
 * @param name - The setting's name, such as `apiUrl`.
 * @returns The setting's value, or undefined when it's missing or empty.
 *
 * @remarks
 * Use it for a setting declared with `optional: true`; use {@link runtimeSetting} for the rest.
 */
export function optionalRuntimeSetting(name: string): string | undefined {
  const value = (window as WindowWithSettings)[RUNTIME_CONFIG_GLOBAL]?.[name];

  return typeof value === 'string' && value !== '' ? value : undefined;
}

/**
 * Returns one of the deployment's settings.
 *
 * @param name - The setting's name, such as `apiUrl`.
 * @returns The setting's value.
 * @throws {@link Error}
 * Thrown when the setting is missing or empty, naming it, rather than letting the app run
 * against a wrong or missing value.
 *
 * @remarks
 * Settings come from `/config.js`, which `index.html` loads before the app: the plugin serves it
 * in development and preview, and the image writes it from the container's environment when it
 * starts, so one build runs in any environment.
 */
export function runtimeSetting(name: string): string {
  const value = optionalRuntimeSetting(name);

  if (value === undefined) {
    throw new Error(`${name} isn't configured: /config.js must set it.`);
  }

  return value;
}
