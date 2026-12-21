export type LocationStatus = "ok" | "denied" | "unavailable" | "timeout" | "unsupported";

export type CheckInLocation = {
  status: LocationStatus;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
};

/** Asks the phone for its GPS position. Never throws: a failure is returned as a status. */
export function getLocation(timeoutMs = 15_000): Promise<CheckInLocation> {
  const none = (status: LocationStatus): CheckInLocation => ({
    status,
    lat: null,
    lng: null,
    accuracy: null,
  });
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve(none("unsupported"));
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          status: "ok",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      (err) =>
        resolve(
          none(
            err.code === err.PERMISSION_DENIED
              ? "denied"
              : err.code === err.TIMEOUT
                ? "timeout"
                : "unavailable",
          ),
        ),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    );
  });
}

export const locationText: Record<Exclude<LocationStatus, "ok">, string> = {
  denied: "Location not available: permission was blocked",
  unavailable: "Location not available: the phone could not find it",
  timeout: "Location not available: it took too long",
  unsupported: "Location not available: this browser can't share it",
};

export const mapLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;
