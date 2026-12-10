export function validateAuthConfig() {
  const required = ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"];
  const missing = required.filter((key) => !process.env[key] || process.env[key].length < 32);
  if (missing.length) {
    throw new Error(`Missing or weak authentication secrets: ${missing.join(", ")}. Set each to a random value of at least 32 characters.`);
  }
}
