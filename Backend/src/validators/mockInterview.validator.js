import { z } from 'zod';

const createInterviewSchema = z.object({
  targetRole: z.string().trim().min(2).max(120),
  category: z.enum(['technical', 'behavioral', 'mixed', 'project', 'hr']),
  durationMinutes: z.number().int().min(5).max(90).multipleOf(5),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  resumeId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  title: z.string().trim().min(2).max(120).optional(),
}).strict();

export const validateCreateInterview = (input) => createInterviewSchema.safeParse(input);
