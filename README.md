# Vite Runtime Config

A runtime configuration library for Vite applications that reads settings from the server's environment when it starts, so one build runs anywhere.

## Introduction

This library keeps hostnames and other deployment settings out of the build. A Vite plugin adds a script tag for config.js to the page, serves that file from the environment or development values while developing, and on build generates a start-up script that writes it from the environment, checking every value first. The script is plain POSIX `sh`, set up by default for the official nginx image. In the browser, settings are read by name, and a missing required setting fails loudly rather than falling back silently.

## Prerequisites

- **[Vite](https://vite.dev/)**: Version 6 or 7, installed as a peer dependency.
- **[nginx](https://hub.docker.com/_/nginx)** (default): The official image, or one built on it, runs the generated start-up script from `/docker-entrypoint.d/` with no extra set-up; tested with 1.31 on Alpine and Debian. Any static server works if the script runs before it starts.

## Installation

```bash
npm install vite-runtime-config
```

```bash
yarn add vite-runtime-config
```

```bash
pnpm add vite-runtime-config
```

## Getting Started

Declare the app's settings in the Vite configuration, then copy the generated start-up script into the image. These steps use the default nginx set-up.

1. Add the plugin to `vite.config.ts`, declaring each setting with the environment variable it comes from:

   ```ts
   import { defineConfig } from 'vite';
   import { runtimeConfig } from 'vite-runtime-config/vite';

   export default defineConfig({
     plugins: [
       runtimeConfig({
         settings: {
           apiOrigin: {
             env: 'API_ORIGIN',
             type: 'origin',
             development: 'http://localhost:3000',
           },
           sentryDsn: { env: 'SENTRY_DSN', type: 'url', optional: true },
         },
       }),
     ],
   });
   ```

2. Ignore the directory the build writes the start-up script to:

   ```plaintext
   /docker-entrypoint.d
   ```

3. Copy the build and the start-up script into an nginx image:

   ```dockerfile
   FROM nginx:alpine
   COPY dist/ /usr/share/nginx/html/
   COPY docker-entrypoint.d/ /docker-entrypoint.d/
   ```

4. Run the image with the settings in its environment:

   ```bash
   docker run -p 8080:80 -e API_ORIGIN=https://api.example.com my-app
   ```

## Usage

Settings are read in the browser by the names declared in the plugin.

### Reading a required setting

`runtimeSetting` returns a setting's value, and throws an error naming the setting when it is missing.

```ts
import { runtimeSetting } from 'vite-runtime-config';

export const API_ORIGIN = runtimeSetting('apiOrigin');
```

### Reading an optional setting

`optionalRuntimeSetting` returns undefined for a setting declared with `optional: true` that is not set.

```ts
import { optionalRuntimeSetting } from 'vite-runtime-config';

const sentryDsn = optionalRuntimeSetting('sentryDsn');
if (sentryDsn) {
  initialiseErrorReporting(sentryDsn);
}
```

### Setting types

Each setting's `type` decides what the dev server and the start-up script accept. Surrounding ASCII whitespace, such as spaces, tabs and newlines, is removed from each value first, and a value of only whitespace counts as not set. A value that fails its check stops the dev server or the container, with a message naming the environment variable.

| Type               | Accepts                                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `string` (default) | Any text without quotes, backslashes or control characters                                                                                              |
| `url`              | An `http(s)` URL with a valid host and port, without spaces, quotes, backslashes or `<` and `>`                                                         |
| `origin`           | An `http(s)` origin with a valid host and port, including IPv6 such as `http://[::1]:3000`, and no path, query or fragment; a trailing slash is dropped |

Setting names use letters, digits and underscores, such as `apiUrl`. Environment variables can't be named `json` or `value`, which the start-up script uses itself.

Every value is public: `/config.js` is served to anyone who loads the page, so it must never hold secrets.

### Development values

In development and preview, each setting comes from the environment, `.env` files included, or else its `development` value. The dev server does not start without a required setting.

```bash
API_ORIGIN=https://staging-api.example.com npm run dev
```

### Settings in tests

`setRuntimeSettings` sets the values `/config.js` would, for tests that have no page to load it. Call it in the test setup, before the app's modules read their settings.

```ts
import { setRuntimeSettings } from 'vite-runtime-config';

setRuntimeSettings({ apiOrigin: 'http://localhost:3000' });
```

### The start-up script

By default, the build writes `docker-entrypoint.d/40-runtime-config.sh`, which the official nginx image's entrypoint runs before serving. Its location, file name and the directory it writes `config.js` to can be changed, or the script turned off with `entrypoint: false`.

With another server, set `htmlRoot` to the directory it serves and run the script before the server starts, stopping if the script exits with an error.

```ts
runtimeConfig({
  settings,
  entrypoint: {
    outDir: 'docker',
    fileName: '50-runtime-config.sh',
    htmlRoot: '/srv/www',
  },
});
```

## License

Licensed under the [MIT License](LICENSE).
