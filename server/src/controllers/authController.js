import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const refreshCookieName = "gv_refresh";
const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000
});

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

function createTokens(userId) {
  const accessToken = jwt.sign({ sub: userId }, process.env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
  const refreshToken = jwt.sign({ sub: userId, jti: crypto.randomUUID() }, process.env.JWT_REFRESH_SECRET, { expiresIn: "7d" });
  return { accessToken, refreshToken };
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

export async function register(req, res, next) {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Name must contain 2–80 characters." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (password.length < 12 || password.length > 128) {
      return res.status(400).json({ success: false, message: "Password must contain 12–128 characters." });
    }

    const existing = await User.exists({ email });
    if (existing) return res.status(409).json({ success: false, message: "An account with this email already exists." });

    const user = await User.create({ name, email, password });
    const tokens = createTokens(user.id);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    res.cookie(refreshCookieName, tokens.refreshToken, refreshCookieOptions());
    return res.status(201).json({ success: true, accessToken: tokens.accessToken, user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists." });
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email }).select("+password +refreshTokenHash");

    if (!user || !user.isActive || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: "Email or password is incorrect." });
    }

    const tokens = createTokens(user.id);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    res.cookie(refreshCookieName, tokens.refreshToken, refreshCookieOptions());
    return res.json({ success: true, accessToken: tokens.accessToken, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res) {
  const token = req.cookies?.[refreshCookieName];
  if (!token) return res.status(401).json({ success: false, message: "Refresh session not found." });

  try {
    const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(payload.sub).select("+refreshTokenHash");
    if (!user || !user.isActive || !user.refreshTokenHash ||
        !crypto.timingSafeEqual(Buffer.from(user.refreshTokenHash), Buffer.from(hashToken(token)))) {
      throw new Error("Invalid refresh session");
    }

    const tokens = createTokens(user.id);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();
    res.cookie(refreshCookieName, tokens.refreshToken, refreshCookieOptions());
    return res.json({ success: true, accessToken: tokens.accessToken, user: publicUser(user) });
  } catch {
    res.clearCookie(refreshCookieName, { ...refreshCookieOptions(), maxAge: undefined });
    return res.status(401).json({ success: false, message: "Refresh session expired. Please sign in again." });
  }
}

export async function logout(req, res) {
  const token = req.cookies?.[refreshCookieName];
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
      await User.findByIdAndUpdate(payload.sub, { $set: { refreshTokenHash: null } });
    } catch {
      // Clear the browser cookie even when its token is expired or malformed.
    }
  }
  res.clearCookie(refreshCookieName, { ...refreshCookieOptions(), maxAge: undefined });
  return res.json({ success: true, message: "Signed out." });
}

export async function me(req, res) {
  return res.json({ success: true, user: publicUser(req.user) });
}
