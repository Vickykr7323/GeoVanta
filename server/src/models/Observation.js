import mongoose from "mongoose";

const observationSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  dataset: { type: mongoose.Schema.Types.ObjectId, ref: "Dataset", default: null },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  notes: { type: String, trim: true, maxlength: 3000, default: "" },
  category: { type: String, enum: ["environment", "infrastructure", "land-use", "hazard", "other"], default: "other" },
  observedAt: { type: Date, default: Date.now },
  location: {
    type: { type: String, enum: ["Point"], required: true, default: "Point" },
    coordinates: { type: [Number], required: true }
  },
  attributes: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

observationSchema.index({ location: "2dsphere" });
observationSchema.index({ project: 1, observedAt: -1 });
export default mongoose.model("Observation", observationSchema);
