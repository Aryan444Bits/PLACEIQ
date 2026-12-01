import mongoose from 'mongoose';
import User from '../models/user.model.js';
import Company from '../models/company.model.js';
import {
  recruiterProfileSchema,
  companyCreateSchema,
  companyProfileSchema,
  coordinatorScopesSchema,
} from '../validators/recruitment.validator.js';

const invalidInput = (res, error, code) => res.status(400).json({
  success: false,
  error: {
    code,
    message: 'Request data is invalid.',
    details: error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
  },
});

export const getRecruiterProfile = (req, res) => res.status(200).json({
  success: true,
  data: {
    profile: {
      name: req.user.name,
      email: req.user.email,
      avatarUrl: req.user.avatarUrl,
      recruiterProfile: req.user.recruiterProfile,
    },
  },
});

export const updateRecruiterProfile = async (req, res, next) => {
  const parsed = recruiterProfileSchema.safeParse(req.body);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_RECRUITER_PROFILE');
  try {
    req.user.recruiterProfile = {
      ...(req.user.recruiterProfile?.toObject?.() || req.user.recruiterProfile || {}),
      ...parsed.data,
    };
    await req.user.save();
    return getRecruiterProfile(req, res);
  } catch (error) {
    return next(error);
  }
};

export const listMyCompanies = async (req, res, next) => {
  try {
    const companies = await Company.find({ recruiters: req.user._id })
      .select('name slug website logoUrl description industry headquarters isVerified createdAt updatedAt')
      .sort({ name: 1 })
      .lean();
    return res.status(200).json({ success: true, data: { companies } });
  } catch (error) {
    return next(error);
  }
};

const companySlug = (name) => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const createCompany = async (req, res, next) => {
  const parsed = companyCreateSchema.safeParse(req.body);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_COMPANY');
  try {
    const company = await Company.create({
      ...parsed.data,
      slug: companySlug(parsed.data.name),
      recruiters: [req.user._id],
    });
    return res.status(201).json({ success: true, data: { company } });
  } catch (error) {
    return next(error);
  }
};

export const updateCompany = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.companyId)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid company ID.' } });
  }
  const parsed = companyProfileSchema.safeParse(req.body);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_COMPANY');
  try {
    const company = await Company.findOne({ _id: req.params.companyId, recruiters: req.user._id });
    if (!company) {
      return res.status(404).json({
        success: false,
        error: { code: 'COMPANY_NOT_FOUND', message: 'Company not found or not authorized.' },
      });
    }
    Object.assign(company, parsed.data);
    if (parsed.data.name) company.slug = companySlug(parsed.data.name);
    await company.save();
    return res.status(200).json({ success: true, data: { company } });
  } catch (error) {
    return next(error);
  }
};

export const assignCoordinatorScopes = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.coordinatorId)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid coordinator ID.' } });
  }
  const parsed = coordinatorScopesSchema.safeParse(req.body?.scopes);
  if (!parsed.success) return invalidInput(res, parsed.error, 'INVALID_COORDINATOR_SCOPES');
  try {
    const coordinator = await User.findOneAndUpdate(
      { _id: req.params.coordinatorId, role: 'coordinator' },
      { $set: { coordinatorScopes: parsed.data } },
      { new: true, runValidators: true }
    ).select('_id name email role coordinatorScopes');
    if (!coordinator) {
      return res.status(404).json({
        success: false,
        error: { code: 'COORDINATOR_NOT_FOUND', message: 'Placement coordinator not found.' },
      });
    }
    return res.status(200).json({ success: true, data: { coordinator } });
  } catch (error) {
    return next(error);
  }
};
