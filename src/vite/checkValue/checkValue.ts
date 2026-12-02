import { ORIGIN_PATTERN, URL_PATTERN } from '@/vite/patterns';
import type { RuntimeSettingType } from '@/vite/types';

/**
 * Validates a value against its setting's type, as the generated script does.
 *
 * @param env - The environment variable it came from, named in the error message.
 * @param value - The value from the environment or the setting's development value.
 * @param type - The setting's type, which decides the rules the value must meet.
 * @returns The value, with an origin's trailing slash dropped.
 * @throws {@link Error}
 * Thrown, naming the variable, when the value isn't valid.
 */
const checkValue = (
  env: string,
  value: string,
  type: RuntimeSettingType
): string => {
  switch (type) {
    case 'origin': {
      const origin = value.replace(/\/$/, '');

      if (!new RegExp(ORIGIN_PATTERN).test(origin)) {
        throw new Error(
          `vite-runtime-config: ${env} must be a plain http(s) origin with no path, such as https://api.example.com, not: ${value}`
        );
      }

      return origin;
    }
    case 'url':
      // eslint-disable-next-line no-control-regex
      if (!/^https?:\/\/[^\s"\\<>\x00-\x1f\x7f]+$/.test(value)) {
        throw new Error(
          `vite-runtime-config: ${env} must be an http(s) URL without spaces, quotes, backslashes or angle brackets, not: ${value}`
        );
      }

      if (!new RegExp(URL_PATTERN).test(value)) {
        throw new Error(
          `vite-runtime-config: ${env} must be an http(s) URL with a valid host and port, not: ${value}`
        );
      }

      return value;
    case 'string':
      // eslint-disable-next-line no-control-regex
      if (/["\\\x00-\x1f\x7f]/.test(value)) {
        throw new Error(
          `vite-runtime-config: ${env} must not contain quotes, backslashes or control characters.`
        );
      }

      return value;
  }
};

export default checkValue;
