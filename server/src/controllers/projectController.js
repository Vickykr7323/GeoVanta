import mongoose from "mongoose";
import Project from "../models/Project.js";
import GeoRegion from "../models/GeoRegion.js";
import Dataset from "../models/Dataset.js";
import Observation from "../models/Observation.js";
import SatelliteAnalysis from "../models/SatelliteAnalysis.js";

const validId = (id) => mongoose.isValidObjectId(id);

export async function listProjects(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { owner: req.user._id };
    if (["draft", "active", "archived"].includes(req.query.status)) filter.status = req.query.status;
    const [items, total] = await Promise.all([
      Project.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Project.countDocuments(filter)
    ]);
    res.json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
}

export async function createProject(req, res, next) {
  try {
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 120) return res.status(400).json({ success: false, message: "Project name must contain 2–120 characters." });
    const project = await Project.create({
      name,
      description: String(req.body.description || "").trim(),
      domain: req.body.domain || "other",
      tags: Array.isArray(req.body.tags) ? req.body.tags.slice(0, 20).map((tag) => String(tag).slice(0, 30)) : [],
      owner: req.user._id
    });
    res.status(201).json({ success: true, data: project });
  } catch (error) { next(error); }
}

export async function getProject(req, res, next) {
  try {
    if (!validId(req.params.projectId)) return res.status(400).json({ success: false, message: "Invalid project ID." });
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user._id }).lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const [regions, datasets, observations] = await Promise.all([
      GeoRegion.countDocuments({ project: project._id, owner: req.user._id }),
      Dataset.countDocuments({ project: project._id, owner: req.user._id }),
      Observation.countDocuments({ project: project._id, owner: req.user._id })
    ]);
    res.json({ success: true, data: { ...project, counts: { regions, datasets, observations } } });
  } catch (error) { next(error); }
}

export async function updateProject(req, res, next) {
  try {
    if (!validId(req.params.projectId)) return res.status(400).json({ success: false, message: "Invalid project ID." });
    const allowed = ["name", "description", "status", "domain", "tags"];
    const updates = {};
    for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
    if (updates.name !== undefined) {
      updates.name = String(updates.name).trim();
      if (updates.name.length < 2 || updates.name.length > 120) return res.status(400).json({ success: false, message: "Project name must contain 2–120 characters." });
    }
    const project = await Project.findOneAndUpdate(
      { _id: req.params.projectId, owner: req.user._id },
      { $set: updates }, { new: true, runValidators: true }
    );
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    res.json({ success: true, data: project });
  } catch (error) { next(error); }
}

export async function deleteProject(req, res, next) {
  try {
    if (!validId(req.params.projectId)) return res.status(400).json({ success: false, message: "Invalid project ID." });
    const project = await Project.findOneAndDelete({ _id: req.params.projectId, owner: req.user._id });
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    await Promise.all([
      GeoRegion.deleteMany({ project: project._id, owner: req.user._id }),
      Dataset.deleteMany({ project: project._id, owner: req.user._id }),
      Observation.deleteMany({ project: project._id, owner: req.user._id }),
      SatelliteAnalysis.deleteMany({ project: project._id, owner: req.user._id })
    ]);
    res.json({ success: true, message: "Project and its associated records, including satellite analyses, were deleted." });
  } catch (error) { next(error); }
}
