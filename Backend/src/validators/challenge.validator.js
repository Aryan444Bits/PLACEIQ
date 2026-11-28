import { z } from 'zod';

const languages = ['javascript', 'python', 'java', 'cpp'];
const visibilityTypes = ['sample', 'public', 'hidden'];

const boundedString = (max) => z.string().max(max);

const testCaseSchema = z.object({
  input: boundedString(10000),
  expectedOutput: boundedString(10000),
  visibility: z.enum(visibilityTypes).default('hidden'),
  points: z.number().min(0).max(100000).default(1),
  comparison: z.object({
    mode: z.enum(['exact', 'trimmed', 'numeric']).default('exact'),
    normalizeWhitespace: z.enum(['preserve', 'trim', 'collapse']).default('preserve'),
    ignoreTrailingNewline: z.boolean().default(false),
    caseSensitive: z.boolean().default(true),
    absoluteTolerance: z.number().min(0).max(1000000).default(0),
    relativeTolerance: z.number().min(0).max(1).default(0),
  }).default({}),
}).strict();

const dateSchema = z.union([
  z.string().datetime({ offset: true }),
  z.null(),
]).optional();

const challengeSchema = z.object({
  title: boundedString(200).trim().min(1).optional(),
  slug: boundedString(220).trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: boundedString(10000).optional(),
  problemStatement: boundedString(30000).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  topic: boundedString(100).trim().min(1).optional(),
  tags: z.array(boundedString(50).trim().min(1)).max(30).optional(),
  constraints: boundedString(10000).optional(),
  inputFormat: boundedString(10000).optional(),
  outputFormat: boundedString(10000).optional(),
  supportedLanguages: z.array(z.enum(languages)).min(1).max(languages.length).optional(),
  starterCode: z.array(z.object({
    language: z.enum(languages),
    template: boundedString(50000),
  }).strict()).max(languages.length).optional(),
  testCases: z.array(testCaseSchema).max(200).optional(),
  timeLimitMs: z.number().int().min(100).max(10000).optional(),
  memoryLimitMb: z.number().int().min(32).max(512).optional(),
  maxSourceCodeSizeBytes: z.number().int().min(1).max(1000000).optional(),
  points: z.number().min(1).max(100000).optional(),
  maxSubmissions: z.number().int().min(1).max(10000).nullable().optional(),
  weekNumber: z.number().int().min(1).max(1000).nullable().optional(),
  status: z.enum(['draft', 'scheduled', 'published']).optional(),
  startDate: dateSchema,
  endDate: dateSchema,
}).strict().superRefine((data, ctx) => {
  const cases = data.testCases || [];
  const samples = cases.filter((testCase) => testCase.visibility === 'sample').length;

  if (samples > 20) {
    ctx.addIssue({ code: 'custom', path: ['testCases'], message: 'A challenge cannot have more than 20 sample test cases.' });
  }
  if (cases.length > 200) {
    ctx.addIssue({ code: 'custom', path: ['testCases'], message: 'A challenge cannot have more than 200 test cases.' });
  }
  if (cases.reduce((sum, item) => sum + item.input.length + item.expectedOutput.length, 0) > 250000) {
    ctx.addIssue({ code: 'custom', path: ['testCases'], message: 'Combined test-case data cannot exceed 250000 characters.' });
  }
  for (const [index, item] of cases.entries()) {
    if (item.comparison.mode !== 'numeric'
        && (item.comparison.absoluteTolerance > 0 || item.comparison.relativeTolerance > 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['testCases', index, 'comparison'],
        message: 'Comparison tolerance is only supported for numeric comparison.',
      });
    }
  }
  const languagesSeen = new Set();
  for (const [index, item] of (data.starterCode || []).entries()) {
    if (languagesSeen.has(item.language)) {
      ctx.addIssue({ code: 'custom', path: ['starterCode', index, 'language'], message: 'Only one starter template is allowed per language.' });
    }
    languagesSeen.add(item.language);
    if (data.supportedLanguages && !data.supportedLanguages.includes(item.language)) {
      ctx.addIssue({ code: 'custom', path: ['starterCode', index, 'language'], message: 'Starter-code languages must be supported.' });
    }
  }
  if (data.startDate && data.endDate && new Date(data.endDate) <= new Date(data.startDate)) {
    ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'End date must be later than start date.' });
  }
});

export const validateChallengeInput = (input, { partial = false } = {}) => {
  const result = challengeSchema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      isValid: false,
      code: 'INVALID_CHALLENGE',
      message: firstIssue.message,
      details: result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
    };
  }

  if (!partial) {
    const requiredFields = ['title', 'description', 'problemStatement', 'difficulty', 'topic'];
    const missing = requiredFields.find((field) => !result.data[field]);
    if (missing) {
      return {
        isValid: false,
        code: 'INVALID_CHALLENGE',
        message: `${missing} is required.`,
        details: [{ path: missing, message: `${missing} is required.` }],
      };
    }
  }

  return { isValid: true, sanitized: result.data };
};

export const validateTestCaseInput = (input) => {
  const result = testCaseSchema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      isValid: false,
      code: 'INVALID_TEST_CASE',
      message: firstIssue.message,
    };
  }
  if (result.data.comparison.mode !== 'numeric'
      && (result.data.comparison.absoluteTolerance > 0 || result.data.comparison.relativeTolerance > 0)) {
    return {
      isValid: false,
      code: 'INVALID_TEST_CASE',
      message: 'Comparison tolerance is only supported for numeric comparison.',
    };
  }
  return { isValid: true, sanitized: result.data };
};

export default { validateChallengeInput, validateTestCaseInput };
