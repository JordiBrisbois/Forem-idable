import { db, ensureDatabase } from "@/lib/server/db";
import { queryOverpass, SCOUT_CATEGORIES, type OverpassElement } from "@/lib/server/scoutOverpass";

const OSM_API = "https://api.openstreetmap.org/api/0.6";

interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function categoryFor(tags: Record<string, string>): string {
  for (const [key, label] of Object.entries(SCOUT_CATEGORIES)) {
    const [tagKey, tagValue] = key.split("=");
    if (tags[tagKey] === tagValue) return label;
  }
  return tags.office ?? tags.amenity ?? tags.shop ?? "?";
}

function addressFor(tags: Record<string, string>): string {
  return ["addr:street", "addr:housenumber", "addr:postcode", "addr:city"]
    .map((key) => tags[key])
    .filter(Boolean)
    .join(" ");
}

async function fetchElement(type: OsmElement["type"], id: number): Promise<OsmElement | null> {
  try {
    const response = await fetch(`${OSM_API}/${type}/${id}.json`, {
      headers: { "User-Agent": "Forem-idable/1.0 (Scout freshness)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { elements?: OsmElement[] };
    return data.elements?.[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Refreshes a global company's OSM profile (name, address, phone, website).
 *
 * OSM ids are not typed in Scout, so node → way → relation is tried. Contacts
 * are intentionally not scraped here: email enrichment stays an explicit,
 * rate-limited action.
 */
export async function refreshCompanyFromOsm(osmId: number): Promise<boolean> {
  await ensureDatabase();

  let element: OsmElement | OverpassElement | null =
    (await fetchElement("node", osmId)) ??
    (await fetchElement("way", osmId)) ??
    (await fetchElement("relation", osmId));

  if (!element?.tags?.name) {
    // OSM API can be slow or block datacenter IPs; Overpass is already our POI
    // provider and resolves node/way/relation ids in one request.
    const elements = await queryOverpass(
      `[out:json][timeout:25];(node(id:${osmId});way(id:${osmId});relation(id:${osmId}););out center;`,
    );
    element = elements.find((candidate) => candidate.tags?.name) ?? null;
  }

  if (!element?.tags?.name) return false;

  const tags = element.tags;
  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;

  await db.query(
    `UPDATE scout_companies SET
       name = $1,
       type = $2,
       website = COALESCE($3, website),
       phone = COALESCE($4, phone),
       address = COALESCE($5, address),
       lat = COALESCE($6, lat),
       lon = COALESCE($7, lon),
       town = COALESCE($8, town),
       last_seen_at = NOW(),
       updated_at = NOW()
     WHERE osm_id = $9`,
    [
      tags.name,
      categoryFor(tags),
      tags.website ?? tags["contact:website"] ?? null,
      tags.phone ?? tags["contact:phone"] ?? null,
      addressFor(tags) || null,
      lat !== undefined ? String(lat) : null,
      lon !== undefined ? String(lon) : null,
      tags["addr:city"] ?? null,
      osmId,
    ],
  );

  await db.query(
    `UPDATE scout_results r SET
       name = c.name,
       type = c.type,
       website = c.website,
       phone = c.phone,
       address = c.address,
       lat = c.lat,
       lon = c.lon,
       town = c.town
     FROM scout_companies c
     WHERE r.company_id = c.id AND c.osm_id = $1`,
    [osmId],
  );

  return true;
}
