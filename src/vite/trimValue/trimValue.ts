/**
 * The pattern for whitespace at either end of a value: the six ASCII whitespace characters that
 * POSIX `[[:space:]]` matches in the C locale, which the generated script uses.
 *
 * @remarks
 * `String.prototype.trim` also removes non-ASCII spaces, such as U+00A0, that the script keeps, so
 * the dev server uses this pattern instead to accept and reject the same values.
 */
const SURROUNDING_WHITESPACE = /^[ \t\n\v\f\r]+|[ \t\n\v\f\r]+$/g;

/**
 * Formats a setting's value by removing surrounding whitespace, as the generated script does.
 *
 * @param value - The value from the environment or the setting's development value.
 * @returns The value without leading or trailing spaces, tabs, newlines, vertical tabs, form feeds
 * or carriage returns.
 */
const trimValue = (value: string): string =>
  value.replace(SURROUNDING_WHITESPACE, '');

export default trimValue;
