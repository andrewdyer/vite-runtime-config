import type { RuntimeSettings, RuntimeSettingType } from '@/vite/types';

/**
 * The pattern a setting's name must match: a JavaScript identifier, so it's safe as a key in the
 * generated script.
 */
const SETTING_NAME = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * The pattern an environment variable's name must match: a shell variable name, so it's safe to
 * pass to `printenv` in the generated script.
 */
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * The setting types the generated script knows how to check, listed in error messages.
 */
const TYPES: readonly RuntimeSettingType[] = ['origin', 'url', 'string'];

/**
 * Validates the settings' declarations, so that nothing in them can break the generated script.
 *
 * @param settings - The declarations to check, keyed by the name the app reads each one by.
 * @throws {@link Error}
 * Thrown for a name that isn't a JavaScript identifier, an environment variable name that isn't
 * a shell one, or an unknown type.
 */
const assertSettings = (settings: RuntimeSettings): void => {
  for (const [name, definition] of Object.entries(settings)) {
    if (!SETTING_NAME.test(name)) {
      throw new Error(
        `vite-runtime-config: "${name}" isn't a valid setting name; use an identifier, such as apiUrl.`
      );
    }

    if (!ENV_NAME.test(definition.env)) {
      throw new Error(
        `vite-runtime-config: ${name}'s env, "${definition.env}", isn't a valid environment variable name.`
      );
    }

    if (definition.type !== undefined && !TYPES.includes(definition.type)) {
      throw new Error(
        `vite-runtime-config: ${name}'s type, "${definition.type}", must be one of ${TYPES.join(', ')}.`
      );
    }
  }
};

export default assertSettings;
