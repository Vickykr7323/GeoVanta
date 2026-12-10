export default function MapPreview() {
  return (
    <section className="panel map-panel">
      <div className="panel-heading">
        <div><span className="panel-kicker">GEOEXPLORER</span><h3>Area intelligence</h3></div>
        <button className="subtle-button" type="button">Map layers <span>⌄</span></button>
      </div>
      <div className="map-preview">
        <div className="map-grid" />
        <svg className="map-art" viewBox="0 0 760 340" role="img" aria-label="Illustrative map preview, not live geographic data">
          <path className="map-river" d="M-20 215 C95 170 115 255 220 210 S340 90 440 140 S570 235 790 100" />
          <path className="map-road" d="M30 30 L220 150 L380 95 L560 175 L760 120 M80 330 L230 230 L400 260 L610 205 L760 290 M180 -10 L240 340 M470 -10 L430 340 M-10 115 L760 245" />
          <path className="map-boundary" d="M230 62 L390 35 L565 112 L610 245 L470 305 L285 280 L190 180 Z" />
          <path className="map-zone zone-one" d="M280 100 L380 75 L465 125 L445 205 L345 220 L265 165 Z" />
          <path className="map-zone zone-two" d="M450 155 L535 145 L570 220 L495 265 L435 225 Z" />
          <circle className="map-point point-a" cx="350" cy="145" r="7" /><circle className="map-point point-b" cx="505" cy="205" r="7" /><circle className="map-point point-c" cx="285" cy="235" r="6" />
        </svg>
        <div className="map-label label-north">N</div>
        <div className="map-legend"><span><i className="legend-low" /> Lower indicator</span><span><i className="legend-high" /> Higher indicator</span></div>
        <div className="map-disclaimer">ILLUSTRATIVE PREVIEW · NOT LIVE MAP DATA</div>
      </div>
      <div className="map-footer"><span><i className="map-status-dot" /> Map workspace ready for integration</span><span>GeoJSON · MapLibre planned</span></div>
    </section>
  );
}