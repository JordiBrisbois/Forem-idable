"use client";

import { Circle, CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { ScoutResult } from "../scoutSchemas";

interface ScoutResultsMapProps {
  results: ScoutResult[];
  center: [number, number];
  radiusMeters: number;
}

/** OSM map of the mission results; the list remains the primary view. */
export default function ScoutResultsMap({ results, center, radiusMeters }: ScoutResultsMapProps) {
  const points = results
    .map((result) => {
      const lat = Number(result.lat);
      const lon = Number(result.lon);
      return Number.isFinite(lat) && Number.isFinite(lon) ? { result, lat, lon } : null;
    })
    .filter((point): point is { result: ScoutResult; lat: number; lon: number } => Boolean(point));

  return (
    <div className="relative isolate z-0 overflow-hidden rounded-2xl border border-border/60">
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom={false}
        className="h-[480px] w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Circle
          center={center}
          radius={radiusMeters}
          pathOptions={{ color: "#0f62fe", fillOpacity: 0.05 }}
        />
        {points.map(({ result, lat, lon }) => (
          <CircleMarker
            key={result.id}
            center={[lat, lon]}
            radius={7}
            pathOptions={{ color: "#0f62fe", fillColor: "#0f62fe", fillOpacity: 0.8 }}
          >
            <Popup>
              <strong>{result.name}</strong>
              <br />
              {result.type}
              {result.email ? (
                <>
                  <br />
                  <a href={`mailto:${result.email}`}>{result.email}</a>
                </>
              ) : null}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <p className="border-t border-border/60 px-3 py-2 text-xs text-muted-foreground">
        {points.length} entreprise{points.length > 1 ? "s" : ""} géolocalisée
        {points.length > 1 ? "s" : ""} sur {results.length}. Fonds OpenStreetMap.
      </p>
    </div>
  );
}
