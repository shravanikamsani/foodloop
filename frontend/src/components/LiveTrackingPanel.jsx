import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { getSocket } from "../api/socket";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const ROUTING_URL = "https://router.project-osrm.org/route/v1/driving";
const STALE_AFTER_MS = 2 * 60 * 1000;

const validPoint = (coordinates) =>
  Array.isArray(coordinates) &&
  coordinates.length === 2 &&
  Number.isFinite(Number(coordinates[0])) &&
  Number.isFinite(Number(coordinates[1])) &&
  !(Number(coordinates[0]) === 0 && Number(coordinates[1]) === 0);

const toLatLng = (coordinates) =>
  validPoint(coordinates)
    ? [Number(coordinates[1]), Number(coordinates[0])]
    : null;

const FitMap = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0], 13);
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [24, 24] });
    }
  }, [map, points]);

  return null;
};

const LiveTrackingPanel = ({ donation }) => {
  const [volunteerLocation, setVolunteerLocation] = useState(
    donation.volunteerLocation || null
  );
  const [status, setStatus] = useState(donation.status);
  const [route, setRoute] = useState(null);
  const [routeError, setRouteError] = useState("");

  const volunteerPoint = toLatLng(volunteerLocation?.coordinates);
  const pickupPoint = toLatLng(donation.location?.coordinates);
  const destinationPoint = toLatLng(donation.ngo?.location?.coordinates);
  const destination =
    status === "picked_up" ? destinationPoint : pickupPoint;

  useEffect(() => {
    setVolunteerLocation(donation.volunteerLocation || null);
    setStatus(donation.status);
  }, [donation]);

  useEffect(() => {
    const socket = getSocket();
    const onSnapshot = (snapshot) => {
      if (snapshot.donationId !== donation._id) return;
      setStatus(snapshot.status);
      if (snapshot.volunteerLocation) {
        setVolunteerLocation(snapshot.volunteerLocation);
      }
    };
    const onLocation = (location) => {
      if (location.donationId !== donation._id) return;
      setStatus(location.status || donation.status);
      setVolunteerLocation(location);
    };
    const onStatus = (next) => {
      if (next.donationId === donation._id) setStatus(next.status);
    };
    const onStopped = (next) => {
      if (next.donationId === donation._id) setStatus(next.status);
    };

    socket.on("tracking_snapshot", onSnapshot);
    socket.on("volunteer_location", onLocation);
    socket.on("tracking_status", onStatus);
    socket.on("tracking_stopped", onStopped);
    const watch = () => socket.emit("watch_donation", donation._id);
    socket.on("connect", watch);
    watch();

    return () => {
      socket.emit("unwatch_donation", donation._id);
      socket.off("connect", watch);
      socket.off("tracking_snapshot", onSnapshot);
      socket.off("volunteer_location", onLocation);
      socket.off("tracking_status", onStatus);
      socket.off("tracking_stopped", onStopped);
    };
  }, [donation._id, donation.status]);

  useEffect(() => {
    let cancelled = false;

    if (!volunteerPoint || !destination || !["assigned", "picked_up"].includes(status)) {
      setRoute(null);
      setRouteError("");
      return undefined;
    }

    const timer = setTimeout(async () => {
      try {
        setRouteError("");
        const from = `${volunteerPoint[1]},${volunteerPoint[0]}`;
        const to = `${destination[1]},${destination[0]}`;
        const response = await fetch(
          `${ROUTING_URL}/${from};${to}?overview=full&geometries=geojson`
        );
        if (!response.ok) throw new Error("Routing service unavailable");
        const data = await response.json();
        const result = data.routes?.[0];
        if (!result) throw new Error("No route found");
        if (!cancelled) {
          setRoute({
            durationMinutes: Math.max(1, Math.round(result.duration / 60)),
            distanceKm: (result.distance / 1000).toFixed(1),
            geometry: result.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
          });
        }
      } catch {
        if (!cancelled) {
          setRoute(null);
          setRouteError("ETA unavailable");
        }
      }
    }, 750);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [destination, status, volunteerPoint]);

  const lastUpdated = volunteerLocation?.updatedAt
    ? new Date(volunteerLocation.updatedAt)
    : null;
  const isStale =
    !lastUpdated || Date.now() - lastUpdated.getTime() > STALE_AFTER_MS;
  const points = useMemo(
    () => [volunteerPoint, pickupPoint, destinationPoint].filter(Boolean),
    [destinationPoint, pickupPoint, volunteerPoint]
  );

  return (
    <div className="mt-4 border-t border-gray-100 pt-4">
      <h4 className="font-semibold text-sm mb-2">Live delivery tracking</h4>
      <div className="text-xs text-gray-600 space-y-1 mb-3">
        <p>Volunteer: {donation.volunteer?.name || "Assigned volunteer"}</p>
        <p>Status: {status.replace("_", " ")}</p>
        <p>
          Destination:{" "}
          {status === "picked_up"
            ? donation.ngo?.location?.address || "NGO delivery location"
            : donation.location?.address || "Host pickup location"}
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden h-64">
        {points.length ? (
          <MapContainer
            center={points[0]}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitMap points={points} />
            {pickupPoint && (
              <Marker position={pickupPoint}>
                <Popup>Host pickup location</Popup>
              </Marker>
            )}
            {destinationPoint && status === "picked_up" && (
              <Marker position={destinationPoint}>
                <Popup>NGO delivery location</Popup>
              </Marker>
            )}
            {volunteerPoint && (
              <Marker position={volunteerPoint}>
                <Popup>Volunteer current location</Popup>
              </Marker>
            )}
            {route?.geometry && (
              <Polyline positions={route.geometry} pathOptions={{ color: "#16a34a" }} />
            )}
          </MapContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-sm text-gray-400">
            Waiting for the first location update...
          </div>
        )}
      </div>

      {volunteerPoint && !isStale && route && (
        <p className="text-sm text-brand-700 mt-2">
          Volunteer is approximately {route.durationMinutes} minutes away
          ({route.distanceKm} km).
        </p>
      )}
      {volunteerPoint && isStale && (
        <p className="text-sm text-amber-700 mt-2">
          Location is stale. Waiting for a recent volunteer update.
        </p>
      )}
      {!volunteerPoint && (
        <p className="text-sm text-gray-500 mt-2">
          Waiting for the volunteer to enable location sharing...
        </p>
      )}
      {routeError && <p className="text-sm text-gray-500 mt-1">{routeError}</p>}
      {lastUpdated && (
        <p className="text-xs text-gray-400 mt-1">
          Last update: {lastUpdated.toLocaleTimeString()}
        </p>
      )}
    </div>
  );
};

export default LiveTrackingPanel;
