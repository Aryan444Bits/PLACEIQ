import { Router } from 'express';
import {
  createPlacementDrive,
  deletePlacementDrive,
  getPlacementDrive,
  getPlacementProgress,
  listDriveApplications,
  listPlacementDrives,
  updatePlacementDrive,
} from '../controllers/placementDrive.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const placementDriveRouter = Router();
placementDriveRouter.use(authenticate, authorize('coordinator', 'admin'));
placementDriveRouter.get('/', listPlacementDrives);
placementDriveRouter.post('/', createPlacementDrive);
placementDriveRouter.get('/:driveId', getPlacementDrive);
placementDriveRouter.put('/:driveId', updatePlacementDrive);
placementDriveRouter.delete('/:driveId', deletePlacementDrive);
placementDriveRouter.get('/:driveId/applications', listDriveApplications);
placementDriveRouter.get('/:driveId/progress', getPlacementProgress);

export default placementDriveRouter;
