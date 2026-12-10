import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { createProject, deleteProject, getProject, listProjects, updateProject } from "../controllers/projectController.js";
import { createRegion, deleteRegion, listRegions } from "../controllers/regionController.js";
import { createDataset, listDatasets } from "../controllers/datasetController.js";
import { createObservation, listObservations } from "../controllers/observationController.js";

const router = Router();
router.use(requireAuth);

router.route("/")
  .get(listProjects)
  .post(createProject);
router.route("/:projectId")
  .get(getProject)
  .patch(updateProject)
  .delete(deleteProject);

router.route("/:projectId/regions")
  .get(listRegions)
  .post(createRegion);
router.delete("/:projectId/regions/:regionId", deleteRegion);

router.route("/:projectId/datasets")
  .get(listDatasets)
  .post(createDataset);

router.route("/:projectId/observations")
  .get(listObservations)
  .post(createObservation);

export default router;
