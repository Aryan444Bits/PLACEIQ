import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const branches = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'];

const salaryRangeSchema = z.object({
  min: z.number().min(0).optional(),
  max: z.number().min(0).optional(),
  currency: z.string().trim().length(3).toUpperCase().default('INR'),
}).strict().nullable().optional();

const eligibilityFieldsSchema = z.object({
  minCgpa: z.number().min(0).max(10),
  allowedBranches: z.array(z.enum(branches)).max(branches.length),
  allowedBatches: z.array(z.number().int().min(2000).max(2100)).max(30),
  maxActiveBacklogs: z.number().int().min(0).max(20),
}).strict();

const eligibilitySchema = z.object({
  minCgpa: z.number().min(0).max(10).default(0),
  allowedBranches: z.array(z.enum(branches)).max(branches.length).default(branches),
  allowedBatches: z.array(z.number().int().min(2000).max(2100)).max(30).default([]),
  maxActiveBacklogs: z.number().int().min(0).max(20).default(0),
}).strict().default({
  minCgpa: 0,
  allowedBranches: branches,
  allowedBatches: [],
  maxActiveBacklogs: 0,
});

const checkSalaryRange = (job, context) => {
  const salary = job.salaryRange;
  if (salary?.min !== undefined && salary.max !== undefined && salary.min > salary.max) {
    context.addIssue({
      code: 'custom',
      message: 'Salary minimum cannot exceed the maximum.',
      path: ['salaryRange', 'max'],
    });
  }
};

const jobFieldsSchema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().min(20).max(20000),
  jobType: z.enum(['full_time', 'part_time', 'internship', 'contract']),
  workplaceType: z.enum(['on_site', 'remote', 'hybrid']).default('on_site'),
  location: z.string().trim().min(2).max(150),
  salaryRange: salaryRangeSchema,
  requiredSkills: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
  optionalSkills: z.array(z.string().trim().min(1).max(80)).max(40).default([]),
  eligibilityCriteria: eligibilitySchema,
  vacancies: z.number().int().min(1).max(10000).default(1),
  deadline: z.string().datetime({ offset: true }),
  selectionProcess: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
}).strict();

const createJobSchema = jobFieldsSchema.extend({
  companyId: objectIdSchema.optional(),
  driveId: objectIdSchema.optional(),
}).superRefine((job, context) => {
  if (!job.companyId && !job.driveId) {
    context.addIssue({ code: 'custom', message: 'A company or placement drive is required.' });
  }
  checkSalaryRange(job, context);
});

const updateJobSchema = jobFieldsSchema.partial().extend({
  eligibilityCriteria: eligibilityFieldsSchema.partial().optional(),
}).superRefine((job, context) => {
  if (Object.keys(job).length === 0) {
    context.addIssue({ code: 'custom', message: 'Provide at least one job field to update.' });
  }
  checkSalaryRange(job, context);
});

const searchJobsSchema = z.object({
  search: z.string().trim().max(100).optional(),
  location: z.string().trim().max(100).optional(),
  jobType: z.enum(['full_time', 'part_time', 'internship', 'contract']).optional(),
  workplaceType: z.enum(['on_site', 'remote', 'hybrid']).optional(),
  skill: z.string().trim().max(80).optional(),
  branch: z.enum(branches).optional(),
  batch: z.coerce.number().int().min(2000).max(2100).optional(),
  minCgpa: z.coerce.number().min(0).max(10).optional(),
  companyId: objectIdSchema.optional(),
  status: z.enum(['draft', 'published', 'closed', 'archived']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
}).strict();

const applySchema = z.object({
  resumeId: objectIdSchema,
}).strict();

const applicationStatusSchema = z.object({
  status: z.enum(['under_review', 'shortlisted', 'rejected', 'selected']),
}).strict();

const listApplicationsSchema = z.object({
  status: z.enum(['applied', 'under_review', 'shortlisted', 'rejected', 'selected', 'withdrawn']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
}).strict();

export const validateCreateJob = (input) => createJobSchema.safeParse(input);
export const validateUpdateJob = (input) => updateJobSchema.safeParse(input);
export const validateSearchJobs = (input) => searchJobsSchema.safeParse(input);
export const validateApplyToJob = (input) => applySchema.safeParse(input);
export const validateApplicationStatus = (input) => applicationStatusSchema.safeParse(input);
export const validateListApplications = (input) => listApplicationsSchema.safeParse(input);
