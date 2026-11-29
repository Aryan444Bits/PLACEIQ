import { z } from 'zod';

const createReviewSchema = z.object({
  repoUrl: z.string().trim().min(1).max(500),
}).strict();

export const validateCreateProjectReview = (input) => createReviewSchema.safeParse(input);
