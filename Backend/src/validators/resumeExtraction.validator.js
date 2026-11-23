import { z } from 'zod';

const nullableString = z.string().trim().max(2000).nullable();
const nullableUrl = z.string().trim().url().nullable();
const stringArray = z.array(z.string().trim().min(1).max(500)).max(100).default([]);

export const resumeExtractionSchema = z.object({
    personal: z.object({
        fullName: nullableString,
        email: z.string().trim().email().nullable(),
        phone: z.string().trim().regex(/^[+\d][\d\s().-]{6,24}$/).nullable(),
    }).strict(),
    education: z.array(z.object({
        degree: nullableString,
        college: nullableString,
        graduationYear: z.number().int().min(1900).max(2100).nullable(),
        cgpaOrPercentage: z.number().min(0).max(100).nullable(),
        startYear: z.number().int().min(1900).max(2100).nullable(),
    }).strict()).max(20).default([]),
    skills: z.object({
        technicalSkills: stringArray,
        programmingLanguages: stringArray,
        frameworks: stringArray,
        databases: stringArray,
        tools: stringArray,
    }).strict(),
    projects: z.array(z.object({
        name: nullableString,
        description: nullableString,
        technologies: stringArray,
        duration: nullableString,
        githubUrl: nullableUrl,
        liveUrl: nullableUrl,
    }).strict()).max(50).default([]),
    internships: z.array(z.object({
        organization: nullableString,
        role: nullableString,
        duration: nullableString,
        description: nullableString,
        technologies: stringArray,
    }).strict()).max(50).default([]),
    workExperience: z.array(z.object({
        company: nullableString,
        jobTitle: nullableString,
        duration: nullableString,
        responsibilities: stringArray,
    }).strict()).max(50).default([]),
    certifications: z.array(z.object({
        name: nullableString,
        issuingOrganization: nullableString,
        issueDate: nullableString,
        credentialUrl: nullableUrl,
    }).strict()).max(50).default([]),
}).strict();

export const normalizeAndValidateExtraction = (value) => {
    const result = resumeExtractionSchema.safeParse(value);
    return result.success
        ? { isValid: true, data: result.data }
        : { isValid: false, errors: result.error.issues };
};