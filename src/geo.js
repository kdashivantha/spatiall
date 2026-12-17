const EARTH_RADIUS = 6371008.8;
const RAD = Math.PI / 180;

/** Distance in metres and bearing in degrees from one [lon, lat] to another */
export function measure([lon1, lat1], [lon2, lat2]) {
  const p1 = lat1 * RAD;
  const p2 = lat2 * RAD;
  const dLon = (lon2 - lon1) * RAD;
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  const y = Math.sin(dLon) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
  return {
    distance: 2 * EARTH_RADIUS * Math.asin(Math.sqrt(a)),
    bearing: (Math.atan2(y, x) / RAD + 360) % 360,
  };
}

export const formatShift = ({ distance, bearing }) =>
  distance < 0.0005 ? '0.000 m' : `${distance.toFixed(3)} m @ ${bearing.toFixed(1)}°`;

export const formatLonLat = ([lon, lat]) => `${lon.toFixed(9)}, ${lat.toFixed(9)}`;
