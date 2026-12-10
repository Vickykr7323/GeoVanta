import mongoose from "mongoose";
import Project from "../models/Project.js";
import GeoRegion from "../models/GeoRegion.js";
import SatelliteAnalysis from "../models/SatelliteAnalysis.js";

const STAC_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search";
const COLLECTION = "sentinel-2-l2a";
const polygonTypes = new Set(["Polygon", "MultiPolygon"]);

function validDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export async function searchSatelliteScenes(req, res, next) {
  try {
    const { projectId } = req.params;
    const { regionId, startDate, endDate } = req.query;
    const cloudCover = req.query.cloudCover === undefined ? 30 : Number(req.query.cloudCover);
    const limit = Math.min(20, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({ success: false, message: "Invalid project ID." });
    }
    const project = await Project.findOne({ _id: projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });

    if (!mongoose.isValidObjectId(regionId)) {
      return res.status(400).json({ success: false, message: "A valid saved regionId is required." });
    }
    const region = await GeoRegion.findOne({
      _id: regionId, project: project._id, owner: req.user._id
    }).select("geometry name").lean();
    if (!region) return res.status(404).json({ success: false, message: "Region not found in this project." });
    if (!polygonTypes.has(region.geometry.type)) {
      return res.status(400).json({ success: false, message: "Satellite search requires a Polygon or MultiPolygon region." });
    }

    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
      return res.status(400).json({ success: false, message: "Provide startDate and endDate as valid YYYY-MM-DD values, with startDate no later than endDate." });
    }
    const durationDays = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000;
    if (durationDays > 366) {
      return res.status(400).json({ success: false, message: "Date range cannot exceed 366 days per search." });
    }
    if (!Number.isFinite(cloudCover) || cloudCover < 0 || cloudCover > 100) {
      return res.status(400).json({ success: false, message: "cloudCover must be between 0 and 100." });
    }

    const stacRequest = {
      collections: [COLLECTION],
      intersects: region.geometry,
      datetime: `${startDate}T00:00:00Z/${endDate}T23:59:59Z`,
      limit,
      query: { "eo:cloud_cover": { lte: cloudCover } }
    };

    const response = await fetch(STAC_SEARCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/geo+json, application/json" },
      body: JSON.stringify(stacRequest),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) {
      return res.status(502).json({ success: false, message: `Satellite catalog returned HTTP ${response.status}.` });
    }
    const collection = await response.json();
    const features = Array.isArray(collection.features) ? collection.features : [];
    const items = features.map((item) => {
      const properties = item.properties || {};
      const assets = Object.entries(item.assets || {}).map(([key, asset]) => ({
        key,
        title: asset.title || key,
        type: asset.type || null,
        roles: Array.isArray(asset.roles) ? asset.roles : [],
        href: safeHttpsUrl(asset.href)
      }));
      return {
        id: item.id,
        collection: item.collection || COLLECTION,
        datetime: properties.datetime || properties["start_datetime"] || null,
        cloudCover: Number.isFinite(properties["eo:cloud_cover"]) ? properties["eo:cloud_cover"] : null,
        platform: properties.platform || null,
        instrument: properties.instruments || [],
        processingLevel: properties["processing:level"] || null,
        geometry: item.geometry || null,
        bbox: item.bbox || null,
        thumbnail: safeHttpsUrl(item.assets?.thumbnail?.href || item.links?.find((link) => link.rel === "preview")?.href),
        assets
      };
    });

    res.json({
      success: true,
      data: {
        region: { id: region._id, name: region.name },
        catalog: "Element84 Earth Search",
        collection: COLLECTION,
        requested: { startDate, endDate, maxCloudCover: cloudCover, limit },
        count: items.length,
        items
      }
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return res.status(504).json({ success: false, message: "Satellite catalog request timed out. Please try again." });
    }
    next(error);
  }
}


const STAC_ITEM_BASE = "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/";
const APPROVED_ASSET_HOST = "sentinel-cogs.s3.us-west-2.amazonaws.com";

function bandCalibration(asset) {
  const band = Array.isArray(asset?.["raster:bands"]) ? asset["raster:bands"][0] : null;
  const scale = Number.isFinite(band?.scale) ? band.scale : undefined;
  const offset = Number.isFinite(band?.offset) ? band.offset : undefined;
  return { scale, offset };
}

function approvedSentinelAsset(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === APPROVED_ASSET_HOST &&
      !url.username && !url.password &&
      (!url.port || url.port === "443");
  } catch {
    return false;
  }
}

export async function createNdviPreview(req, res, next) {
  try {
    const { projectId } = req.params;
    const { regionId, sceneId } = req.body || {};

    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({ success: false, message: "Invalid project ID." });
    }
    const project = await Project.findOne({ _id: projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });

    if (!mongoose.isValidObjectId(regionId)) {
      return res.status(400).json({ success: false, message: "A valid saved regionId is required." });
    }
    const region = await GeoRegion.findOne({
      _id: regionId, project: project._id, owner: req.user._id
    }).select("geometry name").lean();
    if (!region) return res.status(404).json({ success: false, message: "Region not found in this project." });
    if (!polygonTypes.has(region.geometry.type)) {
      return res.status(400).json({ success: false, message: "NDVI requires a Polygon or MultiPolygon region." });
    }
    if (typeof sceneId !== "string" || !sceneId.trim() || sceneId.length > 256) {
      return res.status(400).json({ success: false, message: "A valid satellite sceneId is required." });
    }

    const itemResponse = await fetch(
      `${STAC_ITEM_BASE}${encodeURIComponent(sceneId.trim())}`,
      { headers: { Accept: "application/geo+json, application/json" }, signal: AbortSignal.timeout(20000) }
    );
    if (!itemResponse.ok) {
      return res.status(itemResponse.status === 404 ? 404 : 502).json({
        success: false,
        message: itemResponse.status === 404 ? "Satellite scene was not found in the catalog." : "Unable to retrieve satellite scene metadata."
      });
    }
    const item = await itemResponse.json();
    if (item.collection !== COLLECTION) {
      return res.status(400).json({ success: false, message: "The selected item is not from the supported Sentinel-2 collection." });
    }

    const redAsset = item.assets?.red;
    const nirAsset = item.assets?.nir;
    const sclAsset = item.assets?.scl;
    const redUrl = redAsset?.href;
    const nirUrl = nirAsset?.href;
    const sclUrl = sclAsset?.href;
    if (!approvedSentinelAsset(redUrl) || !approvedSentinelAsset(nirUrl) || !approvedSentinelAsset(sclUrl)) {
      return res.status(422).json({ success: false, message: "This scene does not expose approved red, NIR and SCL cloud-optimized assets." });
    }
    const redCalibration = bandCalibration(redAsset);
    const nirCalibration = bandCalibration(nirAsset);

    const configuredAiEngineUrl = process.env.AI_ENGINE_URL || "http://127.0.0.1:8000";
    const aiEngineUrl = (/^https?:\\/\\//i.test(configuredAiEngineUrl)
      ? configuredAiEngineUrl
      : `https://${configuredAiEngineUrl}`).replace(/\\/$/, "");
    const internalKey = process.env.GEOVANTA_INTERNAL_API_KEY;
    if (!internalKey) {
      return res.status(503).json({ success: false, message: "NDVI processing is not configured on this server." });
    }

    const processingResponse = await fetch(`${aiEngineUrl}/analysis/ndvi/preview`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-GeoVanta-Internal-Key": internalKey
      },
      body: JSON.stringify({
        red_url: redUrl,
        nir_url: nirUrl,
        scl_url: sclUrl,
        red_scale: redCalibration.scale,
        red_offset: redCalibration.offset,
        nir_scale: nirCalibration.scale,
        nir_offset: nirCalibration.offset,
        geometry: region.geometry
      }),
      signal: AbortSignal.timeout(90000)
    });
    const processingPayload = await processingResponse.json().catch(() => ({}));
    if (!processingResponse.ok) {
      const status = processingResponse.status >= 400 && processingResponse.status < 500
        ? processingResponse.status : 502;
      return res.status(status).json({
        success: false,
        message: processingPayload.detail || "NDVI processing service could not complete this scene."
      });
    }

    const result = processingPayload.data || {};
    if (
      typeof result.previewPngBase64 !== "string" ||
      result.previewPngBase64.length > 4_000_000 ||
      !Array.isArray(result.classification) ||
      !Array.isArray(result.previewCoordinates)
    ) {
      return res.status(502).json({ success: false, message: "NDVI processor returned an invalid or oversized preview result." });
    }

    const analysis = await SatelliteAnalysis.create({
      owner: req.user._id,
      project: project._id,
      region: region._id,
      regionName: region.name,
      sceneId: item.id,
      collection: item.collection,
      sceneDate: item.properties?.datetime ? new Date(item.properties.datetime) : null,
      cloudCover: Number.isFinite(item.properties?.["eo:cloud_cover"]) ? item.properties["eo:cloud_cover"] : null,
      platform: item.properties?.platform || "",
      processingLevel: item.properties?.["processing:level"] || "",
      source: {
        catalog: "Element84 Earth Search",
        assetKeys: ["red", "nir", "scl"],
        assetHost: APPROVED_ASSET_HOST
      },
      algorithm: {
        index: result.index || "NDVI",
        formula: result.formula || "(NIR - Red) / (NIR + Red)",
        processorVersion: "geovanta-ndvi-preview-v2",
        sclMaskedClasses: [0, 1, 2, 3, 7, 8, 9, 10, 11],
        classThresholdNote: result.classThresholdNote || ""
      },
      statistics: {
        minimum: result.minimum,
        maximum: result.maximum,
        mean: result.mean,
        median: result.median,
        validPixelCount: result.validPixelCount,
        regionPixelCount: result.regionPixelCount,
        cloudAndQualityMaskedPixelCount: result.cloudAndQualityMaskedPixelCount,
        validPixelPercentage: result.validPixelPercentage,
        width: result.width,
        height: result.height,
        crs: result.crs
      },
      classification: result.classification,
      previewCoordinates: result.previewCoordinates,
      previewPngBase64: result.previewPngBase64,
      generatedAt: result.generatedAt ? new Date(result.generatedAt) : new Date()
    });

    res.status(201).json({
      success: true,
      data: {
        analysisId: analysis._id,
        sceneId: item.id,
        sceneDate: item.properties?.datetime || null,
        region: { id: region._id, name: region.name },
        ...result
      }
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return res.status(504).json({ success: false, message: "Satellite processing timed out. Try a smaller region or another scene." });
    }
    next(error);
  }
}


export async function listSatelliteAnalyses(req, res, next) {
  try {
    const { projectId } = req.params;
    const { regionId } = req.query;
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({ success: false, message: "Invalid project ID." });
    }
    const project = await Project.findOne({ _id: projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });

    const filter = { project: project._id, owner: req.user._id };
    if (regionId !== undefined) {
      if (!mongoose.isValidObjectId(regionId)) {
        return res.status(400).json({ success: false, message: "Invalid region ID." });
      }
      filter.region = regionId;
    }
    const analyses = await SatelliteAnalysis.find(filter)
      .select("-previewPngBase64")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json({ success: true, data: analyses });
  } catch (error) {
    next(error);
  }
}

export async function getSatelliteAnalysis(req, res, next) {
  try {
    const { projectId, analysisId } = req.params;
    if (!mongoose.isValidObjectId(projectId) || !mongoose.isValidObjectId(analysisId)) {
      return res.status(400).json({ success: false, message: "Invalid project or analysis ID." });
    }
    const project = await Project.findOne({ _id: projectId, owner: req.user._id }).select("_id").lean();
    if (!project) return res.status(404).json({ success: false, message: "Project not found." });
    const analysis = await SatelliteAnalysis.findOne({
      _id: analysisId,
      project: project._id,
      owner: req.user._id
    }).select("+previewPngBase64").lean();
    if (!analysis) return res.status(404).json({ success: false, message: "Satellite analysis not found." });

    res.json({
      success: true,
      data: {
        analysisId: analysis._id,
        sceneId: analysis.sceneId,
        sceneDate: analysis.sceneDate,
        region: { id: analysis.region, name: analysis.regionName },
        ...analysis.statistics,
        index: analysis.algorithm.index,
        formula: analysis.algorithm.formula,
        classification: analysis.classification,
        previewCoordinates: analysis.previewCoordinates,
        previewPngBase64: analysis.previewPngBase64,
        classThresholdNote: analysis.algorithm.classThresholdNote,
        generatedAt: analysis.generatedAt,
        provenance: {
          collection: analysis.collection,
          cloudCover: analysis.cloudCover,
          platform: analysis.platform,
          processingLevel: analysis.processingLevel,
          source: analysis.source,
          algorithm: analysis.algorithm,
          createdAt: analysis.createdAt
        }
      }
    });
  } catch (error) {
    next(error);
  }
}
