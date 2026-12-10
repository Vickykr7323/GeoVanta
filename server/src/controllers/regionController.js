import mongoose from "mongoose";
import Project from "../models/Project.js";
import GeoRegion from "../models/GeoRegion.js";
import SatelliteAnalysis from "../models/SatelliteAnalysis.js";

const supportedTypes = new Set(["Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon"]);

function validPosition(position) {
  return Array.isArray(position) && position.length >= 2 && position.length <= 3 &&
    position.every(Number.isFinite) && position[0] >= -180 && position[0] <= 180 &&
    position[1] >= -90 && position[1] <= 90;
}
function validCoordinates(type, coordinates) {
  if (!supportedTypes.has(type) || !Array.isArray(coordinates)) return false;
  if (type === "Point") return validPosition(coordinates);
  if (type === "MultiPoint" || type === "LineString") return coordinates.length >= (type === "LineString" ? 2 : 1) && coordinates.every(validPosition);
  if (type === "MultiLineString") return coordinates.length > 0 && coordinates.every((line) => Array.isArray(line) && line.length >= 2 && line.every(validPosition));
  const rings = type === "Polygon" ? coordinates : coordinates.flat();
  if (!Array.isArray(rings) || rings.length === 0) return false;
  return rings.every((ring) => Array.isArray(ring) && ring.length >= 4 && ring.every(validPosition) &&
    JSON.stringify(ring[0]) === JSON.stringify(ring[ring.length - 1]));
}

async function ownedProject(projectId, owner) {
  if (!mongoose.isValidObjectId(projectId)) return null;
  return Project.findOne({ _id: projectId, owner }).select("_id").lean();
}

export async function listRegions(req, res, next) {
  try {
    const project = await ownedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const data = await GeoRegion.find({ project: project._id, owner: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function createRegion(req, res, next) {
  try {
    const project = await ownedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const { type, coordinates } = req.body.geometry || {};
    if (!validCoordinates(type, coordinates)) return res.status(400).json({ success: false, message: "Invalid GeoJSON geometry or coordinates. Coordinates must use [longitude, latitude] order." });
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 120) return res.status(400).json({ success: false, message: "Region name must contain 2–120 characters." });
    const data = await GeoRegion.create({
      project: project._id, owner: req.user._id, name,
      description: String(req.body.description || "").trim(),
      geometry: { type, coordinates },
      properties: req.body.properties && typeof req.body.properties === "object" && !Array.isArray(req.body.properties) ? req.body.properties : {},
      source: String(req.body.source || "user-provided").slice(0, 200)
    });
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
}

export async function deleteRegion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.regionId)) return res.status(400).json({ success: false, message: "Invalid region ID." });
    const data = await GeoRegion.findOneAndDelete({ _id: req.params.regionId, project: req.params.projectId, owner: req.user._id });
    if (!data) return res.status(404).json({ success: false, message: "Region not found." });
    await SatelliteAnalysis.deleteMany({ region: data._id, project: data.project, owner: req.user._id });
    res.json({ success: true, message: "Region and its saved satellite analyses were deleted." });
  } catch (error) { next(error); }
}
