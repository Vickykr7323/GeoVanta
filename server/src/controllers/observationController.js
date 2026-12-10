import mongoose from "mongoose";
import Project from "../models/Project.js";
import Dataset from "../models/Dataset.js";
import Observation from "../models/Observation.js";

export async function listObservations(req, res, next) {
  try {
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const data = await Observation.find({ project: project._id, owner: req.user._id }).sort({ observedAt: -1 }).limit(500).lean();
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function createObservation(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.projectId)) return res.status(400).json({ success: false, message: "Invalid project ID." });
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const { coordinates } = req.body.location || {};
    if (!Array.isArray(coordinates) || coordinates.length !== 2 || !coordinates.every(Number.isFinite) ||
        coordinates[0] < -180 || coordinates[0] > 180 || coordinates[1] < -90 || coordinates[1] > 90) {
      return res.status(400).json({ success: false, message: "Location must be a valid GeoJSON Point [longitude, latitude]." });
    }
    let dataset = null;
    if (req.body.datasetId) {
      if (!mongoose.isValidObjectId(req.body.datasetId)) return res.status(400).json({ success: false, message: "Invalid dataset ID." });
      dataset = await Dataset.findOne({ _id: req.body.datasetId, project: project._id, owner: req.user._id }).select("_id").lean();
      if (!dataset) return res.status(400).json({ success: false, message: "Dataset does not belong to this project." });
    }
    const title = String(req.body.title || "").trim();
    if (title.length < 2 || title.length > 150) return res.status(400).json({ success: false, message: "Observation title must contain 2–150 characters." });
    const data = await Observation.create({
      project: project._id, owner: req.user._id, dataset: dataset?._id || null,
      title, notes: String(req.body.notes || "").trim(),
      category: req.body.category || "other",
      observedAt: req.body.observedAt ? new Date(req.body.observedAt) : new Date(),
      location: { type: "Point", coordinates },
      attributes: req.body.attributes && typeof req.body.attributes === "object" && !Array.isArray(req.body.attributes) ? req.body.attributes : {}
    });
    res.status(201).json({ success: true, data });
  } catch (error) { next(error); }
}
