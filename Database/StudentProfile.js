const mongoose = require('mongoose');

const educationSchema = new mongoose.Schema(
  {
    level: { type: String, enum: ['10th', '12th', 'diploma', 'undergraduate', 'postgraduate'], required: true },
    institution: { type: String, required: true, trim: true },
    board: { type: String, trim: true },
    fieldOfStudy: { type: String, trim: true },
    startYear: Number,
    endYear: Number,
    score: { type: Number, min: 0 },
    scoreType: { type: String, enum: ['cgpa', 'percentage'], default: 'percentage' },
  },
  { _id: true }
);

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    level: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    source: { type: String, enum: ['manual', 'resume', 'ai'], default: 'manual' },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, maxlength: 2000 },
    techStack: [String],
    repoUrl: String,
    liveUrl: String,
  },
  { _id: true }
);

const internshipSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    description: { type: String, maxlength: 2000 },
    startDate: Date,
    endDate: Date,
  },
  { _id: true }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    issuer: { type: String, trim: true },
    issueDate: Date,
    credentialUrl: String,
  },
  { _id: true }
);

const studentProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    rollNumber: { type: String, trim: true, unique: true, sparse: true },
    department: { type: String, trim: true, index: true },
    batch: { type: Number, index: true }, // graduation year
    cgpa: { type: Number, min: 0, max: 10 },
    activeBacklogs: { type: Number, default: 0, min: 0 },
    education: [educationSchema],
    skills: [skillSchema],
    projects: [projectSchema],
    internships: [internshipSchema],
    certifications: [certificationSchema],
    targetRoles: [String],
    links: {
      github: String,
      linkedin: String,
      portfolio: String,
    },
    activeResume: { type: mongoose.Schema.Types.ObjectId, ref: 'Resume' },
    placementStatus: {
      type: String,
      enum: ['unplaced', 'in_process', 'placed', 'opted_out'],
      default: 'unplaced',
      index: true,
    },
    placedCompany: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    placedPackageLPA: { type: Number, min: 0 },
  },
  { timestamps: true }
);

studentProfileSchema.index({ department: 1, batch: 1, cgpa: -1 });
studentProfileSchema.index({ 'skills.name': 1 });

module.exports = mongoose.model('StudentProfile', studentProfileSchema);
