import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '../services/codeExecution/language.service.js';

const executionSchema = z.object({
  language: z.enum(Object.keys(SUPPORTED_LANGUAGES)),
  sourceCode: z.string().min(1),
  stdin: z.string().max(10000).optional(),
}).strict();

const runSchema = z.object({
  language: z.enum(Object.keys(SUPPORTED_LANGUAGES)),
  sourceCode: z.string().min(1),
  inputMode: z.enum(['sample', 'custom']),
  sampleTestCaseId: z.string().optional(),
  stdin: z.string().max(10000).optional(),
}).strict().superRefine((input, ctx) => {
  if (input.inputMode === 'sample' && !input.sampleTestCaseId) {
    ctx.addIssue({
      code: 'custom',
      path: ['sampleTestCaseId'],
      message: 'A sample test-case ID is required for sample input.',
    });
  }
  if (input.inputMode === 'sample' && input.stdin !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['stdin'],
      message: 'Custom input cannot be provided when running a sample test case.',
    });
  }
  if (input.inputMode === 'custom' && input.sampleTestCaseId !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['sampleTestCaseId'],
      message: 'A sample test-case ID cannot be provided with custom input.',
    });
  }
  if (input.inputMode === 'custom' && input.stdin === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['stdin'],
      message: 'Custom input is required when inputMode is custom.',
    });
  }
});

const submissionSchema = z.object({
  language: z.enum(Object.keys(SUPPORTED_LANGUAGES)),
  sourceCode: z.string().min(1),
}).strict();

const validate = (schema, input, maxSourceCodeBytes) => {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      isValid: false,
      message: issue.message,
      details: parsed.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
    };
  }

  if (Buffer.byteLength(parsed.data.sourceCode, 'utf8') > maxSourceCodeBytes) {
    return {
      isValid: false,
      message: 'Source code exceeds the maximum allowed size.',
      details: [{ path: 'sourceCode', message: 'Source code exceeds the maximum allowed size.' }],
    };
  }

  return { isValid: true, sanitized: parsed.data };
};

export const validateExecutionInput = (input, maxSourceCodeBytes) => {
  return validate(executionSchema, input, maxSourceCodeBytes);
};

export const validateRunInput = (input, maxSourceCodeBytes) => validate(runSchema, input, maxSourceCodeBytes);
export const validateSubmissionInput = (input, maxSourceCodeBytes) => validate(submissionSchema, input, maxSourceCodeBytes);

export default {
  validateExecutionInput,
  validateRunInput,
  validateSubmissionInput,
};
