import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '../services/codeExecution/language.service.js';

const executionSchema = z.object({
  language: z.enum(Object.keys(SUPPORTED_LANGUAGES)),
  sourceCode: z.string().min(1),
  stdin: z.string().max(10000).optional(),
}).strict();

export const validateExecutionInput = (input, maxSourceCodeBytes) => {
  const parsed = executionSchema.safeParse(input);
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

export default validateExecutionInput;
