import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const branches = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'];

export const recruiterProfileSchema = z.object({
  jobTitle: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  linkedinUrl: z.string().trim().max(300).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one profile field.');

const eligibilitySchema = z.object({
  minCgpa: z.number().min(0).max(10).default(0),
  allowedBranches: z.array(z.enum(branches)).max(branches.length).default([]),
  allowedBatches: z.array(z.number().int().min(2000).max(2100)).max(30).default([]),
  maxActiveBacklogs: z.number().int().min(0).max(20).default(0),
}).strict();

const eligibilityUpdateSchema = z.object({
  minCgpa: z.number().min(0).max(10).optional(),
  allowedBranches: z.array(z.enum(branches)).max(branches.length).optional(),
  allowedBatches: z.array(z.number().int().min(2000).max(2100)).max(30).optional(),
  maxActiveBacklogs: z.number().int().min(0).max(20).optional(),
}).strict();

const placementDriveFields = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(20000).default(''),
  institution: z.string().trim().min(2).max(200),
  companyId: objectId,
  branches: z.array(z.enum(branches)).max(branches.length).default([]),
  batches: z.array(z.number().int().min(2000).max(2100)).max(30).default([]),
  eligibilityCriteria: eligibilitySchema.default({
    minCgpa: 0,
    allowedBranches: [],
    allowedBatches: [],
    maxActiveBacklogs: 0,
  }),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  status: z.enum(['planned', 'active', 'completed', 'cancelled']).default('planned'),
}).strict();

const placementDriveUpdateFields = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(20000).optional(),
  institution: z.string().trim().min(2).max(200).optional(),
  branches: z.array(z.enum(branches)).max(branches.length).optional(),
  batches: z.array(z.number().int().min(2000).max(2100)).max(30).optional(),
  eligibilityCriteria: eligibilityUpdateSchema.optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  status: z.enum(['planned', 'active', 'completed', 'cancelled']).optional(),
}).strict();

export const placementDriveSchema = placementDriveFields.refine((drive) => new Date(drive.startsAt) < new Date(drive.endsAt), {
  message: 'Placement drive end must be after its start.',
  path: ['endsAt'],
});

export const placementDriveUpdateSchema = placementDriveUpdateFields
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one placement drive field.');

export const coordinatorScopesSchema = z.array(z.object({
  institution: z.string().trim().min(2).max(200),
  branches: z.array(z.enum(branches)).max(branches.length).default([]),
  batches: z.array(z.number().int().min(2000).max(2100)).max(30).default([]),
}).strict()).max(50);

export const studentPlacementStatusSchema = z.object({
  placementStatus: z.enum(['unplaced', 'placed', 'opted_out']),
  driveId: objectId.optional(),
  jobId: objectId.optional(),
}).strict().superRefine((value, context) => {
  if (value.placementStatus === 'placed' && (!value.driveId || !value.jobId)) {
    context.addIssue({
      code: 'custom',
      message: 'A placement drive and selected job are required for a placed outcome.',
      path: ['driveId'],
    });
  }
  if (value.placementStatus !== 'placed' && (value.driveId || value.jobId)) {
    context.addIssue({
      code: 'custom',
      message: 'A drive and job can only be recorded for a placed outcome.',
      path: ['driveId'],
    });
  }
  if (Boolean(value.driveId) !== Boolean(value.jobId)) {
    context.addIssue({
      code: 'custom',
      message: 'Drive and job IDs must be provided together.',
      path: ['jobId'],
    });
  }
});

export const studentInstitutionSchema = z.object({
  institution: z.string().trim().min(2).max(200),
}).strict();

const companyFields = {
  website: z.string().trim().url().nullable().optional(),
  logoUrl: z.string().trim().url().nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  industry: z.string().trim().min(2).max(100).optional(),
  headquarters: z.string().trim().max(200).nullable().optional(),
};

export const companyCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  ...companyFields,
}).strict();

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  ...companyFields,
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide at least one company field.');
