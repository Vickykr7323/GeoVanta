import mongoose from "mongoose";
import { area as turfArea } from "@turf/area";
import { distance as turfDistance } from "@turf/distance";
import Project from "../models/Project.js";
import GeoRegion from "../models/GeoRegion.js";
import Observation from "../models/Observation.js";

const isId = mongoose.isValidObjectId;
const polygonTypes = new Set(["Polygon", "MultiPolygon"]);

async function findOwnedProject(projectId, owner) {
  if (!isId(projectId)) return null;
  return Project.findOne({ _id: projectId, owner }).select("_id").lean();
}

async function findOwnedRegion(regionId, projectId, owner) {
  if (!isId(regionId)) return null;
  return GeoRegion.findOne({ _id: regionId, project: projectId, owner }).lean();
}

function validPoint(coords) {
  return Array.isArray(coords) && coords.length === 2 &&
    coords.every((value) => typeof value === "number" && Number.isFinite(value)) &&
    coords[0] >= -180 && coords[0] <= 180 && coords[1] >= -90 && coords[1] <= 90;
}

export async function observationsInsideRegion(req, res, next) {
  try {
    const project = await findOwnedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const region = await findOwnedRegion(req.query.regionId, project._id, req.user._id);
    if (!region) return res.status(404).json({ success: false, message: "Region not found." });
    if (!polygonTypes.has(region.geometry.type)) {
      return res.status(400).json({ success: false, message: "The selected region must be a Polygon or MultiPolygon." });
    }
    const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const data = await Observation.find({
      project: project._id,
      owner: req.user._id,
      location: { $geoWithin: { $geometry: region.geometry } }
    }).sort({ observedAt: -1 }).limit(limit).lean();
    res.json({ success: true, count: data.length, data });
  } catch (error) { next(error); }
}

export async function intersectingRegions(req, res, next) {
  try {
    const project = await findOwnedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const region = await findOwnedRegion(req.query.regionId, project._id, req.user._id);
    if (!region) return res.status(404).json({ success: false, message: "Region not found." });
    if (!polygonTypes.has(region.geometry.type)) {
      return res.status(400).json({ success: false, message: "The selected region must be a Polygon or MultiPolygon." });
    }
    const data = await GeoRegion.find({
      project: project._id,
      owner: req.user._id,
      _id: { $ne: region._id },
      geometry: { $geoIntersects: { $geometry: region.geometry } }
    }).select("name description geometry createdAt").limit(200).lean();
    res.json({ success: true, count: data.length, data });
  } catch (error) { next(error); }
}

export async function nearestObservations(req, res, next) {
  try {
    const project = await findOwnedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const longitude = Number(req.query.lng);
    const latitude = Number(req.query.lat);
    if (!validPoint([longitude, latitude])) {
      return res.status(400).json({ success: false, message: "Provide valid lng and lat query parameters." });
    }
    const maxDistance = Math.min(100000, Math.max(1, Number(req.query.maxDistance) || 5000));
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const data = await Observation.aggregate([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [longitude, latitude] },
          key: "location",
          distanceField: "distanceMeters",
          maxDistance,
          spherical: true,
          query: { project: project._id, owner: req.user._id }
        }
      },
      { $limit: limit },
      { $project: { title: 1, notes: 1, category: 1, observedAt: 1, location: 1, attributes: 1, distanceMeters: 1 } }
    ]);
    res.json({ success: true, count: data.length, data });
  } catch (error) { next(error); }
}

export async function measureGeometry(req, res, next) {
  try {
    const project = await findOwnedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const geometry = req.body.geometry?.type === "Feature" ? req.body.geometry.geometry : req.body.geometry;
    if (!geometry || !polygonTypes.has(geometry.type)) {
      return res.status(400).json({ success: false, message: "Measurement currently supports Polygon and MultiPolygon GeoJSON geometry." });
    }
    let squareMeters;
    try { squareMeters = turfArea({ type: "Feature", properties: {}, geometry }); }
    catch { return res.status(400).json({ success: false, message: "The supplied GeoJSON polygon is invalid." }); }
    if (!Number.isFinite(squareMeters) || squareMeters <= 0) {
      return res.status(400).json({ success: false, message: "The supplied polygon could not be measured." });
    }
    res.json({
      success: true,
      data: {
        areaSquareMeters: Number(squareMeters.toFixed(2)),
        areaSquareKilometers: Number((squareMeters / 1000000).toFixed(6)),
        areaHectares: Number((squareMeters / 10000).toFixed(4)),
        method: "Turf.js spherical area approximation",
        units: "metric"
      }
    });
  } catch (error) { next(error); }
}

export async function measureDistance(req, res, next) {
  try {
    const project = await findOwnedProject(req.params.projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const { from, to } = req.body;
    if (!validPoint(from) || !validPoint(to)) {
      return res.status(400).json({ success: false, message: "Provide from and to as [longitude, latitude] coordinate pairs." });
    }
    const kilometers = turfDistance(
      { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: from } },
      { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: to } },
      { units: "kilometers" }
    );
    res.json({
      success: true,
      data: {
        distanceMeters: Number((kilometers * 1000).toFixed(2)),
        distanceKilometers: Number(kilometers.toFixed(6)),
        method: "Turf.js great-circle distance",
        units: "metric"
      }
    });
  } catch (error) { next(error); }
}
