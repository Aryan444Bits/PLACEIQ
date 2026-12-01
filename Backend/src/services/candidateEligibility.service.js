const normalizeText = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

const branchAliases = new Map([
  ['computer science', 'CSE'],
  ['computer science and engineering', 'CSE'],
  ['information technology', 'IT'],
  ['electronics and communication', 'ECE'],
  ['electrical and electronics', 'EEE'],
  ['mechanical engineering', 'ME'],
  ['civil engineering', 'CE'],
]);

const normalizeBranch = (value) => {
  const text = normalizeText(value);
  return branchAliases.get(text) || String(value || '').trim().toUpperCase();
};

const degreeGroup = (value) => {
  const text = normalizeText(value);
  if (/\b(ph\.?d|doctorate)\b/.test(text)) return 'doctorate';
  if (/\b(master|m\.?tech|m\.?e\.|m\.?sc|mba|mca)\b/.test(text)) return 'masters';
  if (/\b(bachelor|b\.?tech|b\.?e\.|b\.?sc|bca|undergraduate)\b/.test(text)) return 'bachelors';
  if (/\b(diploma|associate)\b/.test(text)) return 'diploma';
  return null;
};

const hasRequiredDegree = (education, requiredDegree) => {
  const requiredGroup = degreeGroup(requiredDegree);
  return education.some((item) => {
    const description = normalizeText(`${item.degree || ''} ${item.fieldOfStudy || ''}`);
    const candidateGroup = degreeGroup(description);
    if (requiredGroup && candidateGroup !== requiredGroup) return false;
    const terms = normalizeText(requiredDegree)
      .split(/[^a-z0-9]+/)
      .filter((term) => term.length > 2 && !['bachelor', 'bachelors', 'master', 'masters', 'degree', 'the'].includes(term));
    return terms.every((term) => description.includes(term));
  });
};

const durationInYears = (value) => {
  const text = normalizeText(value);
  const years = text.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/);
  const months = text.match(/(\d+(?:\.\d+)?)\s*(?:months?|mos?)/);
  const yearValue = years ? Number(years[1]) : 0;
  const monthValue = months ? Number(months[1]) : 0;
  if (!years && !months) return null;
  return yearValue + monthValue / 12;
};

const experienceYears = (experiences, now = new Date()) => {
  const spans = [];
  let describedYears = 0;
  let hasEvidence = false;
  for (const experience of experiences) {
    const start = experience.startDate ? new Date(experience.startDate) : null;
    const end = experience.isCurrent ? now : (experience.endDate ? new Date(experience.endDate) : null);
    if (start && end && Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && end >= start) {
      spans.push([start.getTime(), end.getTime()]);
      hasEvidence = true;
      continue;
    }
    const duration = durationInYears(experience.duration);
    if (duration !== null) {
      describedYears += duration;
      hasEvidence = true;
    }
  }
  spans.sort(([a], [b]) => a - b);
  let milliseconds = 0;
  let current = null;
  for (const span of spans) {
    if (!current) current = span;
    else if (span[0] <= current[1]) current[1] = Math.max(current[1], span[1]);
    else {
      milliseconds += current[1] - current[0];
      current = span;
    }
  }
  if (current) milliseconds += current[1] - current[0];
  const datedYears = milliseconds / (365.25 * 24 * 60 * 60 * 1000);
  return hasEvidence ? datedYears + describedYears : null;
};

export const checkCandidateEligibility = ({ profile, resume, job, requirements, now = new Date() }) => {
  const reasons = [];
  const informationGaps = [];
  const criteria = job.eligibilityCriteria || {};
  const allowedBranches = [
    ...(criteria.allowedBranches || []),
    ...(requirements.eligibleBranches || []),
  ].map(normalizeBranch);
  const allowedBatches = [
    ...(criteria.allowedBatches || []),
    ...(requirements.eligibleGraduationYears || []),
  ].map(Number);
  const minimumCgpa = Math.max(Number(criteria.minCgpa || 0), Number(requirements.minimumCgpa || 0));
  const maxBacklogs = Number(criteria.maxActiveBacklogs ?? 0);
  const education = [
    ...(profile.education || []),
    ...(resume?.parsedEducation || []),
    ...((resume?.parsedEducation?.length ? [] : resume?.parsedData?.education) || []),
  ];
  const cgpa = Number(profile.cgpa) > 0 ? Number(profile.cgpa) : undefined;

  if (!normalizeBranch(profile.branch)) informationGaps.push('branch');
  else if (allowedBranches.length && !allowedBranches.includes(normalizeBranch(profile.branch))) {
    reasons.push('Branch is not eligible for this job.');
  }

  const hasGraduationYear = profile.batch !== null
    && profile.batch !== undefined
    && String(profile.batch).trim() !== '';
  if (!hasGraduationYear || !Number.isInteger(Number(profile.batch))) informationGaps.push('graduation year');
  else if (allowedBatches.length && !allowedBatches.includes(Number(profile.batch))) {
    reasons.push('Graduation year is not eligible for this job.');
  }

  if (minimumCgpa > 0) {
    if (cgpa === undefined) informationGaps.push('CGPA');
    else if (cgpa < minimumCgpa) reasons.push(`CGPA is below the required ${minimumCgpa}.`);
  }

  const activeBacklogs = profile.academicHistory?.activeBacklogs;
  if (activeBacklogs === null || activeBacklogs === undefined || activeBacklogs === '') {
    if (maxBacklogs >= 0) informationGaps.push('active backlog count');
  } else if (Number(activeBacklogs) > maxBacklogs) {
    reasons.push('Active backlog count exceeds the job limit.');
  }

  if (requirements.requiredDegree) {
    if (!education.some((item) => item.degree)) informationGaps.push('degree');
    else if (!hasRequiredDegree(education, requirements.requiredDegree)) {
      reasons.push(`Required degree is not met: ${requirements.requiredDegree}.`);
    }
  }

  if (requirements.mandatoryCertifications?.length) {
    const certifications = [
      ...(profile.certifications || []).map((item) => item.name),
      ...(resume?.parsedData?.certifications || []).map((item) => item.name),
    ].map(normalizeText).filter(Boolean);
    if (!certifications.length) informationGaps.push('certifications');
    else {
      const missing = requirements.mandatoryCertifications.filter((required) => {
        const normalized = normalizeText(required);
        return !certifications.some((certification) =>
          certification.includes(normalized) || normalized.includes(certification)
        );
      });
      if (missing.length) reasons.push(`Required certifications are missing: ${missing.join(', ')}.`);
    }
  }

  const experiences = [
    ...(profile.workExperience || []),
    ...(profile.internships || []),
    ...(resume?.parsedExperience || []),
    ...((resume?.parsedExperience?.length ? [] : [
      ...(resume?.parsedData?.workExperience || []),
      ...(resume?.parsedData?.internships || []),
    ]).map((item) => ({
      ...item,
      role: item.role || item.jobTitle,
      duration: item.duration,
    }))),
  ];
  const years = experienceYears(experiences, now);
  if (requirements.minimumExperienceYears > 0) {
    if (years === null) informationGaps.push('experience history');
    else if (years < requirements.minimumExperienceYears) {
      reasons.push(`Experience is below the required ${requirements.minimumExperienceYears} years.`);
    }
  }

  if (profile.verified !== 'verified') informationGaps.push('verified student profile');

  const status = reasons.length ? 'ineligible' : informationGaps.length ? 'incomplete' : 'eligible';
  return { status, reasons, informationGaps, experienceYears: years, education };
};

export const normalizeCandidateBranch = normalizeBranch;
