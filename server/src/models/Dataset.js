import mongoose from "mongoose";

const datasetSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  format: { type: String, enum: ["geojson", "csv", "geotiff", "shapefile", "raster", "other"], required: true },
  source: { type: String, trim: true, maxlength: 300, default: "" },
  license: { type: String, trim: true, maxlength: 160, default: "" },
  status: { type: String, enum: ["registered", "processing", "ready", "failed"], default: "registered" },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

datasetSchema.index({ project: 1, createdAt: -1 });
export default mongoose.model("Dataset", datasetSchema);
