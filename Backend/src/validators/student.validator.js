/**
 * Validation rules for Student Profile and Verification operations.
 */

const ALLOWED_BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'OTHER'];
const ALLOWED_SKILL_CATEGORIES = ['frontend', 'backend', 'database', 'devops', 'language', 'ai_ml', 'other'];
const ALLOWED_SKILL_PROFICIENCY = ['beginner', 'intermediate', 'advanced'];
const ALLOWED_PLACEMENT_STATUS = ['unplaced', 'placed', 'opted_out'];
const ALLOWED_VERIFY_STATUS = ['verified', 'rejected'];

/**
 * Validates and sanitizes student profile update body.
 *
 * @param {Object} data - Request body
 * @returns {{ isValid: boolean, code?: string, message?: string, sanitized?: Object }}
 */
export const validateStudentProfileInput = (data = {}) => {
  const sanitized = {};

  // Branch
  if (data.branch !== undefined) {
    const branch = String(data.branch).toUpperCase().trim();
    if (!ALLOWED_BRANCHES.includes(branch)) {
      return {
        isValid: false,
        code: 'INVALID_BRANCH',
        message: `Branch must be one of: ${ALLOWED_BRANCHES.join(', ')}`,
      };
    }
    sanitized.branch = branch;
  }

  // Batch
  if (data.batch !== undefined) {
    const batch = Number(data.batch);
    if (isNaN(batch) || batch < 2000 || batch > 2100) {
      return {
        isValid: false,
        code: 'INVALID_BATCH',
        message: 'Graduation batch must be a valid year between 2000 and 2100.',
      };
    }
    sanitized.batch = batch;
  }

  // CGPA
  if (data.cgpa !== undefined) {
    const cgpa = Number(data.cgpa);
    if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      return {
        isValid: false,
        code: 'INVALID_CGPA',
        message: 'CGPA must be a number between 0.0 and 10.0.',
      };
    }
    sanitized.cgpa = Math.round(cgpa * 100) / 100;
  }

  // Enrollment Number
  if (data.enrollmentNumber !== undefined) {
    if (typeof data.enrollmentNumber !== 'string') {
      return {
        isValid: false,
        code: 'INVALID_ENROLLMENT_NUMBER',
        message: 'Enrollment number must be a string.',
      };
    }
    sanitized.enrollmentNumber = data.enrollmentNumber.trim().toUpperCase();
  }

  // Target Job Role
  if (data.targetRole !== undefined) {
    if (typeof data.targetRole !== 'string') {
      return {
        isValid: false,
        code: 'INVALID_TARGET_ROLE',
        message: 'Target role must be a string.',
      };
    }
    sanitized.targetRole = data.targetRole.trim().slice(0, 100);
  }

  // Placement Status
  if (data.placementStatus !== undefined) {
    const status = String(data.placementStatus).toLowerCase().trim();
    if (!ALLOWED_PLACEMENT_STATUS.includes(status)) {
      return {
        isValid: false,
        code: 'INVALID_PLACEMENT_STATUS',
        message: `Placement status must be one of: ${ALLOWED_PLACEMENT_STATUS.join(', ')}`,
      };
    }
    sanitized.placementStatus = status;
  }

  // Skills
  if (data.skills !== undefined) {
    if (!Array.isArray(data.skills)) {
      return {
        isValid: false,
        code: 'INVALID_SKILLS_FORMAT',
        message: 'Skills must be an array of skill objects.',
      };
    }

    const validatedSkills = [];
    for (const skill of data.skills) {
      if (!skill || typeof skill !== 'object' || !skill.name || typeof skill.name !== 'string' || !skill.name.trim()) {
        return {
          isValid: false,
          code: 'INVALID_SKILL_ITEM',
          message: 'Each skill must have a valid non-empty name.',
        };
      }

      const category = skill.category && ALLOWED_SKILL_CATEGORIES.includes(String(skill.category).toLowerCase())
        ? String(skill.category).toLowerCase()
        : 'other';

      const proficiency = skill.proficiency && ALLOWED_SKILL_PROFICIENCY.includes(String(skill.proficiency).toLowerCase())
        ? String(skill.proficiency).toLowerCase()
        : 'intermediate';

      validatedSkills.push({
        name: skill.name.trim(),
        category,
        proficiency,
        isVerified: false, // Students cannot self-verify skills
      });
    }
    sanitized.skills = validatedSkills;
  }

  // Education Details
  if (data.education !== undefined) {
    if (!Array.isArray(data.education)) {
      return {
        isValid: false,
        code: 'INVALID_EDUCATION_FORMAT',
        message: 'Education must be an array of education objects.',
      };
    }

    const validatedEducation = [];
    for (const edu of data.education) {
      if (!edu || typeof edu !== 'object' || !edu.institution || !edu.degree) {
        return {
          isValid: false,
          code: 'INVALID_EDUCATION_ITEM',
          message: 'Each education entry must include institution and degree.',
        };
      }
      validatedEducation.push({
        institution: String(edu.institution).trim(),
        degree: String(edu.degree).trim(),
        fieldOfStudy: edu.fieldOfStudy ? String(edu.fieldOfStudy).trim() : '',
        startDate: edu.startDate ? new Date(edu.startDate) : null,
        endDate: edu.endDate ? new Date(edu.endDate) : null,
        isCurrent: Boolean(edu.isCurrent),
        grade: edu.grade ? String(edu.grade).trim() : '',
        description: edu.description ? String(edu.description).trim() : '',
      });
    }
    sanitized.education = validatedEducation;
  }

  // Projects
  if (data.projects !== undefined) {
    if (!Array.isArray(data.projects)) {
      return {
        isValid: false,
        code: 'INVALID_PROJECTS_FORMAT',
        message: 'Projects must be an array of project objects.',
      };
    }

    const validatedProjects = [];
    for (const proj of data.projects) {
      if (!proj || typeof proj !== 'object' || !proj.title || !String(proj.title).trim()) {
        return {
          isValid: false,
          code: 'INVALID_PROJECT_ITEM',
          message: 'Each project entry must include a valid title.',
        };
      }
      validatedProjects.push({
        title: String(proj.title).trim(),
        description: proj.description ? String(proj.description).trim() : '',
        technologies: Array.isArray(proj.technologies) ? proj.technologies.map((t) => String(t).trim()).filter(Boolean) : [],
        link: proj.link ? String(proj.link).trim() : '',
        githubUrl: proj.githubUrl ? String(proj.githubUrl).trim() : '',
        startDate: proj.startDate ? new Date(proj.startDate) : null,
        endDate: proj.endDate ? new Date(proj.endDate) : null,
      });
    }
    sanitized.projects = validatedProjects;
  }

  // Internships
  if (data.internships !== undefined) {
    if (!Array.isArray(data.internships)) {
      return {
        isValid: false,
        code: 'INVALID_INTERNSHIPS_FORMAT',
        message: 'Internships must be an array of internship objects.',
      };
    }

    const validatedInternships = [];
    for (const intern of data.internships) {
      if (!intern || typeof intern !== 'object' || !intern.role || !intern.company) {
        return {
          isValid: false,
          code: 'INVALID_INTERNSHIP_ITEM',
          message: 'Each internship entry must include role and company.',
        };
      }
      validatedInternships.push({
        role: String(intern.role).trim(),
        company: String(intern.company).trim(),
        location: intern.location ? String(intern.location).trim() : '',
        startDate: intern.startDate ? new Date(intern.startDate) : null,
        endDate: intern.endDate ? new Date(intern.endDate) : null,
        isCurrent: Boolean(intern.isCurrent),
        description: intern.description ? String(intern.description).trim() : '',
        certificateUrl: intern.certificateUrl ? String(intern.certificateUrl).trim() : '',
      });
    }
    sanitized.internships = validatedInternships;
  }

  // Work Experience
  if (data.workExperience !== undefined) {
    if (!Array.isArray(data.workExperience)) {
      return {
        isValid: false,
        code: 'INVALID_WORK_EXPERIENCE_FORMAT',
        message: 'Work experience must be an array of objects.',
      };
    }

    const validatedWork = [];
    for (const work of data.workExperience) {
      if (!work || typeof work !== 'object' || !work.role || !work.company) {
        return {
          isValid: false,
          code: 'INVALID_WORK_EXPERIENCE_ITEM',
          message: 'Each work experience entry must include role and company.',
        };
      }
      validatedWork.push({
        role: String(work.role).trim(),
        company: String(work.company).trim(),
        location: work.location ? String(work.location).trim() : '',
        startDate: work.startDate ? new Date(work.startDate) : null,
        endDate: work.endDate ? new Date(work.endDate) : null,
        isCurrent: Boolean(work.isCurrent),
        description: work.description ? String(work.description).trim() : '',
      });
    }
    sanitized.workExperience = validatedWork;
  }

  // Certifications
  if (data.certifications !== undefined) {
    if (!Array.isArray(data.certifications)) {
      return {
        isValid: false,
        code: 'INVALID_CERTIFICATIONS_FORMAT',
        message: 'Certifications must be an array of certification objects.',
      };
    }

    const validatedCerts = [];
    for (const cert of data.certifications) {
      if (!cert || typeof cert !== 'object' || !cert.name || !cert.issuingOrganization) {
        return {
          isValid: false,
          code: 'INVALID_CERTIFICATION_ITEM',
          message: 'Each certification entry must include name and issuingOrganization.',
        };
      }
      validatedCerts.push({
        name: String(cert.name).trim(),
        issuingOrganization: String(cert.issuingOrganization).trim(),
        issueDate: cert.issueDate ? new Date(cert.issueDate) : null,
        expirationDate: cert.expirationDate ? new Date(cert.expirationDate) : null,
        credentialId: cert.credentialId ? String(cert.credentialId).trim() : '',
        credentialUrl: cert.credentialUrl ? String(cert.credentialUrl).trim() : '',
      });
    }
    sanitized.certifications = validatedCerts;
  }

  // Achievements
  if (data.achievements !== undefined) {
    if (!Array.isArray(data.achievements)) {
      return {
        isValid: false,
        code: 'INVALID_ACHIEVEMENTS_FORMAT',
        message: 'Achievements must be an array of achievement objects.',
      };
    }

    const validatedAchievements = [];
    for (const ach of data.achievements) {
      if (!ach || typeof ach !== 'object' || !ach.title || !String(ach.title).trim()) {
        return {
          isValid: false,
          code: 'INVALID_ACHIEVEMENT_ITEM',
          message: 'Each achievement entry must include a title.',
        };
      }
      validatedAchievements.push({
        title: String(ach.title).trim(),
        description: ach.description ? String(ach.description).trim() : '',
        date: ach.date ? new Date(ach.date) : null,
        awarder: ach.awarder ? String(ach.awarder).trim() : '',
      });
    }
    sanitized.achievements = validatedAchievements;
  }

  // Social Profiles
  if (data.socialProfiles !== undefined && typeof data.socialProfiles === 'object' && data.socialProfiles !== null) {
    sanitized.socialProfiles = {
      github: data.socialProfiles.github ? String(data.socialProfiles.github).trim() : null,
      linkedin: data.socialProfiles.linkedin ? String(data.socialProfiles.linkedin).trim() : null,
      leetcode: data.socialProfiles.leetcode ? String(data.socialProfiles.leetcode).trim() : null,
      portfolio: data.socialProfiles.portfolio ? String(data.socialProfiles.portfolio).trim() : null,
    };
  }

  // Academic History
  if (data.academicHistory !== undefined && typeof data.academicHistory === 'object' && data.academicHistory !== null) {
    sanitized.academicHistory = {
      tenthPercentage: data.academicHistory.tenthPercentage !== undefined ? Number(data.academicHistory.tenthPercentage) : null,
      twelfthPercentage: data.academicHistory.twelfthPercentage !== undefined ? Number(data.academicHistory.twelfthPercentage) : null,
      diplomaPercentage: data.academicHistory.diplomaPercentage !== undefined ? Number(data.academicHistory.diplomaPercentage) : null,
      activeBacklogs: data.academicHistory.activeBacklogs !== undefined ? Number(data.academicHistory.activeBacklogs) : 0,
    };
  }

  // Strip forbidden fields from being updated directly by students
  // Note: userId, _id, verified, verifiedBy, verifiedAt, currentResumeId are intentionally omitted from sanitized
  return {
    isValid: true,
    sanitized,
  };
};

/**
 * Validates coordinator profile verification status update.
 *
 * @param {Object} data - Request body
 * @returns {{ isValid: boolean, code?: string, message?: string }}
 */
export const validateVerifyStudentInput = (data = {}) => {
  if (!data || !data.status) {
    return {
      isValid: false,
      code: 'STATUS_REQUIRED',
      message: "Verification status is required ('verified' or 'rejected').",
    };
  }

  const normalizedStatus = String(data.status).toLowerCase().trim();
  if (!ALLOWED_VERIFY_STATUS.includes(normalizedStatus)) {
    return {
      isValid: false,
      code: 'INVALID_VERIFICATION_STATUS',
      message: `Status must be either 'verified' or 'rejected'. Received: '${data.status}'`,
    };
  }

  return {
    isValid: true,
    status: normalizedStatus,
  };
};

export default {
  validateStudentProfileInput,
  validateVerifyStudentInput,
};
