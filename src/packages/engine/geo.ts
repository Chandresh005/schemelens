export interface PartnerRecord {
  id: string;
  name: string;
  type: "SCA" | "BANK" | "NBFC";
  state: string;
  district: string;
  address: string;
  phone: string;
  email: string;
  lat: number;
  lng: number;
  schemeSlugs: string[];
  sourceUrl: string;
  lastVerified: string;
  verified: boolean;
  workingHours: string;
}

export interface PartnerWithDistance extends PartnerRecord {
  distanceKm: number | null;
}

const EARTH_RADIUS_KM = 6371.0088; // Exact SchemeLens v3.2 TRD §10 constant

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * SchemeLens v3.2 Haversine Geolocation Formula (TRD §10)
 * R = 6371.0088 km. Computed purely in-browser; user coordinates never leave the device.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function filterAndSortPartners(
  partners: PartnerRecord[],
  filters: {
    state?: string;
    district?: string;
    schemeSlug?: string;
    searchQuery?: string;
    userLocation?: { lat: number; lng: number } | null;
  }
): PartnerWithDistance[] {
  const q = (filters.searchQuery || "").trim().toLowerCase();

  const filtered = partners.filter((p) => {
    if (filters.state && filters.state !== "All" && p.state !== filters.state) return false;
    if (filters.district && filters.district !== "All" && p.district !== filters.district)
      return false;
    if (
      filters.schemeSlug &&
      filters.schemeSlug !== "All" &&
      !p.schemeSlugs.includes(filters.schemeSlug)
    )
      return false;
    if (q) {
      const hay = `${p.name} ${p.district} ${p.state} ${p.type} ${p.address}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const withDistance: PartnerWithDistance[] = filtered.map((p) => ({
    ...p,
    distanceKm:
      filters.userLocation &&
      Number.isFinite(filters.userLocation.lat) &&
      Number.isFinite(filters.userLocation.lng)
        ? calculateHaversineDistanceKm(
            filters.userLocation.lat,
            filters.userLocation.lng,
            p.lat,
            p.lng
          )
        : null,
  }));

  if (filters.userLocation) {
    withDistance.sort((a, b) => (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999));
  }

  return withDistance;
}
