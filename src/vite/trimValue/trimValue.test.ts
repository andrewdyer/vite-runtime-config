// @vitest-environment node
import trimValue from './trimValue';

describe('trimValue', () => {
  it('should remove the six ASCII whitespace characters from both ends', () => {
    expect(trimValue(' \t\n\v\f\rStaging EU \t\n\v\f\r')).toBe('Staging EU');
  });

  it('should keep whitespace inside the value', () => {
    expect(trimValue('  Staging   EU  ')).toBe('Staging   EU');
  });

  it('should keep a non-breaking space, which the generated script keeps too', () => {
    expect(trimValue(' Staging ')).toBe(' Staging ');
  });
});
