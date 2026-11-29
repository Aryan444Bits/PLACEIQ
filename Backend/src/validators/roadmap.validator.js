import { z } from 'zod';

const createRoadmapSchema = z.object({
  targetRole: z.string().trim().min(2).max(120).optional(),
  learningGoals: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  durationWeeks: z.number().int().min(1).max(24).optional(),
  hoursPerWeek: z.number().int().min(1).max(40).optional(),
}).strict();

const regenerateRoadmapSchema = createRoadmapSchema.extend({
  resetCompleted: z.boolean().default(false),
});

const updateTaskSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'completed']),
  notes: z.string().trim().max(1000).nullable().optional(),
}).strict();

export const validateCreateRoadmap = (input) => createRoadmapSchema.safeParse(input);
export const validateRegenerateRoadmap = (input) => regenerateRoadmapSchema.safeParse(input);
export const validateUpdateRoadmapTask = (input) => updateTaskSchema.safeParse(input);
