import { z } from 'zod';
import env from '../config/env.js';
import ApiError from '../utils/apiError.js';
import StudentProfile from '../models/studentProfile.model.js';
import Resume from '../models/resume.model.js';
import MockInterview from '../models/mockInterview.model.js';
import CodingSubmission from '../models/codingSubmission.model.js';
import LearningRoadmap from '../models/learningRoadmap.model.js';
import RoadmapProgress from '../models/roadmapProgress.model.js';
import { createNotification } from './notification.service.js';

const resourceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  type: z.enum(['video', 'article', 'documentation', 'practice', 'project']),
}).strict();

const taskSchema = z.object({
  day: z.number().int().min(1).max(7),
  title: z.string().trim().min(1).max(160),
  topic: z.string().trim().min(1).max(160),
  skillPriority: z.string().trim().min(1).max(120),
  practicalExercise: z.string().trim().min(1).max(1000),
  completionCriteria: z.string().trim().min(1).max(500),
  estimatedMinutes: z.number().int().min(5).max(480),
  resources: z.array(resourceSchema).max(5).default([]),
}).strict();

const weekSchema = z.object({
  week: z.number().int().min(1).max(24),
  focus: z.string().trim().min(1).max(160),
  checkpoint: z.string().trim().min(1).max(500),
  weeklyGoals: z.array(z.string().trim().min(1).max(240)).min(1).max(8),
  skillPriorities: z.array(z.string().trim().min(1).max(120)).min(1).max(8),
  tasks: z.array(taskSchema).min(7).max(21),
}).strict().superRefine((week, context) => {
  const taskDays = new Set(week.tasks.map(({ day }) => day));
  for (let day = 1; day <= 7; day += 1) {
    if (!taskDays.has(day)) {
      context.addIssue({
        code: 'custom',
        message: `At least one task is required for day ${day}.`,
        path: ['tasks'],
      });
    }
  }
});

const roadmapResponseSchema = z.object({
  weeks: z.array(weekSchema).min(1).max(24),
}).strict();

const text = (value, maximum = 240) => String(value || '').trim().slice(0, maximum);
const strings = (values, maximumItems = 12) => (Array.isArray(values) ? values : [])
  .map((value) => text(value, 160))
  .filter(Boolean)
  .slice(0, maximumItems);

const querySelect = (query, fields) => query?.select ? query.select(fields) : query;

export const parseRoadmapAiResponse = (content) => {
  let parsed;
  try {
    parsed = JSON.parse(String(content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch {
    throw new ApiError(502, 'Roadmap AI returned invalid JSON.', 'INVALID_ROADMAP_AI_RESPONSE');
  }
  const result = roadmapResponseSchema.safeParse(parsed);
  if (!result.success) {
    throw new ApiError(502, 'Roadmap AI returned a roadmap with an invalid structure.', 'INVALID_ROADMAP_AI_RESPONSE', result.error.issues);
  }
  return result.data;
};

const validateGeneratedRoadmap = (generated, durationWeeks, hoursPerWeek) => {
  const validation = roadmapResponseSchema.safeParse(generated);
  if (!validation.success) {
    throw new ApiError(502, 'Roadmap AI returned a roadmap with an invalid structure.', 'INVALID_ROADMAP_AI_RESPONSE', validation.error.issues);
  }
  if (validation.data.weeks.length !== durationWeeks
    || validation.data.weeks.some((week, index) => week.week !== index + 1)) {
    throw new ApiError(502, 'Roadmap AI returned a plan with the wrong number or order of weeks.', 'INVALID_ROADMAP_AI_RESPONSE');
  }
  if (validation.data.weeks.some((week) => (
    week.tasks.reduce((minutes, task) => minutes + task.estimatedMinutes, 0) > hoursPerWeek * 60
  ))) {
    throw new ApiError(502, 'Roadmap AI exceeded the requested weekly time budget.', 'INVALID_ROADMAP_AI_RESPONSE');
  }
  return validation.data;
};

const requestRoadmap = async (input) => {
  if (!env.OPENROUTER_API_KEY || !env.OPENROUTER_MODEL) {
    throw new ApiError(503, 'OpenRouter is not configured for roadmap generation.', 'OPENROUTER_NOT_CONFIGURED');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.OPENROUTER_TIMEOUT_MS);
  try {
    const baseUrl = env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL,
        response_format: { type: 'json_object' },
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content: 'Create a personalized career preparation roadmap using only the supplied student evidence and goals. Do not infer credentials or claim unverified skills. Return JSON only with a weeks array. Include one practical daily task for each day 1 through 7 in every week. Keep the sum of task estimatedMinutes within hoursPerWeek * 60 for each week. Each task must include day, title, topic, skillPriority, practicalExercise, completionCriteria, estimatedMinutes, and resources. Each resource must have only title and type; never return a URL. Provide weekly focus, checkpoint, weeklyGoals, and skillPriorities.',
          },
          { role: 'user', content: JSON.stringify(input) },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(
        response.status === 429 ? 429 : 502,
        response.status === 429 ? 'Roadmap AI is rate limited. Try again shortly.' : 'Roadmap AI could not generate a plan.',
        response.status === 429 ? 'ROADMAP_AI_RATE_LIMIT' : 'ROADMAP_AI_REQUEST_FAILED'
      );
    }
    const payload = await response.json().catch(() => null);
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new ApiError(502, 'Roadmap AI returned an empty response.', 'INVALID_ROADMAP_AI_RESPONSE');
    }
    return parseRoadmapAiResponse(content);
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new ApiError(504, 'Roadmap AI request timed out.', 'ROADMAP_AI_TIMEOUT');
    }
    if (error instanceof TypeError && !error.code) {
      throw new ApiError(502, 'Roadmap AI is temporarily unavailable.', 'ROADMAP_AI_NETWORK_ERROR');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
};

const slug = (value) => text(value, 80).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const prepareWeeks = (weeks) => weeks.map((week) => ({
  ...week,
  tasks: week.tasks.map((task, index) => ({
    ...task,
    stepId: `w${week.week}-d${task.day}-${slug(task.title) || 'task'}-${index + 1}`,
    resources: task.resources.map((resource) => ({
      ...resource,
      url: null,
      source: 'ai_suggestion',
    })),
  })),
}));

const profileEvidence = (profile) => ({
  verifiedSkills: (profile?.skills || [])
    .filter((skill) => skill.isVerified)
    .map(({ name, category, proficiency }) => ({ name, category, proficiency })),
  verifiedResumeProjects: [],
  verifiedResumeExperience: [],
  verifiedResumeEducation: [],
});

const getStudentEvidence = async ({
  studentId,
  targetRole,
  learningGoals,
  profileModel,
  resumeModel,
  interviewModel,
  submissionModel,
}) => {
  const profile = await querySelect(profileModel.findOne({ userId: studentId }), 'targetRole skills');
  const resume = await querySelect(
    resumeModel.findOne({
      studentId,
      isActive: true,
      parsingStatus: 'completed',
      confirmedAt: { $ne: null },
    }),
    'parsedSkills parsedData confirmedAt'
  );

  const [interviews, submissions] = await Promise.all([
    interviewModel.find({
      studentId,
      status: 'completed',
      evaluationStatus: 'completed',
    }).select('targetRole overallScore feedbackSummary completedAt').sort({ completedAt: -1 }).limit(10),
    submissionModel.find({
      studentId,
      status: { $in: ['accepted', 'wrong_answer', 'time_limit_exceeded', 'memory_limit_exceeded', 'runtime_error', 'compilation_error'] },
    }).select('status pointsAwarded passedTests totalTests language challengeId createdAt').populate('challengeId', 'title topic difficulty').sort({ createdAt: -1 }).limit(30),
  ]);

  const profileData = profileEvidence(profile);
  const confirmedResumeData = resume?.parsedData || {};
  const resumeSkills = strings([
    ...(resume?.parsedSkills || []),
    ...(Array.isArray(confirmedResumeData.skills) ? confirmedResumeData.skills : []),
  ]);
  profileData.verifiedSkills = [...new Set([...profileData.verifiedSkills.map((skill) => skill.name), ...resumeSkills])]
    .map((name) => ({ name, source: resumeSkills.includes(name) ? 'confirmed_resume' : 'verified_profile' }));
  profileData.verifiedResumeProjects = (confirmedResumeData.projects || []).slice(0, 8).map((project) => ({
    title: text(project.name || project.title, 120),
    description: text(project.description, 300),
    technologies: strings(project.technologies),
  }));
  profileData.verifiedResumeExperience = (confirmedResumeData.workExperience || []).slice(0, 8).map((item) => ({
    title: text(item.jobTitle || item.title, 120),
    company: text(item.company, 120),
    responsibilities: strings(item.responsibilities, 5),
  }));
  profileData.verifiedResumeEducation = (confirmedResumeData.education || []).slice(0, 5).map((item) => ({
    degree: text(item.degree, 120),
    fieldOfStudy: text(item.fieldOfStudy, 120),
  }));

  const completedTests = submissions.reduce((sum, item) => sum + (item.totalTests || 0), 0);
  const passedTests = submissions.reduce((sum, item) => sum + (item.passedTests || 0), 0);
  return {
    targetRole: text(targetRole || profile?.targetRole, 120),
    learningGoals,
    studentEvidence: profileData,
    mockInterviewPerformance: interviews.map((interview) => ({
      targetRole: interview.targetRole,
      overallScore: interview.overallScore,
      topicsToStudy: strings(interview.feedbackSummary?.topicsToStudy),
      weaknesses: strings(interview.feedbackSummary?.weaknesses),
      incorrectConcepts: strings(interview.feedbackSummary?.incorrectConcepts),
    })),
    codingChallengePerformance: {
      evaluatedSubmissions: submissions.length,
      acceptedSubmissions: submissions.filter(({ status }) => status === 'accepted').length,
      testsPassed: passedTests,
      testsRun: completedTests,
      testPassRate: completedTests ? Math.round((passedTests / completedTests) * 100) : null,
      recentTopics: strings(submissions.map(({ challengeId }) => challengeId?.topic)),
      recentDifficulties: strings(submissions.map(({ challengeId }) => challengeId?.difficulty)),
      languagesUsed: strings(submissions.map(({ language }) => language)),
    },
  };
};

const taskMap = (weeks) => new Map(weeks.flatMap((week) => week.tasks.map((task) => [task.stepId, { ...task, week: week.week }])));

const preserveCompletedTasks = (newWeeks, oldWeeks, completedProgress) => {
  const newTasks = taskMap(newWeeks);
  const oldTasks = taskMap(oldWeeks || []);
  const preserved = [];

  for (const progress of completedProgress) {
    const previousTask = oldTasks.get(progress.stepId);
    const task = newTasks.get(progress.stepId) || previousTask;
    if (!task) continue;

    const targetWeek = Math.min(task.week, newWeeks.length);
    const week = newWeeks.find((item) => item.week === targetWeek) || newWeeks[newWeeks.length - 1];
    if (!week.tasks.some((item) => item.stepId === task.stepId)) {
      week.tasks.push(task);
    }
    preserved.push({
      roadmapId: null,
      studentId: progress.studentId,
      week: week.week,
      stepId: task.stepId,
      title: task.title,
      type: 'learn',
      status: 'completed',
      isCompleted: true,
      completedAt: progress.completedAt || new Date(),
      notes: progress.notes || null,
    });
  }
  return preserved;
};

const taskProgressDocuments = (roadmap, studentId) => roadmap.milestones.flatMap((week) => week.tasks.map((task) => ({
  roadmapId: roadmap._id,
  studentId,
  week: week.week,
  stepId: task.stepId,
  title: task.title,
  type: 'learn',
  status: 'pending',
  isCompleted: false,
})));

const mapRoadmapProgress = (roadmap, progress) => {
  const byKey = new Map(progress.map((item) => [`${item.week}:${item.stepId}`, item]));
  return {
    ...roadmap.toObject?.() || roadmap,
    milestones: roadmap.milestones.map((week) => ({
      ...week.toObject?.() || week,
      tasks: week.tasks.map((task) => {
        const progressItem = byKey.get(`${week.week}:${task.stepId}`);
        return {
          ...task.toObject?.() || task,
          status: progressItem?.status || (progressItem?.isCompleted ? 'completed' : 'pending'),
          completedAt: progressItem?.completedAt || null,
          notes: progressItem?.notes || null,
        };
      }),
    })),
  };
};

export class RoadmapService {
  constructor({
    profileModel = StudentProfile,
    resumeModel = Resume,
    interviewModel = MockInterview,
    submissionModel = CodingSubmission,
    roadmapModel = LearningRoadmap,
    progressModel = RoadmapProgress,
    aiGenerator = requestRoadmap,
    notificationService = null,
  } = {}) {
    this.profileModel = profileModel;
    this.resumeModel = resumeModel;
    this.interviewModel = interviewModel;
    this.submissionModel = submissionModel;
    this.roadmapModel = roadmapModel;
    this.progressModel = progressModel;
    this.aiGenerator = aiGenerator;
    this.notificationService = notificationService;
  }

  async generate({ studentId, targetRole, learningGoals = [], durationWeeks = 8, hoursPerWeek = 10 }) {
    const existing = await this.roadmapModel.findOne({
      studentId,
      status: { $in: ['active', 'completed'] },
    }).sort({ createdAt: -1 });
    if (existing) return { roadmap: await this.getRoadmap(studentId), created: false };

    let roadmap;
    try {
      roadmap = await this.buildRoadmap({ studentId, targetRole, learningGoals, durationWeeks, hoursPerWeek });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const createdByAnotherRequest = await this.roadmapModel.findOne({
        studentId,
        status: { $in: ['active', 'completed'] },
      }).sort({ createdAt: -1 });
      if (!createdByAnotherRequest) throw error;
      return { roadmap: await this.getRoadmap(studentId), created: false };
    }
    const result = { roadmap: await this.getRoadmap(studentId, roadmap._id), created: true };
    await this.notifyRoadmapUpdate(studentId, result.roadmap);
    return result;
  }

  async notifyRoadmapUpdate(studentId, roadmap) {
    if (!this.notificationService) return;
    try {
      await this.notificationService({
        userId: studentId,
        title: 'Your learning roadmap is ready',
        message: `Your ${roadmap.targetRole} learning roadmap is ready to follow.`,
        type: 'roadmap_update',
        link: '/students/me/roadmap',
        dedupeKey: `roadmap-created:${roadmap._id}`,
      });
    } catch (error) {
      console.error(`Roadmap notification failed for ${studentId}:`, error);
    }
  }

  async buildRoadmap({ studentId, targetRole, learningGoals, durationWeeks, hoursPerWeek }) {
    const evidence = await getStudentEvidence({
      studentId,
      targetRole,
      learningGoals,
      profileModel: this.profileModel,
      resumeModel: this.resumeModel,
      interviewModel: this.interviewModel,
      submissionModel: this.submissionModel,
    });
    if (!evidence.targetRole) throw ApiError.badRequest('A target role is required.', 'TARGET_ROLE_REQUIRED');
    evidence.durationWeeks = durationWeeks;
    evidence.hoursPerWeek = hoursPerWeek;
    const generated = validateGeneratedRoadmap(await this.aiGenerator(evidence), durationWeeks, hoursPerWeek);

    const roadmap = await this.roadmapModel.create({
      studentId,
      targetRole: evidence.targetRole,
      skillGaps: [...new Set(generated.weeks.flatMap(({ skillPriorities }) => skillPriorities))],
      learningGoals,
      durationWeeks,
      hoursPerWeek,
      milestones: prepareWeeks(generated.weeks),
      status: 'active',
      generatedBy: 'ai_openrouter',
    });
    await this.ensureTaskProgress(roadmap, studentId);
    return roadmap;
  }

  async ensureTaskProgress(roadmap, studentId, preservedProgress = []) {
    const existing = await this.progressModel.find({ roadmapId: roadmap._id, studentId });
    const existingKeys = new Set(existing.map((item) => `${item.week}:${item.stepId}`));
    const preservedByKey = new Map(preservedProgress.map((item) => [`${item.week}:${item.stepId}`, item]));
    const operations = taskProgressDocuments(roadmap, studentId)
      .filter((item) => !existingKeys.has(`${item.week}:${item.stepId}`))
      .map((item) => {
        const preserved = preservedByKey.get(`${item.week}:${item.stepId}`);
        const document = preserved ? { ...preserved, roadmapId: roadmap._id, studentId } : item;
        return {
          updateOne: {
            filter: { roadmapId: roadmap._id, studentId, week: item.week, stepId: item.stepId },
            update: { $setOnInsert: document },
            upsert: true,
          },
        };
      });
    if (operations.length) await this.progressModel.bulkWrite(operations, { ordered: false });
    return this.progressModel.find({ roadmapId: roadmap._id, studentId });
  }

  async getRoadmap(studentId, roadmapId) {
    const query = roadmapId
      ? { _id: roadmapId, studentId }
      : { studentId, status: { $in: ['active', 'completed'] } };
    const roadmap = await this.roadmapModel.findOne(query).sort({ createdAt: -1 });
    if (!roadmap) throw ApiError.notFound('No career roadmap was found.', 'ROADMAP_NOT_FOUND');
    const progress = await this.ensureTaskProgress(roadmap, studentId);
    return mapRoadmapProgress(roadmap, progress);
  }

  async updateTask({ studentId, stepId, status, notes }) {
    const roadmap = await this.roadmapModel.findOne({
      studentId,
      status: { $in: ['active', 'completed'] },
    }).sort({ createdAt: -1 });
    if (!roadmap) throw ApiError.notFound('No career roadmap was found.', 'ROADMAP_NOT_FOUND');

    await this.ensureTaskProgress(roadmap, studentId);
    const week = roadmap.milestones.find((item) => item.tasks.some((task) => task.stepId === stepId));
    if (!week) throw ApiError.notFound('Roadmap task was not found.', 'ROADMAP_TASK_NOT_FOUND');
    const updated = await this.progressModel.findOneAndUpdate(
      { roadmapId: roadmap._id, studentId, week: week.week, stepId },
      {
        $set: {
          status,
          isCompleted: status === 'completed',
          completedAt: status === 'completed' ? new Date() : null,
          ...(notes !== undefined ? { notes } : {}),
        },
      },
      { new: true, runValidators: true }
    );
    if (!updated) throw ApiError.notFound('Roadmap task progress was not found.', 'ROADMAP_TASK_NOT_FOUND');

    const totalTasks = roadmap.milestones.reduce((count, item) => count + item.tasks.length, 0);
    const completedCount = await this.progressModel.countDocuments({
      roadmapId: roadmap._id,
      studentId,
      isCompleted: true,
    });
    await this.roadmapModel.updateOne(
      { _id: roadmap._id, studentId },
      { $set: { status: totalTasks > 0 && completedCount === totalTasks ? 'completed' : 'active' } }
    );
    return { task: updated, progress: await this.getWeeklyProgress(studentId, week.week) };
  }

  async getWeeklyProgress(studentId, requestedWeek) {
    const roadmap = await this.roadmapModel.findOne({
      studentId,
      status: { $in: ['active', 'completed'] },
    }).sort({ createdAt: -1 });
    if (!roadmap) throw ApiError.notFound('No career roadmap was found.', 'ROADMAP_NOT_FOUND');
    const progress = await this.ensureTaskProgress(roadmap, studentId);
    const byKey = new Map(progress.map((item) => [`${item.week}:${item.stepId}`, item]));
    const weeks = roadmap.milestones
      .filter((week) => requestedWeek === undefined || week.week === requestedWeek)
      .map((week) => {
        const totalTasks = week.tasks.length;
        const completedTasks = week.tasks.filter((task) => byKey.get(`${week.week}:${task.stepId}`)?.isCompleted).length;
        return {
          week: week.week,
          focus: week.focus,
          totalTasks,
          completedTasks,
          completionPercentage: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
        };
      });
    if (requestedWeek !== undefined && !weeks.length) {
      throw ApiError.badRequest('The requested week is outside this roadmap.', 'INVALID_ROADMAP_WEEK');
    }
    return {
      roadmapId: roadmap._id,
      totalTasks: weeks.reduce((count, week) => count + week.totalTasks, 0),
      completedTasks: weeks.reduce((count, week) => count + week.completedTasks, 0),
      weeks,
    };
  }

  async regenerate({ studentId, targetRole, learningGoals, durationWeeks, hoursPerWeek, resetCompleted = false }) {
    const previous = await this.roadmapModel.findOne({
      studentId,
      status: { $in: ['active', 'completed'] },
    }).sort({ createdAt: -1 });
    if (!previous) return this.generate({ studentId, targetRole, learningGoals, durationWeeks, hoursPerWeek });
    const effectiveTargetRole = targetRole || previous.targetRole;
    const effectiveLearningGoals = learningGoals ?? previous.learningGoals ?? [];
    const effectiveDurationWeeks = durationWeeks ?? previous.durationWeeks ?? 8;
    const effectiveHoursPerWeek = hoursPerWeek ?? previous.hoursPerWeek ?? 10;

    const evidence = await getStudentEvidence({
      studentId,
      targetRole: effectiveTargetRole,
      learningGoals: effectiveLearningGoals,
      profileModel: this.profileModel,
      resumeModel: this.resumeModel,
      interviewModel: this.interviewModel,
      submissionModel: this.submissionModel,
    });
    if (!evidence.targetRole) throw ApiError.badRequest('A target role is required.', 'TARGET_ROLE_REQUIRED');
    evidence.durationWeeks = effectiveDurationWeeks;
    evidence.hoursPerWeek = effectiveHoursPerWeek;
    const generated = validateGeneratedRoadmap(await this.aiGenerator(evidence), effectiveDurationWeeks, effectiveHoursPerWeek);
    const milestones = prepareWeeks(generated.weeks);
    const completed = resetCompleted
      ? []
      : await this.progressModel.find({ roadmapId: previous._id, studentId, isCompleted: true });
    const preservedProgress = resetCompleted ? [] : preserveCompletedTasks(milestones, previous.milestones, completed);
    const previousStatus = previous.status;
    await this.roadmapModel.updateOne({ _id: previous._id, studentId }, { $set: { status: 'archived' } });

    let roadmap;
    try {
      roadmap = await this.roadmapModel.create({
        studentId,
        targetRole: evidence.targetRole,
        learningGoals: effectiveLearningGoals,
        skillGaps: [...new Set(milestones.flatMap(({ skillPriorities }) => skillPriorities))],
        durationWeeks: effectiveDurationWeeks,
        hoursPerWeek: effectiveHoursPerWeek,
        milestones,
        status: 'active',
        generatedBy: 'ai_openrouter',
      });
      await this.ensureTaskProgress(roadmap, studentId, preservedProgress);
      const currentRoadmap = await this.getRoadmap(studentId, roadmap._id);
      await this.notifyRoadmapUpdate(studentId, currentRoadmap);
      return { roadmap: currentRoadmap, preservedCompletedTasks: preservedProgress.length };
    } catch (error) {
      if (error.code === 11000) {
        const concurrentRoadmap = await this.roadmapModel.findOne({
          studentId,
          status: { $in: ['active', 'completed'] },
        }).sort({ createdAt: -1 });
        if (concurrentRoadmap && String(concurrentRoadmap._id) !== String(roadmap?._id)) {
          const currentProgress = await this.progressModel.countDocuments({
            roadmapId: concurrentRoadmap._id,
            studentId,
            isCompleted: true,
          });
          return {
            roadmap: await this.getRoadmap(studentId, concurrentRoadmap._id),
            preservedCompletedTasks: currentProgress,
          };
        }
      }
      if (roadmap) {
        await this.roadmapModel.updateOne({ _id: roadmap._id, studentId }, { $set: { status: 'archived' } });
      }
      await this.roadmapModel.updateOne({ _id: previous._id, studentId }, { $set: { status: previousStatus } });
      throw error;
    }
  }
}

export const roadmapService = new RoadmapService({ notificationService: createNotification });
export default roadmapService;
