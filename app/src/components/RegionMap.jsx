import { useEffect, useMemo, useRef, useState } from 'react';
import ethiopiaGeo from '../data/ethiopia.json';
import { CITIES } from '../data/cities.js';
import { normalizeCityKey } from '../utils/regions.js';

const BASE_W = 450;
const BASE_H = 345;
const PAD = 18;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

function project(lat, lng) {
  return {
    x: (lng - 33) * 30,
    y: (14.9 - lat) * 30,
  };
}

function rdpSimplify(points, tolerance) {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const lenSq = dx * dx + dy * dy;

  let maxDist = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const dist =
      lenSq === 0
        ? Math.hypot(p.x - first.x, p.y - first.y)
        : Math.abs(dy * p.x - dx * p.y + last.x * first.y - last.y * first.x) / Math.sqrt(lenSq);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  if (maxDist > tolerance) {
    const left = rdpSimplify(points.slice(0, index + 1), tolerance);
    const right = rdpSimplify(points.slice(index), tolerance);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function outerRingToPath(outerRing) {
  if (!Array.isArray(outerRing) || outerRing.length < 3) return '';
  const projected = outerRing.map(([lng, lat]) => project(lat, lng));
  const simplified = rdpSimplify(projected, 1.2);
  return (
    simplified
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ') + ' Z'
  );
}

function geoJsonToPath(geojson) {
  const features = geojson?.features ?? [];
  return features
    .map(f => {
      const geom = f?.geometry;
      if (!geom) return '';
      if (geom.type === 'Polygon') return outerRingToPath(geom.coordinates[0]);
      if (geom.type === 'MultiPolygon') {
        return geom.coordinates.map(poly => outerRingToPath(poly[0])).filter(Boolean).join(' ');
      }
      return '';
    })
    .filter(Boolean)
    .join(' ');
}

const ETHIOPIA_PATH = geoJsonToPath(ethiopiaGeo);

function clampViewBox(x, y, zoom) {
  const fullW = BASE_W + PAD * 2;
  const fullH = BASE_H + PAD * 2;
  const w = fullW / zoom;
  const h = fullH / zoom;
  return {
    x: Math.max(-PAD, Math.min(BASE_W + PAD - w, x)),
    y: Math.max(-PAD, Math.min(BASE_H + PAD - h, y)),
  };
}

function boxesOverlap(a, b) {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

export default function RegionMap({ regions = [], counts = {}, selectedRegion = '', onSelectRegion }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: -PAD, y: -PAD });
  const [cityQuery, setCityQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const svgRef = useRef(null);
  const pointersRef = useRef(new Map());
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const movedRef = useRef(false);

  // Build city lookup & warn for any directory region missing from CITIES
  const { cityEntries, regionToCity } = useMemo(() => {
    const byKey = new Map();
    for (const c of CITIES) {
      byKey.set(normalizeCityKey(c.name), c);
    }

    const matchedRegions = new Map();
    for (const r of regions) {
      const key = normalizeCityKey(r);
      const city = byKey.get(key);
      if (!city) {
        console.warn(`[RegionMap] Region "${r}" not found in CITIES; skipping map pin.`);
      } else {
        matchedRegions.set(key, r);
      }
    }

    const entries = CITIES.map(c => {
      const key = normalizeCityKey(c.name);
      const regionKey = matchedRegions.get(key) ?? null;
      const count = regionKey ? (counts[regionKey] ?? 0) : 0;
      const { x, y } = project(c.lat, c.lng);
      return {
        ...c,
        key,
        regionKey,
        count,
        hasServices: count > 0,
        x,
        y,
        labelSide: key === 'addis ababa' ? 'left' : 'right',
      };
    });

    return { cityEntries: entries, regionToCity: matchedRegions };
  }, [regions, counts]);

  // Warn once when regions change and any region is missing from CITIES
  useEffect(() => {
    // Handled inside useMemo above only for regions present; kept clean
  }, [regionToCity]);

  const vbW = (BASE_W + PAD * 2) / zoom;
  const vbH = (BASE_H + PAD * 2) / zoom;

  function applyZoom(nextZoomRaw, centerX = pan.x + vbW / 2, centerY = pan.y + vbH / 2) {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw));
    const nextW = (BASE_W + PAD * 2) / nextZoom;
    const nextH = (BASE_H + PAD * 2) / nextZoom;
    const nextPan = clampViewBox(centerX - nextW / 2, centerY - nextH / 2, nextZoom);
    setZoom(nextZoom);
    setPan(nextPan);
  }

  function resetView() {
    setZoom(1);
    setPan({ x: -PAD, y: -PAD });
  }

  function focusCity(city) {
    const targetZoom = Math.max(zoom, 3);
    applyZoom(targetZoom, city.x, city.y);
    onSelectRegion(city.regionKey ?? city.name);
    setCityQuery(city.name);
    setShowSuggestions(false);
  }

  const citySuggestions = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return [];
    return cityEntries
      .filter(c => c.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [cityEntries, cityQuery]);

  // Label placement with rank thresholds and bounding-box collision check
  const placedLabels = useMemo(() => {
    const eligible = cityEntries.filter(c => {
      if (c.hasServices) return true;
      if (c.rank === 1) return true;
      if (c.rank === 2) return zoom >= 1.8;
      if (c.rank === 3) return zoom >= 3;
      return false;
    });

    // Highest priority first: service cities first, then lowest rank number
    eligible.sort((a, b) => {
      if (a.hasServices !== b.hasServices) return a.hasServices ? -1 : 1;
      return a.rank - b.rank;
    });

    const placed = [];
    const boxes = [];
    const charW = 7.2 / zoom;
    const labelH = 14 / zoom;
    const offset = 16 / zoom;

    for (const c of eligible) {
      const w = c.name.length * charW;
      const isLeft = c.labelSide === 'left';
      const x1 = isLeft ? c.x - offset - w : c.x + offset;
      const x2 = isLeft ? c.x - offset : c.x + offset + w;
      const y1 = c.y - labelH / 2;
      const y2 = c.y + labelH / 2;
      const box = { x1, y1, x2, y2 };

      if (boxes.some(b => boxesOverlap(box, b))) continue;
      boxes.push(box);
      placed.push(c);
    }
    return placed;
  }, [cityEntries, zoom]);

  function handlePointerDown(e) {
    if (e.target.closest?.('.map-pin, .map-city-dot')) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movedRef.current = false;

    if (pointersRef.current.size === 1) {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      pinchRef.current = { dist, zoom };
      dragRef.current = null;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (pinchRef.current.dist > 0) {
        applyZoom(pinchRef.current.zoom * (dist / pinchRef.current.dist));
      }
      return;
    }

    if (dragRef.current && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) movedRef.current = true;
      const scaleX = vbW / rect.width;
      const scaleY = vbH / rect.height;
      setPan(
        clampViewBox(
          dragRef.current.panX - dx * scaleX,
          dragRef.current.panY - dy * scaleY,
          zoom
        )
      );
    }
  }

  function handlePointerUp(e) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) dragRef.current = null;
  }

  function handleWheel(e) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
    applyZoom(zoom * factor);
  }

  const serviceCities = cityEntries.filter(c => c.hasServices);
  const dotCities = cityEntries.filter(c => !c.hasServices);

  return (
    <div className="region-map-wrap">
      <div className="map-city-search">
        <input
          type="text"
          placeholder="Find a city"
          value={cityQuery}
          onChange={e => {
            setCityQuery(e.target.value);
            setShowSuggestions(true);
          }}
          aria-label="Find a city"
        />
        {showSuggestions && citySuggestions.length > 0 && (
          <div className="map-city-suggestions" role="listbox" aria-label="City results">
            {citySuggestions.map(city => (
              <button
                key={city.name}
                type="button"
                className="map-city-option"
                onClick={() => focusCity(city)}
              >
                <span>{city.name}</span>
                {city.hasServices && <span className="muted"> ({city.count})</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="region-map-box">
        <div className="map-controls">
          <button
            type="button"
            className="map-ctrl-btn"
            aria-label="Zoom in"
            onClick={() => applyZoom(zoom * 1.35)}
            disabled={zoom >= MAX_ZOOM}
          >
            +
          </button>
          <button
            type="button"
            className="map-ctrl-btn"
            aria-label="Zoom out"
            onClick={() => applyZoom(zoom / 1.35)}
            disabled={zoom <= MIN_ZOOM}
          >
            −
          </button>
          <button
            type="button"
            className="map-ctrl-btn"
            aria-label="Reset map"
            onClick={resetView}
            disabled={zoom === 1 && pan.x === -PAD && pan.y === -PAD}
          >
            ↺
          </button>
        </div>

        <svg
          ref={svgRef}
          viewBox={`${pan.x.toFixed(2)} ${pan.y.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`}
          overflow="visible"
          className="region-map-svg"
          role="img"
          aria-label="Ethiopia service regions map"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
        >
          <defs>
            <filter id="ethiopia-shadow" x="-8%" y="-8%" width="116%" height="116%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0e3b3a" floodOpacity="0.14" />
            </filter>
          </defs>
          <path
            d={ETHIOPIA_PATH}
            className="map-land"
            fill="#e4ede9"
            stroke="#8ea49c"
            strokeWidth={2 / zoom}
            strokeLinejoin="round"
            filter="url(#ethiopia-shadow)"
          />

          {/* Non-service city dots (drawn underneath labels and service pins) */}
          {dotCities.map(city => {
            const active = normalizeCityKey(selectedRegion) === city.key;
            return (
              <g
                key={city.name}
                transform={`translate(${city.x}, ${city.y})`}
                className="map-city-dot"
                role="button"
                tabIndex={0}
                aria-label={`Select ${city.name}`}
                aria-pressed={active}
                onClick={() => onSelectRegion(active ? '' : city.name)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRegion(active ? '' : city.name);
                  }
                }}
              >
                <circle r={14 / zoom} fill="transparent" />
                <circle
                  r={(active ? 4.5 : 3) / zoom}
                  fill={active ? '#b4233f' : '#7d928b'}
                />
              </g>
            );
          })}

          {/* Labels with collision check & paint-order halo */}
          {placedLabels.map(city => {
            const active = normalizeCityKey(selectedRegion) === city.key;
            const isLeft = city.labelSide === 'left';
            const offset = 16 / zoom;
            return (
              <text
                key={`${city.name}-label`}
                x={isLeft ? city.x - offset : city.x + offset}
                y={city.y + 4 / zoom}
                textAnchor={isLeft ? 'end' : 'start'}
                fill="#17231f"
                fontSize={12 / zoom}
                fontWeight={active || city.hasServices ? '700' : '600'}
                stroke="#ffffff"
                strokeWidth={4 / zoom}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {city.name}
              </text>
            );
          })}

          {/* Service pins drawn on top of dots and labels */}
          {serviceCities.map(city => {
            const active = normalizeCityKey(selectedRegion) === city.key;
            const targetKey = city.regionKey ?? city.name;
            return (
              <g
                key={city.name}
                transform={`translate(${city.x}, ${city.y})`}
                className={`map-pin${active ? ' active' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`Filter by ${city.name} (${city.count})`}
                aria-pressed={active}
                onClick={() => onSelectRegion(active ? '' : targetKey)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRegion(active ? '' : targetKey);
                  }
                }}
              >
                <circle r={14 / zoom} fill="transparent" />
                <circle
                  r={(active ? 12 : 10) / zoom}
                  fill={active ? '#b4233f' : '#0e3b3a'}
                  stroke="#ffffff"
                  strokeWidth={2 / zoom}
                />
                <text
                  y={3.5 / zoom}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={10 / zoom}
                  fontWeight="700"
                >
                  {city.count}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>
        Approximate locations.
      </p>
    </div>
  );
}
