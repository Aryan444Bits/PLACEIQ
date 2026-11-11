const mongoose = require('mongoose');

const interviewMessageSchema = new mongoose.Schema(
  {
    interview: { type: mongoose.Schema.Types.ObjectId, ref: 'MockInterview', required: true, index: true },
    sequence: { type: Number, required: true }, // order within the interview
    sender: { type: String, enum: ['ai', 'student', 'system'], required: true },
    type: { type: String, enum: ['question', 'follow_up', 'answer', 'system'], required: true },
    content: { type: String, required: true, maxlength: 10000 },
    questionIndex: { type: Number }, // which main question this belongs to
    // Filled for student answers after per-answer evaluation
    score: { type: Number, min: 0, max: 10 },
    feedback: String,
    clientMessageId: String, // duplicate socket-event protection
  },
  { timestamps: true }
);

interviewMessageSchema.index({ interview: 1, sequence: 1 }, { unique: true });
interviewMessageSchema.index({ interview: 1, clientMessageId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('InterviewMessage', interviewMessageSchema);
