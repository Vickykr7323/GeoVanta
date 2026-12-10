import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }

    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(payload.sub).select("_id name email role isActive");
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: "Account is unavailable." });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Session is invalid or expired." });
  }
}
