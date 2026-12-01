import env from '../config/env.js';

const validScores = (values) => values
  .map((score) => score === null || score === undefined || score === '' ? Number.NaN : Number(score))
  .filter((score) => Number.isFinite(score) && score >= 0 && score <= 100);

const average = (values) => values.length
  ? values.reduce((total, value) => total + value, 0) / values.length
  : null;

export const calculatePerformanceScore = ({ interviews = [], projectReviews = [], codingScores = [] }) => {
  const breakdown = {
    mockInterview: average(validScores(interviews)),
    projectReview: average(validScores(projectReviews)),
    codingChallenge: average(validScores(codingScores)),
  };
  const coverage = Object.entries(breakdown)
    .filter(([, score]) => score !== null)
    .map(([domain]) => domain);
  const performanceScore = coverage.length
    ? Math.round(coverage.reduce((total, domain) => total + breakdown[domain], 0) / coverage.length)
    : null;
  return { performanceScore, breakdown: { ...breakdown, coverage } };
};

const ratioScore = (matched, total) => total ? (matched / total) * 100 : null;

export const calculateJdMatchScore = ({ requirements, candidate, aiMatch, eligibility }) => {
  const requiredScore = ratioScore(aiMatch.matchedRequiredSkillIndexes.length, requirements.requiredSkills.length);
  const preferredScore = ratioScore(aiMatch.matchedPreferredSkillIndexes.length, requirements.preferredSkills.length);
  const projectScore = candidate.projects.length
    ? Math.min(100, (aiMatch.relevantProjectIndexes.length / Math.min(3, candidate.projects.length)) * 100)
    : 0;
  const experienceScore = candidate.experiences.length
    ? Math.min(100, (aiMatch.relevantExperienceIndexes.length / Math.min(3, candidate.experiences.length)) * 100)
    : 0;
  const qualificationRequired = Boolean(
    requirements.requiredDegree
    || requirements.mandatoryCertifications?.length
    || requirements.minimumCgpa > 0
    || requirements.minimumExperienceYears > 0
  );
  const qualificationScore = eligibility.status === 'eligible' ? 100 : 0;
  const components = [
    [requiredScore, 0.45],
    [preferredScore, 0.1],
    [projectScore, 0.2],
    [experienceScore, 0.15],
    [qualificationRequired ? qualificationScore : null, 0.1],
  ].filter(([score]) => score !== null);
  const totalWeight = components.reduce((total, [, weight]) => total + weight, 0);
  return Math.round(components.reduce((total, [score, weight]) => total + score * weight, 0) / totalWeight);
};

export const calculateFinalRecommendationScore = (jdMatchScore, performanceScore) => {
  if (!Number.isFinite(jdMatchScore) || !Number.isFinite(performanceScore)) return null;
  const totalWeight = env.CANDIDATE_JD_WEIGHT + env.CANDIDATE_PERFORMANCE_WEIGHT;
  if (totalWeight === 0) throw new Error('Candidate recommendation weights must have a positive sum.');
  const score = (
    jdMatchScore * env.CANDIDATE_JD_WEIGHT
    + performanceScore * env.CANDIDATE_PERFORMANCE_WEIGHT
  ) / totalWeight;
  return Math.round(score * 100) / 100;
};

