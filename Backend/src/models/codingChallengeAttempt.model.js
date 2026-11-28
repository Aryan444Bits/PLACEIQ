import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const codingChallengeAttemptSchema = new Schema({
  challengeId: {
    type: Schema.Types.ObjectId,
    ref: 'CodingChallenge',
    required: true,
  },
  studentId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  submissionCount: {
    type: Number,
    min: 0,
    default: 0,
  },
  reservedSubmissionIds: {
    type: [Schema.Types.ObjectId],
    default: [],
    select: false,
  },
}, { timestamps: true });

codingChallengeAttemptSchema.index({ challengeId: 1, studentId: 1 }, { unique: true });

export const CodingChallengeAttempt = model('CodingChallengeAttempt', codingChallengeAttemptSchema);
export default CodingChallengeAttempt;
