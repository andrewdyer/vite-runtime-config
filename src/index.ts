/**
 * Reads a Vite app's runtime settings, set by `/config.js` before the app loads. The Vite plugin
 * that serves and generates that file is `vite-runtime-config/vite`.
 *
 * @packageDocumentation
 */

export {
  optionalRuntimeSetting,
  RUNTIME_CONFIG_GLOBAL,
  runtimeSetting,
  setRuntimeSettings,
} from './runtimeSetting';
export type { RuntimeSettingValues } from './runtimeSetting';
