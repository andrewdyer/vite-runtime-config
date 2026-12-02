/**
 * The pattern for a URL's host: a name made of dot-separated labels, such as `api.example.com` or
 * `api_server`, or an IPv6 address in brackets, such as `[::1]`.
 *
 * @remarks
 * Written as a POSIX extended regular expression that JavaScript reads the same way, so the dev
 * server and the generated script accept the same values.
 */
const HOST = String.raw`([A-Za-z0-9_]([A-Za-z0-9_-]*[A-Za-z0-9_])?(\.[A-Za-z0-9_]([A-Za-z0-9_-]*[A-Za-z0-9_])?)*|\[[0-9A-Fa-f:.]+\])`;

/**
 * The pattern for a URL's optional port: a colon followed by one to five digits.
 */
const PORT = String.raw`(:[0-9]{1,5})?`;

/**
 * The pattern an `origin` setting must match, after its trailing slash is dropped: a scheme, a
 * host and an optional port, with no user, path, query or fragment.
 *
 * @remarks
 * Used by `checkValue` in JavaScript and by `grep -E` in the generated script, so it contains no
 * single quote.
 */
export const ORIGIN_PATTERN = `^https?://${HOST}${PORT}$`;

/**
 * The pattern a `url` setting must match: a scheme, optional user information, a host, an
 * optional port, then optionally a path, query or fragment.
 *
 * @remarks
 * Checks the URL's shape only. The characters a value may contain are checked separately, before
 * this, so that `grep`, which matches line by line, never sees a newline.
 */
export const URL_PATTERN = `^https?://([^@/?#]+@)?${HOST}${PORT}([/?#].*)?$`;
