import type { RuntimeSettings, RuntimeSettingType } from '@/vite/types';

/**
 * The pattern a setting's name must match: letters, digits and underscores, not starting with a
 * digit, so it's safe as a key in JavaScript and inside the generated script's double quotes.
 *
 * @remarks
 * `$` is left out, although JavaScript allows it, because the shell would expand it.
 */
const SETTING_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * The setting names that match {@link SETTING_NAME} but can't be keys of a plain object.
 *
 * @remarks
 * Assigning a string to `__proto__` is ignored, so the setting would silently never arrive.
 */
const RESERVED_SETTING_NAMES: readonly string[] = ['__proto__'];

/**
 * The pattern an environment variable's name must match: a shell variable name, so it's safe to
 * expand in the generated script.
 */
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * The shell variables the generated script works in, which a setting's environment variable can't
 * share a name with.
 *
 * @remarks
 * The script assigns these as it runs, so it would overwrite a value supplied under either name.
 */
const SCRIPT_VARIABLES: readonly string[] = ['json', 'value'];

/**
 * The setting types the generated script knows how to check, listed in error messages.
 */
const TYPES: readonly RuntimeSettingType[] = ['origin', 'url', 'string'];

/**
 * Validates the settings' declarations, so that nothing in them can break the generated script.
 *
 * @param settings - The declarations to check, keyed by the name the app reads each one by.
 * @throws {@link Error}
 * Thrown for a name that isn't letters, digits and underscores or is reserved, an environment
 * variable name that isn't a shell one or that the script uses itself, or an unknown type.
 */
const assertSettings = (settings: RuntimeSettings): void => {
  for (const [name, definition] of Object.entries(settings)) {
    if (!SETTING_NAME.test(name) || RESERVED_SETTING_NAMES.includes(name)) {
      throw new Error(
        `vite-runtime-config: "${name}" isn't a valid setting name; use letters, digits and underscores, such as apiUrl.`
      );
    }

    if (!ENV_NAME.test(definition.env)) {
      throw new Error(
        `vite-runtime-config: ${name}'s env, "${definition.env}", isn't a valid environment variable name.`
      );
    }

    if (SCRIPT_VARIABLES.includes(definition.env)) {
      throw new Error(
        `vite-runtime-config: ${name}'s env, "${definition.env}", is used by the start-up script; choose another name.`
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
