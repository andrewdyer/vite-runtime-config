/**
 * The Vite plugin that serves a Vite app's runtime settings as `/config.js`, and generates the
 * container start-up script that writes it in production.
 *
 * @packageDocumentation
 */

export {
  runtimeConfig,
  type RuntimeConfigEntrypointOptions,
  type RuntimeConfigOptions,
} from './runtimeConfig';
export type {
  RuntimeSettingDefinition,
  RuntimeSettings,
  RuntimeSettingType,
} from './types';
