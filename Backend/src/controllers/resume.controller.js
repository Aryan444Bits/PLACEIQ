import Resume from '../models/resume.model.js';
import StudentProfile from '../models/studentProfile.model.js';
import {
    downloadAndExtractResume,
    extractRegexFacts,
    extractResumeWithAi,
    relevantResumeText,
} from '../services/resumeParser.service.js';
import { normalizeAndValidateExtraction } from '../validators/resumeExtraction.validator.js';
import candidateMatchingService from '../services/candidateMatching.service.js';

const invalidateCandidateRecommendations = () => candidateMatchingService.invalidateAllPublishedJobs()
    .catch((error) => console.error('Candidate recommendation invalidation failed:', error.code || error.message));

const emptyExtraction = {
    personal: { fullName: null, email: null, phone: null },
    education: [],
    skills: { technicalSkills: [], programmingLanguages: [], frameworks: [], databases: [], tools: [] },
    projects: [],
    internships: [],
    workExperience: [],
    certifications: [],
};

export const parseResume = async (req, res, next) => {
    try {
        const resume = await Resume.findOne({ studentId: req.user._id, isActive: true });
        if (!resume) {
            return res.status(404).json({
                success: false,
                error: { code: 'RESUME_NOT_FOUND', message: 'No active resume found for this account.' },
            });
        }
        if (resume.parsingStatus === 'processing') {
            return res.status(409).json({
                success: false,
                error: { code: 'RESUME_PARSING_IN_PROGRESS', message: 'Resume parsing is already in progress.' },
            });
        }
        if (resume.parsingStatus === 'completed' && resume.parsedData) {
            return res.status(200).json({
                success: true,
                message: 'Resume parsing completed.',
                data: { resumeId: resume._id, parsingStatus: resume.parsingStatus, extracted: resume.parsedData },
            });
        }

        const claimed = await Resume.findOneAndUpdate(
            { _id: resume._id, parsingStatus: { $ne: 'processing' } },
            { $set: { parsingStatus: 'processing', parsingError: null } },
            { new: true }
        );
        if (!claimed) {
            return res.status(409).json({
                success: false,
                error: { code: 'RESUME_PARSING_IN_PROGRESS', message: 'Resume parsing is already in progress.' },
            });
        }

        try {
            const text = await downloadAndExtractResume(claimed);
            const regexFacts = extractRegexFacts(text);
            const extraction = await extractResumeWithAi(
                relevantResumeText(text),
                regexFacts
            );

            if (extraction.personal.email === null && regexFacts.emails[0]) {
                extraction.personal.email = regexFacts.emails[0];
            }
            if (extraction.personal.phone === null && regexFacts.phones[0]) {
                extraction.personal.phone = regexFacts.phones[0];
            }
            for (const skill of regexFacts.skills) {
                if (!extraction.skills.technicalSkills.some((item) => item.toLowerCase() === skill.toLowerCase())) {
                    extraction.skills.technicalSkills.push(skill);
                }
            }
            const validation = normalizeAndValidateExtraction(extraction);
            if (!validation.isValid) {
                throw Object.assign(new Error('Parsed resume data failed validation.'), {
                    code: 'INVALID_AI_SCHEMA',
                    statusCode: 502,
                });
            }

            const parsedSkills = [
                ...validation.data.skills.technicalSkills,
                ...validation.data.skills.programmingLanguages,
                ...validation.data.skills.frameworks,
                ...validation.data.skills.databases,
                ...validation.data.skills.tools,
            ].filter((value, index, all) => all.findIndex((item) => item.toLowerCase() === value.toLowerCase()) === index);

            claimed.parsedData = validation.data;
            claimed.parsedSkills = parsedSkills;
            claimed.parsedEducation = validation.data.education.map((item) => ({
                institution: item.college || '',
                degree: item.degree || '',
                year: item.graduationYear ? String(item.graduationYear) : '',
                grade: item.cgpaOrPercentage === null ? '' : String(item.cgpaOrPercentage),
            }));
            claimed.parsedProjects = validation.data.projects.map((item) => ({
                title: item.name || '',
                description: item.description || '',
                technologies: item.technologies,
                link: item.liveUrl || item.githubUrl || '',
            }));
            claimed.parsedExperience = [
                ...validation.data.workExperience.map((item) => ({
                    title: item.jobTitle || '',
                    company: item.company || '',
                    duration: item.duration || '',
                    description: item.responsibilities.join('; '),
                })),
                ...validation.data.internships.map((item) => ({
                    title: item.role || '',
                    company: item.organization || '',
                    duration: item.duration || '',
                    description: item.description || '',
                })),
            ];
            claimed.parsingStatus = 'completed';
            claimed.parsingError = null;
            claimed.parsedAt = new Date();
            claimed.rawText = undefined;
            await claimed.save();
            await invalidateCandidateRecommendations();

            return res.status(200).json({
                success: true,
                message: 'Resume parsed successfully.',
                data: { resumeId: claimed._id, parsingStatus: claimed.parsingStatus, extracted: validation.data },
            });
        } catch (err) {
            claimed.parsingStatus = 'failed';
            claimed.parsingError = err.message || 'Resume parsing failed.';
            claimed.parsedAt = null;
            await claimed.save();
            await invalidateCandidateRecommendations();
            throw err;
        }
    } catch (err) {
        next(err);
    }
};

export const getParsedResume = async (req, res, next) => {
    try {
        const resume = await Resume.findOne({ studentId: req.user._id, isActive: true });
        if (!resume) {
            return res.status(404).json({
                success: false,
                error: { code: 'RESUME_NOT_FOUND', message: 'No active resume found for this account.' },
            });
        }
        return res.status(200).json({
            success: true,
            data: {
                resumeId: resume._id,
                parsingStatus: resume.parsingStatus,
                parsingError: resume.parsingError,
                parsedAt: resume.parsedAt,
                confirmedAt: resume.confirmedAt,
                extracted: resume.parsedData || emptyExtraction,
            },
        });
    } catch (err) {
        next(err);
    }
};

export const confirmParsedResume = async (req, res, next) => {
    try {
        const resume = await Resume.findOne({ studentId: req.user._id, isActive: true });
        if (!resume || !resume.parsedData) {
            return res.status(404).json({
                success: false,
                error: { code: 'PARSED_RESUME_NOT_FOUND', message: 'No completed resume extraction found.' },
            });
        }
        const validation = normalizeAndValidateExtraction(req.body?.extracted || resume.parsedData);
        if (!validation.isValid) {
            return res.status(400).json({
                success: false,
                error: { code: 'INVALID_CONFIRMED_DATA', message: 'Confirmed resume data is invalid.', details: validation.errors },
            });
        }

        const confirmed = validation.data;
        let profile = await StudentProfile.findOne({ userId: req.user._id });
        if (!profile) {
            profile = await StudentProfile.create({
                userId: req.user._id,
                branch: 'CSE',
                batch: new Date().getFullYear() + 1,
            });
        }

        const $set = {};
        if (Array.isArray(req.body?.skills)) {
            $set.skills = req.body.skills
                .filter((skill, index, all) => all.findIndex((item) =>
                    String(item.name || item).toLowerCase() === String(skill.name || skill).toLowerCase()
                ) === index)
                .map((skill) => ({
                    name: String(skill.name || skill).trim(),
                    category: skill.category || 'other',
                    proficiency: skill.proficiency || 'intermediate',
                    isVerified: false,
                }));
        } else if (!profile.skills?.length) {
            $set.skills = [
                ...confirmed.skills.technicalSkills,
                ...confirmed.skills.programmingLanguages,
                ...confirmed.skills.frameworks,
                ...confirmed.skills.databases,
                ...confirmed.skills.tools,
            ].filter((name, index, all) => all.findIndex((item) => item.toLowerCase() === name.toLowerCase()) === index)
                .map((name) => ({ name, category: 'other', proficiency: 'intermediate', isVerified: false }));
        }
        if (Array.isArray(req.body?.education)) $set.education = req.body.education;
        else if (!profile.education?.length) {
            $set.education = confirmed.education.map((item) => ({
                institution: item.college || '',
                degree: item.degree || '',
                fieldOfStudy: '',
                startDate: item.startYear ? new Date(`${item.startYear}-01-01`) : null,
                endDate: item.graduationYear ? new Date(`${item.graduationYear}-01-01`) : null,
                isCurrent: false,
                grade: item.cgpaOrPercentage === null ? '' : String(item.cgpaOrPercentage),
                description: '',
            }));
        }
        if (Array.isArray(req.body?.projects)) $set.projects = req.body.projects;
        else if (!profile.projects?.length) {
            $set.projects = confirmed.projects.map((item) => ({
                title: item.name || '',
                description: item.description || '',
                technologies: item.technologies,
                link: item.liveUrl || item.githubUrl || '',
                githubUrl: item.githubUrl || '',
                startDate: null,
                endDate: null,
            }));
        }
        if (Array.isArray(req.body?.internships)) $set.internships = req.body.internships;
        else if (!profile.internships?.length) {
            $set.internships = confirmed.internships.map((item) => ({
                role: item.role || '',
                company: item.organization || '',
                location: '',
                startDate: null,
                endDate: null,
                isCurrent: false,
                description: item.description || '',
                certificateUrl: '',
            }));
        }
        if (Array.isArray(req.body?.workExperience)) $set.workExperience = req.body.workExperience;
        else if (!profile.workExperience?.length) {
            $set.workExperience = confirmed.workExperience.map((item) => ({
                role: item.jobTitle || '',
                company: item.company || '',
                location: '',
                startDate: null,
                endDate: null,
                isCurrent: false,
                description: item.responsibilities.join('; '),
            }));
        }
        if (Array.isArray(req.body?.certifications)) $set.certifications = req.body.certifications;
        else if (!profile.certifications?.length) {
            $set.certifications = confirmed.certifications.map((item) => ({
                name: item.name || '',
                issuingOrganization: item.issuingOrganization || '',
                issueDate: null,
                expirationDate: null,
                credentialId: '',
                credentialUrl: item.credentialUrl || '',
            }));
        }

        if (Object.keys($set).length > 0) {
            await StudentProfile.updateOne({ _id: profile._id }, { $set: $set });
            profile = await StudentProfile.findById(profile._id);
        }

        resume.parsedData = confirmed;
        resume.confirmedAt = new Date();
        await resume.save();
        await invalidateCandidateRecommendations();

        return res.status(200).json({
            success: true,
            message: 'Confirmed resume data has been saved.',
            data: { resumeId: resume._id, confirmedAt: resume.confirmedAt, profile },
        });
    } catch (err) {
        next(err);
    }
};