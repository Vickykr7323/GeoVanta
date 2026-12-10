const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_API_HOST ? `https://${import.meta.env.VITE_API_HOST.replace(/^https?:\\/\\//, "")}/api/v1` : "http://localhost:5000/api/v1");

async function request(path, token, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Request failed (${response.status})`);
  return payload;
}

export const geoApi = {
  listProjects: (token) => request("/projects", token),
  createProject: (token, body) => request("/projects", token, { method: "POST", body: JSON.stringify(body) }),
  listRegions: (token, projectId) => request(`/projects/${projectId}/regions`, token),
  createRegion: (token, projectId, body) => request(`/projects/${projectId}/regions`, token, { method: "POST", body: JSON.stringify(body) }),
  observationsInRegion: (token, projectId, regionId) => request(`/projects/${projectId}/spatial/observations-in-region?regionId=${encodeURIComponent(regionId)}`, token),
  intersectingRegions: (token, projectId, regionId) => request(`/projects/${projectId}/spatial/intersecting-regions?regionId=${encodeURIComponent(regionId)}`, token),
  measureArea: (token, projectId, geometry) => request(`/projects/${projectId}/spatial/measure-area`, token, { method: "POST", body: JSON.stringify({ geometry }) }),
  nearestObservations: (token, projectId, longitude, latitude) => request(`/projects/${projectId}/spatial/nearest-observations?lng=${longitude}&lat=${latitude}`, token),
  searchSatelliteScenes: (token, projectId, params) => { const query = new URLSearchParams(params).toString(); return request(`/projects/${projectId}/satellite/scenes?${query}`, token); },
  createNdviPreview: (token, projectId, body) => request(`/projects/${projectId}/satellite/ndvi`, token, { method: "POST", body: JSON.stringify(body) }),
  listSatelliteAnalyses: (token, projectId, params = {}) => { const query = new URLSearchParams(params).toString(); return request(`/projects/${projectId}/satellite/analyses${query ? `?${query}` : ""}`, token); },
  getSatelliteAnalysis: (token, projectId, analysisId) => request(`/projects/${projectId}/satellite/analyses/${analysisId}`, token)
};
