import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { createProject, deleteProject, getProject, listProjects, updateProject } from "../controllers/projectController.js";
import { createRegion, deleteRegion, listRegions } from "../controllers/regionController.js";
import { createDataset, listDatasets } from "../controllers/datasetController.js";
import { createObservation, listObservations } from "../controllers/observationController.js";
import { intersectingRegions, measureDistance, measureGeometry, nearestObservations, observationsInsideRegion } from "../controllers/spatialController.js";
import { createNdviPreview, getSatelliteAnalysis, listSatelliteAnalyses, searchSatelliteScenes } from "../controllers/satelliteController.js";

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

router.get("/:projectId/spatial/observations-in-region", observationsInsideRegion);
router.get("/:projectId/spatial/intersecting-regions", intersectingRegions);
router.get("/:projectId/spatial/nearest-observations", nearestObservations);
router.post("/:projectId/spatial/measure-area", measureGeometry);
router.post("/:projectId/spatial/measure-distance", measureDistance);

router.get("/:projectId/satellite/scenes", searchSatelliteScenes);
router.post("/:projectId/satellite/ndvi", createNdviPreview);
router.get("/:projectId/satellite/analyses", listSatelliteAnalyses);
router.get("/:projectId/satellite/analyses/:analysisId", getSatelliteAnalysis);

export default router;
