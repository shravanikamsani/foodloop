import React, { useEffect, useState } from "react";
import api from "../api/axios";
import { getSocket } from "../api/socket";
import { useAuth } from "../context/AuthContext";
import DonationCard from "../components/DonationCard";
import RoleBanner from "../components/RoleBanner";
import QRScannerModal from "../components/QRScannerModal";
import DonationQRModal from "../components/DonationQRModal";

const NGODashboard = () => {
  const { user, setUser } = useAuth();
  const [nearby, setNearby] = useState([]);
  const [mine, setMine] = useState([]);
  const [transportationCharges, setTransportationCharges] = useState({});
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [updatingLocation, setUpdatingLocation] = useState(false);

  // QR Modal and Scanner state
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [qrModalDonation, setQrModalDonation] = useState(null);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);

  // Food Request State
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestForm, setRequestForm] = useState({
    requestedMeals: 50,
    targetArea: user?.location?.address || "City Center, Surat",
    foodCategory: "Veg",
    mealType: "Cooked Meals",
    urgency: "normal",
    neededByDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    notes: "",
  });
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState("");

  const refreshLocation = () => {
    setError("");

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    setUpdatingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const response = await api.put("/auth/me", {
            lat: coords.latitude,
            lng: coords.longitude,
          });
          setUser(response.data.user);
          await load();
        } catch (err) {
          setError(
            err.response?.data?.message ||
              "Could not update your location"
          );
        } finally {
          setUpdatingLocation(false);
        }
      },
      () => {
        setUpdatingLocation(false);
        setError(
          "Location permission is required to find nearby donations."
        );
      }
    );
  };

  const load = async () => {
    setError("");

    // Load nearby donations independently
    try {
      const n = await api.get("/donations/nearby");
      setNearby(n.data?.donations || []);
    } catch (err) {
      console.error("Nearby donations error:", err);
      setNearby([]);
      setError(
        err.response?.data?.message ||
          "Failed to load nearby donations"
      );
    }

    // Load claimed donations independently
    try {
      const m = await api.get("/donations/mine");
      setMine(m.data?.donations || []);
    } catch (err) {
      console.error("My donations error:", err);
      setMine([]);
    }

  };

  useEffect(() => {
    load();

    const socket = getSocket();

    socket.on("notification", (n) => {
      if (n.type === "new_donation_nearby") {
        setToast(n.message);
        load();
      }
    });

    return () => {
      socket.off("notification");
    };
  }, []);

  const accept = async (id) => {
    setError("");
    try {
      await api.put(`/donations/${id}/accept`);
      await load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to accept donation"
      );
    }
  };

  const postTransportationOffer = async (id) => {
    const chargeInput = transportationCharges[id] ?? "0";
    const transportationCharge = Number(chargeInput);
    if (
      String(chargeInput).trim() === "" ||
      !Number.isFinite(transportationCharge) ||
      transportationCharge < 0
    ) {
      setError("Enter a valid transportation charge");
      return;
    }

    setError("");
    try {
      await api.put(
        `/donations/${id}/offer-transportation`,
        { transportationCharge }
      );
      setToast("Transportation offer posted. Any verified volunteer can accept it.");
      await load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to post transportation offer"
      );
    }
  };

  const confirmReceipt = async (id) => {
    setError("");
    try {
      await api.put(`/donations/${id}/confirm-receipt`);
      await load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to confirm donation receipt"
      );
    }
  };

  const handleCreateFoodRequest = async (e) => {
    e.preventDefault();
    setRequestBusy(true);
    setRequestSuccess("");
    setError("");
    try {
      await api.post("/prediction/requests", requestForm);
      setRequestSuccess("Food request registered! This demand is now included in the food demand forecast.");
      setShowRequestForm(false);
      setTimeout(() => setRequestSuccess(""), 6000);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit food request");
    } finally {
      setRequestBusy(false);
    }
  };

  const acceptedNeedingVolunteer = mine.filter(
    (d) => d.status === "accepted"
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Role Banner with Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <RoleBanner
          role="ngo"
          icon="🏢"
          title="NGO Dashboard"
          caption="Connecting surplus to the people who need it most."
        />

        <div className="flex items-center gap-2.5 shrink-0 self-start md:self-center">
          <button
            onClick={() => setIsScannerOpen(true)}
            className="btn-primary flex items-center gap-2 !py-2.5 !px-4 text-sm shadow-md"
          >
            <span>📷</span> Scan QR Code
          </button>
          <button
            onClick={() => setShowRequestForm(!showRequestForm)}
            className="btn-secondary flex items-center gap-2 !py-2.5 !px-4 text-sm"
          >
            <span>📝</span> Request Food
          </button>
        </div>
      </div>

      {toast && (
        <div className="bg-blue-50 text-blue-700 text-sm p-3 rounded-xl mb-4 border border-blue-200">
          🔔 {toast}
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 text-sm p-3 rounded-xl mb-4 border border-red-200">
          {error}
        </div>
      )}

      {requestSuccess && (
        <div className="bg-emerald-50 text-emerald-800 text-sm p-3.5 rounded-xl border border-emerald-200 flex items-center gap-2">
          <span>✨</span> {requestSuccess}
        </div>
      )}

      {/* FOOD REQUEST MODAL / FORM ACCORDION */}
      {showRequestForm && (
        <div className="card-premium p-6 border-2 border-brand-200 bg-emerald-50/20 animate-in fade-in duration-150">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-gray-900 text-base">Submit Community Food Demand Request</h3>
              <p className="text-xs text-gray-500">
                Register anticipated meal requirements so food hosts and prediction algorithms can fulfill your needs.
              </p>
            </div>
            <button
              onClick={() => setShowRequestForm(false)}
              className="text-gray-400 hover:text-gray-600 text-lg"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleCreateFoodRequest} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">Target Area / Locality</label>
              <input
                type="text"
                required
                value={requestForm.targetArea}
                onChange={(e) => setRequestForm({ ...requestForm, targetArea: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                placeholder="e.g. Adajan, Surat"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Meals Needed (Packets / Plates)</label>
              <input
                type="number"
                min="5"
                required
                value={requestForm.requestedMeals}
                onChange={(e) => setRequestForm({ ...requestForm, requestedMeals: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Food Category Preference</label>
              <select
                value={requestForm.foodCategory}
                onChange={(e) => setRequestForm({ ...requestForm, foodCategory: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
              >
                <option value="Veg">Vegetarian</option>
                <option value="Non-Veg">Non-Veg</option>
                <option value="Any">Any Safe Food</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Needed By Date</label>
              <input
                type="date"
                required
                value={requestForm.neededByDate}
                onChange={(e) => setRequestForm({ ...requestForm, neededByDate: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
              />
            </div>

            <div>
              <label className="font-semibold text-gray-700 block mb-1">Urgency</label>
              <select
                value={requestForm.urgency}
                onChange={(e) => setRequestForm({ ...requestForm, urgency: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
              >
                <option value="normal">Normal</option>
                <option value="high">High Urgency</option>
                <option value="critical">Critical / Emergency</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={requestBusy}
                className="btn-primary w-full !py-2.5 text-xs shadow-xs"
              >
                {requestBusy ? "Registering..." : "Submit Demand Request"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Nearby Donations */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Nearby pending donations ({nearby.length})
          </h2>
          <button
            type="button"
            onClick={refreshLocation}
            disabled={updatingLocation}
            className="text-xs text-brand-700 hover:underline font-medium"
          >
            {updatingLocation ? "Updating GPS..." : "📍 Refresh my location"}
          </button>
        </div>

        {nearby.length === 0 ? (
          <div className="card-premium p-6 text-sm text-gray-500">
            <p>No pending donations were found within the configured matching radius of your saved location.</p>
            <p className="mt-1 text-xs text-gray-400">
              {user?.location?.coordinates?.length === 2
                ? "If you are in a different place, refresh your location and try again."
                : "Set your current location to find donations near you."}
            </p>
            <button
              type="button"
              onClick={refreshLocation}
              disabled={updatingLocation}
              className="btn-secondary mt-3 !px-3 !py-1.5 text-xs"
            >
              {updatingLocation ? "Updating location..." : "Use my current location"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {nearby.map((d) => (
              <DonationCard
                key={d._id}
                donation={d}
                onViewQR={(donation) => {
                  setQrModalDonation(donation);
                  setIsQRModalOpen(true);
                }}
              >
                <button
                  onClick={() => accept(d._id)}
                  className="btn-primary !px-3 !py-1.5 text-xs"
                >
                  Accept
                </button>
              </DonationCard>
            ))}
          </div>
        )}
      </section>

      {/* Transportation Offers */}
      {acceptedNeedingVolunteer.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Post transportation offers ({acceptedNeedingVolunteer.length})
          </h2>
          <p className="text-sm text-gray-500 mb-4">
            Set the transportation amount and post the task. Any verified volunteer can accept it; the first to accept gets the assignment.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {acceptedNeedingVolunteer.map((d) => (
              <div
                key={d._id}
                className="card-premium p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="flex-1">
                  <p className="font-medium text-sm text-gray-900">
                    {d.foodType} · {d.quantity}
                  </p>
                  <p className="text-xs text-gray-400">
                    Host: {d.host?.name} · <span className="font-mono">{d.trackingCode}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-2 w-full sm:w-auto">
                  <label className="text-xs text-gray-600">
                    Transportation amount (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={transportationCharges[d._id] ?? "0"}
                      onChange={(e) =>
                        setTransportationCharges({
                          ...transportationCharges,
                          [d._id]: e.target.value,
                        })
                      }
                      className="mt-1 w-full sm:w-36 border border-gray-300 rounded-xl px-2.5 py-1.5 text-xs bg-white"
                      aria-label={`Transportation amount for ${d.foodType}`}
                    />
                  </label>
                  <button
                    onClick={() => postTransportationOffer(d._id)}
                    className="btn-primary !px-3 !py-1.5 text-xs shrink-0"
                  >
                    Post offer
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* My Claimed Donations */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Your claimed donations ({mine.length})
          </h2>
          <button
            onClick={() => setIsScannerOpen(true)}
            className="text-xs text-brand-700 hover:underline font-semibold flex items-center gap-1"
          >
            <span>📷</span> Open QR Scanner
          </button>
        </div>

        {mine.length === 0 ? (
          <div className="card-premium p-6 text-sm text-gray-400 text-center">
            You haven't claimed any donations yet. Browse nearby donations above!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {mine.map((d) => (
              <DonationCard
                key={d._id}
                donation={d}
                onViewQR={(donation) => {
                  setQrModalDonation(donation);
                  setIsQRModalOpen(true);
                }}
              >
                <div className="flex items-center gap-1.5">
                  {["accepted", "assigned", "picked_up"].includes(d.status) && (
                    <button
                      onClick={() => setIsScannerOpen(true)}
                      className="text-xs text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 px-2 py-1 rounded-lg font-semibold transition-colors"
                      title="Verify via QR Code"
                    >
                      📷 Verify
                    </button>
                  )}

                  {d.status === "delivered" && !d.receivedAt && (
                    <button
                      onClick={() => confirmReceipt(d._id)}
                      className="btn-primary !px-3 !py-1.5 text-xs"
                    >
                      Confirm receipt
                    </button>
                  )}
                </div>
              </DonationCard>
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onVerificationSuccess={() => {
          load();
        }}
      />

      <DonationQRModal
        donation={qrModalDonation}
        isOpen={isQRModalOpen}
        onClose={() => {
          setIsQRModalOpen(false);
          setQrModalDonation(null);
        }}
      />
    </div>
  );
};

export default NGODashboard;
