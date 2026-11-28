const normalizeNewline = (value) => value.replace(/\r\n/g, '\n');

const normalizeText = (value, comparison) => {
  let normalized = normalizeNewline(value);
  if (comparison.ignoreTrailingNewline && normalized.endsWith('\n')) {
    normalized = normalized.slice(0, -1);
  }
  if (comparison.mode === 'trimmed' || comparison.normalizeWhitespace === 'trim') {
    normalized = normalized.trim();
  } else if (comparison.normalizeWhitespace === 'collapse') {
    normalized = normalized.trim().replace(/\s+/g, ' ');
  }
  return comparison.caseSensitive ? normalized : normalized.toLowerCase();
};

const parseNumberTokens = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return [];
  const tokens = trimmed.split(/\s+/);
  const numbers = tokens.map(Number);
  return numbers.every(Number.isFinite) ? numbers : null;
};

export const compareOutput = (actual, expected, comparison = {}) => {
  const options = {
    mode: comparison.mode || 'exact',
    normalizeWhitespace: comparison.normalizeWhitespace || 'preserve',
    ignoreTrailingNewline: comparison.ignoreTrailingNewline === true,
    caseSensitive: comparison.caseSensitive !== false,
    absoluteTolerance: comparison.absoluteTolerance || 0,
    relativeTolerance: comparison.relativeTolerance || 0,
  };
  if (typeof actual !== 'string' || typeof expected !== 'string') return false;

  if (options.mode === 'numeric') {
    const actualValues = parseNumberTokens(actual);
    const expectedValues = parseNumberTokens(expected);
    if (!actualValues || !expectedValues || actualValues.length !== expectedValues.length) return false;
    return actualValues.every((value, index) => {
      const expectedValue = expectedValues[index];
      const tolerance = options.absoluteTolerance
        + options.relativeTolerance * Math.max(Math.abs(value), Math.abs(expectedValue));
      return Math.abs(value - expectedValue) <= tolerance;
    });
  }

  return normalizeText(actual, options) === normalizeText(expected, options);
};

export default compareOutput;
