import mongoose from "mongoose";

const geometrySchema = new mongoose.Schema({
  type: { type: String, enum: ["Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon"], required: true },
  coordinates: { type: mongoose.Schema.Types.Mixed, required: true }
}, { _id: false });

const geoRegionSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 1000, default: "" },
  geometry: { type: geometrySchema, required: true },
  properties: { type: mongoose.Schema.Types.Mixed, default: {} },
  source: { type: String, trim: true, maxlength: 200, default: "user-provided" }
}, { timestamps: true });

geoRegionSchema.index({ geometry: "2dsphere" });
geoRegionSchema.index({ project: 1, createdAt: -1 });
export default mongoose.model("GeoRegion", geoRegionSchema);
