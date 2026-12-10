import { useCallback, useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { geoApi } from "../services/geo.js";

const INITIAL_CENTER = [85.1376, 25.5941];
const osmStyle = {
  version: 8,
  sources: {
    basemap: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'
    }
  },
  layers: [{ id: "basemap", type: "raster", source: "basemap", paint: { "raster-opacity": 1 } }]
};
const darkStyle = {
  version: 8,
  sources: {
    basemap: {
      type: "raster",
      tiles: ["https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors © <a href="https://carto.com/attributions">CARTO</a>'
    }
  },
  layers: [{ id: "basemap", type: "raster", source: "basemap" }]
};

function toFeatureCollection(regions) {
  return {
    type: "FeatureCollection",
    features: regions.map((region) => ({
      type: "Feature",
      id: region._id,
      properties: { name: region.name },
      geometry: region.geometry
    }))
  };
}

export default function GeoExplorer({ accessToken }) {
  const mapContainer = useRef(null);
  const mapRef = useRef(null);
  const drawingRef = useRef(false);
  const draftRef = useRef([]);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState("");
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [projectName, setProjectName] = useState("");
  const [searchText, setSearchText] = useState("");
  const [drawing, setDrawing] = useState(false);
  const [draftCount, setDraftCount] = useState(0);
  const [mapTheme, setMapTheme] = useState("streets");
  const [saving, setSaving] = useState(false);
  const [analysisRegionId, setAnalysisRegionId] = useState("");
  const [analysisSummary, setAnalysisSummary] = useState("");
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [satelliteStart, setSatelliteStart] = useState("2026-01-01");
  const [satelliteEnd, setSatelliteEnd] = useState("2026-12-11");
  const [cloudCover, setCloudCover] = useState("30");
  const [satelliteLoading, setSatelliteLoading] = useState(false);
  const [satelliteResults, setSatelliteResults] = useState([]);
  const [satelliteMessage, setSatelliteMessage] = useState("");
  const [ndviLoadingScene, setNdviLoadingScene] = useState("");
  const [ndviResult, setNdviResult] = useState(null);
  const [ndviMessage, setNdviMessage] = useState("");
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyMessage, setHistoryMessage] = useState("");

  const refreshRegions = useCallback(async (id) => {
    if (!id) { setRegions([]); return; }
    const result = await geoApi.listRegions(accessToken, id);
    setRegions(result.data || []);
  }, [accessToken]);

  useEffect(() => {
    let alive = true;
    geoApi.listProjects(accessToken)
      .then((result) => {
        if (!alive) return;
        const items = result.data || [];
        setProjects(items);
        if (items[0]) setProjectId(items[0]._id);
      })
      .catch((err) => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [accessToken]);

  useEffect(() => {
    if (!projectId) { setRegions([]); return; }
    refreshRegions(projectId).catch((err) => setError(err.message));
  }, [projectId, refreshRegions]);


  useEffect(() => {
    let active = true;
    if (!projectId || !analysisRegionId) {
      setAnalysisHistory([]);
      return () => { active = false; };
    }
    setNdviResult(null);
    setHistoryMessage("");
    setHistoryLoading(true);
    geoApi.listSatelliteAnalyses(accessToken, projectId, { regionId: analysisRegionId, limit: "20" })
      .then((result) => { if (active) setAnalysisHistory(result.data || []); })
      .catch((err) => { if (active) setHistoryMessage(err.message); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [accessToken, projectId, analysisRegionId]);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return undefined;
    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: osmStyle,
      center: INITIAL_CENTER,
      zoom: 10,
      attributionControl: true
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-left");
    map.on("click", (event) => {
      if (!drawingRef.current) return;
      const next = [...draftRef.current, [Number(event.lngLat.lng.toFixed(6)), Number(event.lngLat.lat.toFixed(6))]];
      draftRef.current = next;
      setDraftCount(next.length);
      const source = map.getSource("draft-region");
      if (source) {
        const geometry = next.length >= 3
          ? { type: "Polygon", coordinates: [[...next, next[0]]] }
          : { type: "LineString", coordinates: next };
        source.setData({ type: "Feature", properties: {}, geometry });
      }
    });
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    if (!regions.length) { setAnalysisRegionId(""); return; }
    if (!regions.some((region) => region._id === analysisRegionId)) setAnalysisRegionId(regions[0]._id);
  }, [regions, analysisRegionId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => {
      const source = map.getSource("saved-regions");
      if (source) source.setData(toFeatureCollection(regions));
    };
    if (map.isStyleLoaded()) update();
    else map.once("load", update);
  }, [regions]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const applyStyle = () => {
      map.setStyle(mapTheme === "dark" ? darkStyle : osmStyle);
      map.once("style.load", () => {
        map.addSource("saved-regions", { type: "geojson", data: toFeatureCollection(regions) });
        map.addLayer({ id: "saved-region-fill", type: "fill", source: "saved-regions", paint: { "fill-color": "#55d6b3", "fill-opacity": 0.2 } });
        map.addLayer({ id: "saved-region-outline", type: "line", source: "saved-regions", paint: { "line-color": "#76e5c7", "line-width": 2 } });
        map.addSource("draft-region", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer({ id: "draft-region-fill", type: "fill", source: "draft-region", paint: { "fill-color": "#78bfff", "fill-opacity": 0.18 } });
        map.addLayer({ id: "draft-region-line", type: "line", source: "draft-region", paint: { "line-color": "#8ccaff", "line-width": 2, "line-dasharray": [2, 2] } });
      });
    };
    applyStyle();
  }, [mapTheme]);


  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const applyNdviOverlay = () => {
      if (map.getLayer("ndvi-preview-layer")) map.removeLayer("ndvi-preview-layer");
      if (map.getSource("ndvi-preview")) map.removeSource("ndvi-preview");
      if (!ndviResult?.previewPngBase64 || !Array.isArray(ndviResult.previewCoordinates)) return;
      map.addSource("ndvi-preview", {
        type: "image",
        url: `data:image/png;base64,${ndviResult.previewPngBase64}`,
        coordinates: ndviResult.previewCoordinates
      });
      map.addLayer({
        id: "ndvi-preview-layer",
        type: "raster",
        source: "ndvi-preview",
        paint: { "raster-opacity": 0.78, "raster-fade-duration": 0 }
      }, map.getLayer("saved-region-outline") ? "saved-region-outline" : undefined);
    };
    if (map.isStyleLoaded()) applyNdviOverlay();
    else map.once("style.load", applyNdviOverlay);
    return undefined;
  }, [ndviResult, mapTheme]);

  async function handleCreateProject(event) {
    event.preventDefault();
    if (projectName.trim().length < 2) return;
    setError(""); setNotice("");
    try {
      const result = await geoApi.createProject(accessToken, { name: projectName.trim(), domain: "other" });
      setProjects((current) => [result.data, ...current]);
      setProjectId(result.data._id);
      setProjectName("");
      setNotice("Project created. You can now draw a region.");
    } catch (err) { setError(err.message); }
  }

  function startDrawing() {
    if (!projectId) { setError("Create or select a project before drawing a region."); return; }
    draftRef.current = [];
    setDraftCount(0);
    drawingRef.current = true;
    setDrawing(true);
    setError(""); setNotice("Click at least three points on the map to outline a polygon.");
    const source = mapRef.current?.getSource("draft-region");
    source?.setData({ type: "FeatureCollection", features: [] });
    mapRef.current?.getCanvas().classList.add("map-drawing-cursor");
  }

  function cancelDrawing() {
    drawingRef.current = false;
    draftRef.current = [];
    setDrawing(false);
    setDraftCount(0);
    const source = mapRef.current?.getSource("draft-region");
    source?.setData({ type: "FeatureCollection", features: [] });
    mapRef.current?.getCanvas().classList.remove("map-drawing-cursor");
  }

  async function saveRegion() {
    const points = draftRef.current;
    if (points.length < 3) { setError("A polygon needs at least three map points."); return; }
    setSaving(true); setError("");
    try {
      const ring = [...points, points[0]];
      await geoApi.createRegion(accessToken, projectId, {
        name: `Region ${regions.length + 1}`,
        geometry: { type: "Polygon", coordinates: [ring] },
        source: "GeoExplorer map drawing"
      });
      cancelDrawing();
      await refreshRegions(projectId);
      setNotice("Region saved to your project.");
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  async function runSpatialAnalysis(kind) {
    if (!projectId || !analysisRegionId) { setError("Select a project and saved region first."); return; }
    setAnalysisLoading(true); setError(""); setAnalysisSummary("");
    try {
      if (kind === "observations") {
        const result = await geoApi.observationsInRegion(accessToken, projectId, analysisRegionId);
        setAnalysisSummary(`${result.count} observation(s) found inside the selected boundary.`);
      } else if (kind === "intersections") {
        const result = await geoApi.intersectingRegions(accessToken, projectId, analysisRegionId);
        setAnalysisSummary(`${result.count} other region(s) intersect the selected boundary.`);
      } else {
        const region = regions.find((item) => item._id === analysisRegionId);
        const result = await geoApi.measureArea(accessToken, projectId, region.geometry);
        const { areaSquareKilometers, areaHectares } = result.data;
        setAnalysisSummary(`Estimated area: ${areaSquareKilometers} km² · ${areaHectares} hectares.`);
      }
    } catch (err) { setError(err.message); }
    finally { setAnalysisLoading(false); }
  }

  async function runNdvi(sceneId) {
    if (!projectId || !analysisRegionId) { setError("Select a project and saved region first."); return; }
    setNdviLoadingScene(sceneId);
    setNdviResult(null);
    setNdviMessage("");
    setError("");
    try {
      const result = await geoApi.createNdviPreview(accessToken, projectId, {
        regionId: analysisRegionId,
        sceneId
      });
      setNdviResult(result.data);
      setNdviMessage("NDVI analysis completed and saved to project history.");
      geoApi.listSatelliteAnalyses(accessToken, projectId, { regionId: analysisRegionId, limit: "20" })
        .then((history) => setAnalysisHistory(history.data || []))
        .catch((historyError) => setHistoryMessage(historyError.message));
    } catch (err) {
      setNdviMessage(err.message);
    } finally {
      setNdviLoadingScene("");
    }
  }


  async function loadNdviAnalysis(analysisId) {
    if (!projectId) return;
    setHistoryMessage("");
    try {
      const result = await geoApi.getSatelliteAnalysis(accessToken, projectId, analysisId);
      setNdviResult(result.data);
      setNdviMessage("Saved NDVI analysis loaded.");
    } catch (err) {
      setHistoryMessage(err.message);
    }
  }

  async function searchSatellite() {
    if (!projectId || !analysisRegionId) { setError("Select a project and saved polygon region first."); return; }
    setSatelliteLoading(true); setError(""); setSatelliteMessage(""); setSatelliteResults([]); setNdviResult(null); setNdviMessage("");
    try {
      const result = await geoApi.searchSatelliteScenes(accessToken, projectId, {
        regionId: analysisRegionId,
        startDate: satelliteStart,
        endDate: satelliteEnd,
        cloudCover,
        limit: "10"
      });
      setSatelliteResults(result.data.items || []);
      setSatelliteMessage(`${result.data.count} Sentinel-2 scene(s) found for ${result.data.region.name}.`);
    } catch (err) { setError(err.message); }
    finally { setSatelliteLoading(false); }
  }

  async function searchLocation(event) {
    event.preventDefault();
    if (!searchText.trim()) return;
    setError("");
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(searchText.trim())}`);
      if (!response.ok) throw new Error("Location search is temporarily unavailable.");
      const results = await response.json();
      if (!results.length) throw new Error("No matching location found.");
      const item = results[0];
      mapRef.current?.flyTo({ center: [Number(item.lon), Number(item.lat)], zoom: 13, essential: true });
      setNotice(`Moved to ${item.display_name.split(",").slice(0, 2).join(",")}.`);
    } catch (err) { setError(err.message); }
  }

  function zoomToIndia() {
    mapRef.current?.flyTo({ center: INITIAL_CENTER, zoom: 5, essential: true });
  }

  const trendByDate = new Map();
  [...analysisHistory]
    .filter((item) => item.sceneDate && Number.isFinite(Number(item.statistics?.mean)))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .forEach((item) => trendByDate.set(new Date(item.sceneDate).toISOString().slice(0, 10), item));
  const trendSeries = [...trendByDate.values()]
    .sort((a, b) => new Date(a.sceneDate) - new Date(b.sceneDate));
  const firstTrend = trendSeries[0];
  const latestTrend = trendSeries[trendSeries.length - 1];
  const ndviDelta = firstTrend && latestTrend
    ? Number(latestTrend.statistics.mean) - Number(firstTrend.statistics.mean)
    : null;
  const trendLabel = ndviDelta === null ? "" :
    ndviDelta > 0.05 ? "Higher mean NDVI" :
    ndviDelta < -0.05 ? "Lower mean NDVI" : "Little net change";
  const trendMagnitude = ndviDelta === null ? "" :
    `${ndviDelta > 0 ? "+" : ""}${ndviDelta.toFixed(4)} NDVI points`;

  return <section className="geoexplorer">
    <div className="explorer-heading">
      <div><p className="panel-kicker">SPATIAL WORKSPACE</p><h1>GeoExplorer<span>.</span></h1><p>Explore places, draw boundaries and save geographic regions.</p></div>
      <span className="explorer-live"><i /> MAP ENGINE READY</span>
    </div>

    <div className="explorer-toolbar">
      <div className="explorer-project">
        <label htmlFor="geo-project">ACTIVE PROJECT</label>
        <select id="geo-project" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
          <option value="">Select a project</option>
          {projects.map((project) => <option key={project._id} value={project._id}>{project.name}</option>)}
        </select>
      </div>
      <form className="explorer-create" onSubmit={handleCreateProject}>
        <input aria-label="New project name" placeholder="New project name…" value={projectName} onChange={(event) => setProjectName(event.target.value)} maxLength={120} />
        <button type="submit" disabled={projectName.trim().length < 2}>+ Project</button>
      </form>
    </div>

    {error && <p className="explorer-alert error" role="alert">{error}</p>}
    {notice && <p className="explorer-alert notice" role="status">{notice}</p>}

    <div className="explorer-map-panel">
      <div className="explorer-map-toolbar">
        <form className="map-search" onSubmit={searchLocation}>
          <span>⌕</span><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search a city or place…" aria-label="Search a city or place" />
          <button type="submit">Search</button>
        </form>
        <div className="map-toolbar-actions">
          <select aria-label="Map style" value={mapTheme} onChange={(event) => setMapTheme(event.target.value)}>
            <option value="streets">OpenStreetMap</option><option value="dark">Dark map</option>
          </select>
          <button type="button" onClick={zoomToIndia}>Reset view</button>
        </div>
      </div>
      <div className="explorer-map-layout">
        <div className="live-map" ref={mapContainer} aria-label="Interactive geographic map" />
        <aside className="map-side-panel">
          <div className="map-side-section">
            <span className="panel-kicker">DRAWING TOOLS</span>
            {!drawing ? <button className="draw-start" type="button" onClick={startDrawing}>＋ Draw polygon</button> : <>
              <p className="draw-instruction">Click on the map to add boundary points.</p>
              <p className="draw-counter">{draftCount} <span>points added</span></p>
              <button className="draw-save" type="button" disabled={draftCount < 3 || saving} onClick={saveRegion}>{saving ? "Saving…" : "Save region"}</button>
              <button className="draw-cancel" type="button" onClick={cancelDrawing}>Cancel drawing</button>
            </>}
          </div>
          <div className="map-side-section">
            <span className="panel-kicker">PROJECT LAYERS</span>
            <div className="layer-row"><i className="layer-swatch saved" /><span>Saved regions</span><strong>{regions.length}</strong></div>
            <div className="layer-row"><i className="layer-swatch draft" /><span>Draft boundary</span><strong>{draftCount ? "Active" : "—"}</strong></div>
            <div className="layer-row"><i className="layer-swatch ndvi" /><span>NDVI overlay</span><strong>{ndviResult ? "Active" : "—"}</strong></div>
          </div>
          <div className="map-side-section saved-region-list">
            <span className="panel-kicker">SAVED REGIONS</span>
            {loading ? <p className="empty-layer">Loading projects…</p> :
              !projectId ? <p className="empty-layer">Create a project to start mapping.</p> :
              regions.length === 0 ? <p className="empty-layer">No regions yet. Draw your first boundary.</p> :
              regions.map((region) => <div className="saved-region" key={region._id}><span>⌖</span><div><strong>{region.name}</strong><small>{region.geometry.type}</small></div></div>)}
          </div>
          <p className="map-data-note">Map tiles © their respective providers. Search powered by OpenStreetMap Nominatim.</p>
        </aside>
      </div>
    </div>
    <section className="spatial-analysis-panel">
      <div><p className="panel-kicker">SPATIAL INTELLIGENCE</p><h2>Analyze a saved boundary</h2><p>Run geographic queries against this project's saved regions and observations.</p></div>
      <div className="spatial-analysis-controls">
        <select aria-label="Region for spatial analysis" value={analysisRegionId} onChange={(event) => setAnalysisRegionId(event.target.value)}>
          <option value="">Select a saved region</option>
          {regions.map((region) => <option key={region._id} value={region._id}>{region.name}</option>)}
        </select>
        <button type="button" disabled={analysisLoading || !analysisRegionId} onClick={() => runSpatialAnalysis("observations")}>Find observations inside</button>
        <button type="button" disabled={analysisLoading || !analysisRegionId} onClick={() => runSpatialAnalysis("intersections")}>Find intersecting regions</button>
        <button type="button" disabled={analysisLoading || !analysisRegionId} onClick={() => runSpatialAnalysis("area")}>Measure area</button>
      </div>
      {analysisLoading && <p className="spatial-analysis-result">Running spatial query…</p>}
      {analysisSummary && <p className="spatial-analysis-result" role="status">{analysisSummary}</p>}
    </section>
    <section className="satellite-search-panel">
      <div className="satellite-panel-heading">
        <div><p className="panel-kicker">TERRAVISION · EARTH OBSERVATION</p><h2>Satellite scene discovery</h2><p>Search Sentinel-2 Level-2A imagery that intersects your selected saved region.</p></div>
        <span className="satellite-source">STAC CATALOG</span>
      </div>
      <div className="satellite-search-controls">
        <label>FROM<input type="date" value={satelliteStart} max={satelliteEnd} onChange={(event) => setSatelliteStart(event.target.value)} /></label>
        <label>TO<input type="date" value={satelliteEnd} min={satelliteStart} onChange={(event) => setSatelliteEnd(event.target.value)} /></label>
        <label>MAX CLOUD COVER<input type="number" min="0" max="100" value={cloudCover} onChange={(event) => setCloudCover(event.target.value)} /></label>
        <button type="button" onClick={searchSatellite} disabled={satelliteLoading || !analysisRegionId}>{satelliteLoading ? "Searching…" : "Search satellite scenes"}</button>
      </div>
      {satelliteMessage && <p className="satellite-result-message" role="status">{satelliteMessage}</p>}
      {satelliteResults.length > 0 && <div className="satellite-results-grid">
        {satelliteResults.map((scene) => <article className="satellite-scene" key={scene.id}>
          {scene.thumbnail ? <img src={scene.thumbnail} alt="Satellite scene preview" loading="lazy" /> : <div className="satellite-no-preview">SENTINEL-2</div>}
          <div className="satellite-scene-body">
            <strong>{scene.id}</strong>
            <span>{scene.datetime ? new Date(scene.datetime).toLocaleString() : "Acquisition date unavailable"}</span>
            <span>Cloud cover: {scene.cloudCover == null ? "Not reported" : `${scene.cloudCover.toFixed(1)}%`}</span>
            <span>Platform: {scene.platform || "Sentinel-2"}</span>
            <details><summary>Available assets ({scene.assets.length})</summary>
              <ul>{scene.assets.slice(0, 12).map((asset) => <li key={asset.key}>{asset.href ? <a href={asset.href} target="_blank" rel="noreferrer">{asset.title}</a> : asset.title}</li>)}</ul>
            </details>
            <button type="button" className="ndvi-run-button" disabled={Boolean(ndviLoadingScene)} onClick={() => runNdvi(scene.id)}>
              {ndviLoadingScene === scene.id ? "Calculating NDVI…" : "Calculate NDVI"}
            </button>
          </div>
        </article>)}
      </div>}
      {satelliteMessage && satelliteResults.length === 0 && <p className="satellite-empty">No matching scenes. Try a wider date range or a higher cloud-cover threshold.</p>}
      {ndviMessage && <p className="satellite-result-message" role="status">{ndviMessage}</p>}
      <section className="satellite-history-panel">
        <div className="satellite-history-heading">
          <div><p className="panel-kicker">PROJECT RECORDS</p><h3>Saved NDVI analysis history</h3><p>Previously completed analyses for the selected boundary.</p></div>
          <span>{analysisHistory.length} RECORDS</span>
        </div>
        {!projectId || !analysisRegionId ? <p className="satellite-history-empty">Select a project and saved region to view analysis history.</p> :
          historyLoading ? <p className="satellite-history-empty">Loading analysis history…</p> :
          analysisHistory.length === 0 ? <p className="satellite-history-empty">No saved analyses for this region yet. Calculate NDVI from a satellite scene to create the first record.</p> :
          <div className="satellite-history-list">
            {analysisHistory.map((item) => <article className="satellite-history-item" key={item._id}>
              <div><strong>{item.sceneId}</strong><span>{item.sceneDate ? new Date(item.sceneDate).toLocaleDateString() : "Scene date unavailable"} · Saved {new Date(item.createdAt).toLocaleString()}</span></div>
              <div><small>MEAN NDVI</small><strong>{Number(item.statistics?.mean).toFixed(4)}</strong></div>
              <button type="button" onClick={() => loadNdviAnalysis(item._id)}>Load result</button>
            </article>)}
          </div>}
        {historyMessage && <p className="satellite-history-error" role="status">{historyMessage}</p>}
      </section>
      <section className="satellite-trend-panel">
        <div className="satellite-history-heading">
          <div><p className="panel-kicker">PHASE 7E · MULTI-DATE MONITORING</p><h3>Vegetation trend</h3><p>Compare saved mean NDVI summaries across acquisition dates.</p></div>
          <span>{trendSeries.length} DATED SCENES</span>
        </div>
        {trendSeries.length < 2 ? <p className="satellite-history-empty">Save NDVI analyses from at least two different dates for this boundary to view a trend.</p> : <>
          <div className="trend-summary">
            <div><small>EARLIEST · {new Date(firstTrend.sceneDate).toLocaleDateString()}</small><strong>{Number(firstTrend.statistics.mean).toFixed(4)}</strong></div>
            <div><small>LATEST · {new Date(latestTrend.sceneDate).toLocaleDateString()}</small><strong>{Number(latestTrend.statistics.mean).toFixed(4)}</strong></div>
            <div><small>NET DIFFERENCE</small><strong className={ndviDelta > 0.0001 ? "trend-positive" : ndviDelta < -0.0001 ? "trend-negative" : ""}>{trendMagnitude}</strong><span>{trendLabel}</span></div>
          </div>
          <div className="trend-bars" role="img" aria-label="Mean NDVI values by satellite acquisition date">
            {trendSeries.map((item) => {
              const value = Math.max(-1, Math.min(1, Number(item.statistics.mean)));
              const height = Math.max(3, ((value + 1) / 2) * 100);
              return <div className="trend-bar-item" key={item._id} title={`${new Date(item.sceneDate).toLocaleDateString()}: mean NDVI ${value.toFixed(4)}`}>
                <div className="trend-bar-track"><i style={{ height: `${height}%` }} /></div>
                <strong>{value.toFixed(2)}</strong>
                <small>{new Date(item.sceneDate).toLocaleDateString(undefined, { month: "short", year: "2-digit" })}</small>
              </div>;
            })}
          </div>
          <p className="satellite-disclaimer">This is an area-level summary trend using each scene's mean NDVI. It does not identify where vegetation changed within the boundary. Scene coverage, season, atmosphere and remaining classification errors can affect comparisons.</p>
        </>}
      </section>
      {ndviResult && <section className="ndvi-result-panel">
        <div>
          <p className="panel-kicker">TERRAVISION · VEGETATION INDEX</p>
          <h3>NDVI analysis result</h3>
          <p>{ndviResult.region?.name || "Selected region"} · {ndviResult.sceneDate ? new Date(ndviResult.sceneDate).toLocaleDateString() : ndviResult.sceneId}</p>
        </div>
        <div className="ndvi-stat-grid">
          <div><span>MINIMUM</span><strong>{ndviResult.minimum}</strong></div>
          <div><span>MAXIMUM</span><strong>{ndviResult.maximum}</strong></div>
          <div><span>MEAN</span><strong>{ndviResult.mean}</strong></div>
          <div><span>MEDIAN</span><strong>{ndviResult.median}</strong></div>
          <div><span>VALID PIXELS</span><strong>{Number(ndviResult.validPixelCount).toLocaleString()}</strong></div>
          <div><span>VALID AREA PIXELS</span><strong>{ndviResult.validPixelPercentage}%</strong></div>
          <div><span>SCL MASKED</span><strong>{Number(ndviResult.cloudAndQualityMaskedPixelCount).toLocaleString()}</strong></div>
        </div>
        <div className="ndvi-classification">
          <strong>NDVI classes</strong>
          {ndviResult.classification?.map((item) => <div className="ndvi-class-row" key={item.key}>
            <span className="ndvi-class-swatch" style={{ backgroundColor: item.color }} />
            <span>{item.label}</span>
            <strong>{item.percentage}%</strong>
            <small>{Number(item.pixelCount).toLocaleString()} px</small>
          </div>)}
        </div>
        {ndviResult.previewPngBase64 && <img className="ndvi-preview-image" src={`data:image/png;base64,${ndviResult.previewPngBase64}`} alt="NDVI preview clipped to the selected region" />}
        <p className="satellite-disclaimer">Exploratory preview with SCL-based quality masking. Some cloud/shadow classification errors may remain; class thresholds are indicative and vary with location, season and land cover.</p>
      </section>}
      <p className="satellite-disclaimer">Scene metadata, SCL-masked NDVI statistics, vegetation classes and a georeferenced map preview are available. Analysis rasters are not yet persisted.</p>
    </section>
    <div className="explorer-footnote"><span>GeoJSON · WGS84 coordinates</span><span>MongoDB spatial queries · STAC satellite catalog</span></div>
  </section>;
}
