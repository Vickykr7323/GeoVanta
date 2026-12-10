import mongoose from "mongoose";

const classificationSchema = new mongoose.Schema({
  key: { type: String, required: true },
  label: { type: String, required: true },
  minimum: { type: Number, required: true },
  maximum: { type: Number, required: true },
  pixelCount: { type: Number, required: true, min: 0 },
  percentage: { type: Number, required: true, min: 0, max: 100 },
  color: { type: String, required: true }
}, { _id: false });

const satelliteAnalysisSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  region: { type: mongoose.Schema.Types.ObjectId, ref: "GeoRegion", required: true, index: true },
  regionName: { type: String, required: true, trim: true, maxlength: 120 },
  sceneId: { type: String, required: true, trim: true, maxlength: 256 },
  collection: { type: String, required: true, default: "sentinel-2-l2a" },
  sceneDate: { type: Date, default: null },
  cloudCover: { type: Number, min: 0, max: 100, default: null },
  platform: { type: String, maxlength: 80, default: "" },
  processingLevel: { type: String, maxlength: 80, default: "" },
  source: {
    catalog: { type: String, required: true, default: "Element84 Earth Search" },
    assetKeys: { type: [String], default: ["red", "nir", "scl"] },
    assetHost: { type: String, required: true, default: "sentinel-cogs.s3.us-west-2.amazonaws.com" }
  },
  algorithm: {
    index: { type: String, required: true, default: "NDVI" },
    formula: { type: String, required: true, default: "(NIR - Red) / (NIR + Red)" },
    processorVersion: { type: String, required: true, default: "geovanta-ndvi-preview-v2" },
    sclMaskedClasses: { type: [Number], default: [0, 1, 2, 3, 7, 8, 9, 10, 11] },
    classThresholdNote: { type: String, default: "" }
  },
  statistics: {
    minimum: { type: Number, required: true },
    maximum: { type: Number, required: true },
    mean: { type: Number, required: true },
    median: { type: Number, required: true },
    validPixelCount: { type: Number, required: true, min: 0 },
    regionPixelCount: { type: Number, required: true, min: 0 },
    cloudAndQualityMaskedPixelCount: { type: Number, required: true, min: 0 },
    validPixelPercentage: { type: Number, required: true, min: 0, max: 100 },
    width: { type: Number, required: true, min: 1 },
    height: { type: Number, required: true, min: 1 },
    crs: { type: String, required: true }
  },
  classification: { type: [classificationSchema], default: [] },
  previewCoordinates: { type: [[Number]], default: [] },
  previewPngBase64: { type: String, required: true, select: false, maxlength: 4_000_000 },
  generatedAt: { type: Date, required: true },
  status: { type: String, enum: ["completed"], default: "completed", index: true }
}, { timestamps: true });

satelliteAnalysisSchema.index({ project: 1, region: 1, createdAt: -1 });
satelliteAnalysisSchema.index({ owner: 1, sceneDate: -1 });

export default mongoose.model("SatelliteAnalysis", satelliteAnalysisSchema);
