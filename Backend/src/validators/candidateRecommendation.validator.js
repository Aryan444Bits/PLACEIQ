import { z } from 'zod';

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  eligibilityStatus: z.enum(['eligible', 'ineligible', 'incomplete']).optional(),
  shortlistStatus: z.enum(['pending', 'shortlisted', 'rejected']).optional(),
  search: z.string().trim().min(1).max(100).optional(),
}).strict();

const shortlistSchema = z.object({
  status: z.enum(['pending', 'shortlisted', 'rejected']),
}).strict();

export const validateRecommendationQuery = (query) => querySchema.safeParse(query);
export const validateRecommendationStatus = (body) => shortlistSchema.safeParse(body);
