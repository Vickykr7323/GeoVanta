import mongoose from "mongoose";
import Project from "../models/Project.js";
import Dataset from "../models/Dataset.js";

const formats = ["geojson", "csv", "geotiff", "shapefile", "raster", "other"];

export async function listDatasets(req, res, next) {
  try {
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const data = await Dataset.find({ project: project._id, owner: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function createDataset(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.projectId)) return res.status(400).json({ success: false, message: "Invalid project ID." });
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 150) return res.status(400).json({ success: false, message: "Dataset name must contain 2–150 characters." });
    if (!formats.includes(req.body.format)) return res.status(400).json({ success: false, message: "Unsupported dataset format." });
    const data = await Dataset.create({
      project: project._id, owner: req.user._id, name, format: req.body.format,
      description: String(req.body.description || "").trim(),
      source: String(req.body.source || "").slice(0, 300),
      license: String(req.body.license || "").slice(0, 160),
      metadata: req.body.metadata && typeof req.body.metadata === "object" && !Array.isArray(req.body.metadata) ? req.body.metadata : {}
    });
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
}
