import mongoose from "mongoose";

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: "" },
  status: { type: String, enum: ["draft", "active", "archived"], default: "draft" },
  domain: { type: String, enum: ["environment", "urban-planning", "agriculture", "infrastructure", "disaster-risk", "other"], default: "other" },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tags: [{ type: String, trim: true, maxlength: 30 }]
}, { timestamps: true });

projectSchema.index({ owner: 1, updatedAt: -1 });
export default mongoose.model("Project", projectSchema);
