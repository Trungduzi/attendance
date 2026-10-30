import { haversineMeters } from "@/lib/haversine";

export interface GeolocationBadgeProps {
  lat: number | null;
  lng: number | null;
  accuracy?: number | null;
  roomLat?: number | null;
  roomLng?: number | null;
  radiusM?: number | null;
  isMock?: boolean;
}

export function GeolocationBadge({ lat, lng, accuracy, roomLat, roomLng, radiusM, isMock }: GeolocationBadgeProps) {
  if (lat == null || lng == null) {
    return <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">Chưa có GPS</span>;
  }
  if (isMock) {
    return <span className="inline-flex items-center rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700">Phát hiện mock location</span>;
  }
  let distance: number | null = null;
  let inside: boolean | null = null;
  if (roomLat != null && roomLng != null && radiusM != null) {
    distance = haversineMeters(lat, lng, roomLat, roomLng);
    inside = distance <= radiusM;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className={`inline-flex items-center rounded-full px-3 py-1 font-medium ${inside == null ? "bg-blue-100 text-blue-700" : inside ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
        {inside == null ? "Đã có GPS" : inside ? "Trong khu vực" : "Ngoài khu vực"}
      </span>
      {distance != null && <span className="text-muted-foreground">Cách {distance.toFixed(0)}m / {radiusM}m</span>}
      {accuracy != null && <span className="text-muted-foreground">Sai số ±{accuracy.toFixed(0)}m</span>}
      <span className="text-muted-foreground">
        {lat.toFixed(6)}, {lng.toFixed(6)}
      </span>
    </div>
  );
}
