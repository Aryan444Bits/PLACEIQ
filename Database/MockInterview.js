const mongoose = require('mongoose');

const mockInterviewSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resume: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume', required: true },
    config: {
      jobRole: { type: String, required: true, trim: true },
      category: {
        type: String,
        enum: ['technical', 'dsa', 'system_design', 'hr', 'project_based', 'mixed'],
        required: true,
      },
      difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
      durationMinutes: { type: Number, required: true, min: 5, max: 120 },
    },
    status: {
      type: String,
      enum: ['created', 'in_progress', 'completed', 'expired', 'cancelled'],
      default: 'created',
      index: true,
    },
    // Server-authoritative timing: never trust client timers
    startedAt: Date,
    expiresAt: { type: Date, index: true },
    endedAt: Date,
    endReason: { type: String, enum: ['time_up', 'student_finished', 'disconnected', 'error'] },
    questionCount: { type: Number, default: 0 },
    answerCount: { type: Number, default: 0 },
    currentQuestionIndex: { type: Number, default: 0 },
    awaitingAnswer: { type: Boolean, default: false },
    evaluationStatus: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
    evaluation: {
      overallScore: { type: Number, min: 0, max: 100 },
      questionScores: [
        {
          questionIndex: Number,
          question: String,
          score: { type: Number, min: 0, max: 10 },
          feedback: String,
        },
      ],
      strengths: [String],
      weaknesses: [String],
      technicalMistakes: [String],
      recommendations: [String],
      summary: String,
      model: String,
      evaluatedAt: Date,
    },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

mockInterviewSchema.index({ student: 1, createdAt: -1 });
mockInterviewSchema.index({ student: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
// Only one active interview per student at a time
mockInterviewSchema.index(
  { student: 1 },
  { unique: true, partialFilterExpression: { status: 'in_progress' }, name: 'one_active_interview_per_student' }
);

module.exports = mongoose.model('MockInterview', mockInterviewSchema);
