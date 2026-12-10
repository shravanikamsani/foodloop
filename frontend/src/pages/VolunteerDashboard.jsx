import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import api from "../api/axios";
import DonationCard from "../components/DonationCard";
import RoleBanner from "../components/RoleBanner";
import QRScannerModal from "../components/QRScannerModal";
import DonationQRModal from "../components/DonationQRModal";

const VolunteerDashboard = () => {
  const [assignments, setAssignments] = useState([]);
  const [transportOffers, setTransportOffers] = useState([]);
  const [otpInput, setOtpInput] = useState({});
  const [confirmedAssignments, setConfirmedAssignments] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sharingIds, setSharingIds] = useState({});
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [qrModalDonation, setQrModalDonation] = useState(null);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);

  const watchRef =
    useRef(null);
  const assignmentsRef = useRef([]);
  const sharingIdsRef = useRef({});
  const lastSentRef = useRef({});

  const load = async () => {
    const [res, offersRes] = await Promise.all([
      api.get("/donations/mine"),
      api.get("/donations/volunteers/offers"),
    ]);

    const donations = res.data.donations || [];

    setAssignments(
      donations
    );
    setTransportOffers(offersRes.data.donations || []);
    assignmentsRef.current = donations;
    const activeIds = donations
      .filter((d) => ["assigned", "picked_up"].includes(d.status))
      .map((d) => d._id);
    const nextSharing = Object.fromEntries(
      Object.entries(sharingIdsRef.current).filter(([id]) =>
        activeIds.includes(id)
      )
    );
    sharingIdsRef.current = nextSharing;
    setSharingIds(nextSharing);
    if (
      watchRef.current !== null &&
      Object.keys(nextSharing).length === 0
    ) {
      navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
    }

    return donations;
  };

  useEffect(() => {
    load();

    return () => {
      if (
        watchRef.current
      ) {
        navigator.geolocation.clearWatch(
          watchRef.current
        );
      }
    };
  }, []);

  const stopLocationSharing = (id) => {
    const next = { ...sharingIdsRef.current };
    delete next[id];
    sharingIdsRef.current = next;
    setSharingIds(next);
  };

  const startLocationSharing = (id) => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    if (watchRef.current === null) {
      watchRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const now = Date.now();
          assignmentsRef.current
            .filter(
              (d) =>
                sharingIdsRef.current[d._id] &&
                ["assigned", "picked_up"].includes(d.status)
            )
            .forEach((d) => {
              if (
                lastSentRef.current[d._id] &&
                now - lastSentRef.current[d._id] < 5000
              ) {
                return;
              }

              lastSentRef.current[d._id] = now;
              api.put(`/donations/${d._id}/location`, {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              }).catch((err) => {
                setError(
                  err.response?.data?.message ||
                    "Could not share your current location"
                );
              });
            });
        },
        () => {
          if (watchRef.current !== null) {
            navigator.geolocation.clearWatch(watchRef.current);
            watchRef.current = null;
          }
          setError("Location permission is required for live tracking.");
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
      );
    }

    const next = { ...sharingIdsRef.current, [id]: true };
    sharingIdsRef.current = next;
    setSharingIds(next);
    setError("");
  };

  // ==================================================
  // VOLUNTEER CONFIRMS ASSIGNMENT
  // HOST GETS OTP
  // ==================================================
  const confirmAssignment =
    async (id) => {
      setError("");
      setMessage("");

      try {
        await api.put(
          `/donations/${id}/confirm-assignment`
        );

        setConfirmedAssignments(
          (prev) => ({
            ...prev,
            [id]: true,
          })
        );

        setMessage(
          "Assignment confirmed! Pickup OTP has been sent to the host."
        );

        await load();
      } catch (err) {
        setError(
          err.response?.data
            ?.message ||
            "Failed to confirm assignment"
        );
      }
    };

  // ==================================================
  // VOLUNTEER ENTERS OTP
  // ==================================================
  const verifyPickup =
    async (id) => {
      setError("");
      setMessage("");

      const otp =
        otpInput[id];

      if (!otp) {
        return setError(
          "Ask the host for the pickup OTP"
        );
      }

      try {
        await api.put(
          `/donations/${id}/verify-pickup`,
          {
            otp,
          }
        );

        setMessage(
          "Pickup verified! Food is now on the way to the NGO."
        );

        await load();
      } catch (err) {
        setError(
          err.response?.data
            ?.message ||
            "Invalid OTP"
        );
      }
    };

  // ==================================================
  // VOLUNTEER DELIVERS FOOD
  // ==================================================
  const deliver =
    async (id) => {
      setError("");
      setMessage("");

      try {
        await api.put(
          `/donations/${id}/deliver`
        );

        setMessage(
          "Donation delivered successfully! Host has been notified."
        );

        await load();
      } catch (err) {
        try {
          const donations =
            await load();

          const currentDonation =
            donations.find(
              (d) =>
                d._id === id
            );

          if (
            currentDonation?.status ===
            "delivered"
          ) {
            setError("");

            setMessage(
              "Donation delivered successfully! Host has been notified."
            );

            return;
          }
        } catch (
          refreshError
        ) {
          // Ignore refresh error
        }

        setError(
          err.response?.data
            ?.message ||
            "Failed to mark delivered"
        );
      }
    };

  const acceptTransportOffer = async (id) => {
    setError("");
    setMessage("");
    try {
      const response = await api.put(
        `/donations/${id}/accept-transport-offer`
      );
      setConfirmedAssignments((prev) => ({ ...prev, [id]: true }));
      setMessage(response.data.message);
      await load();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not accept this transportation offer"
      );
      await load();
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <RoleBanner
          role="volunteer"
          icon="🚴"
          title="Volunteer dashboard"
          caption="Every ride carries a little more hope."
        />
        <button
          onClick={() => setIsScannerOpen(true)}
          className="btn-primary flex items-center gap-2 !py-2.5 !px-4 text-sm shrink-0 self-start sm:self-center shadow-md"
        >
          <span>📷</span> Scan QR Code
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 text-sm p-3 rounded-md mb-4">
          {error}
        </div>
      )}

      {message && (
        <div className="bg-green-50 text-green-700 text-sm p-3 rounded-md mb-4">
          {message}
        </div>
      )}

      <section className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Available transportation offers ({transportOffers.length})
          </h2>
          <button
            type="button"
            onClick={() => load().catch((err) => setError(
              err.response?.data?.message || "Failed to refresh tasks"
            ))}
            className="text-xs text-brand-700 hover:underline font-semibold"
          >
            Refresh offers
          </button>
        </div>
        {transportOffers.length === 0 ? (
          <p className="text-gray-500 text-sm">
            No open transportation offers right now. Check back later.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {transportOffers.map((d) => (
              <DonationCard key={d._id} donation={d}>
                <div className="w-full space-y-2">
                  <p className="text-sm font-semibold text-green-800">
                    Transportation amount: ₹{Number(d.transportationCharge || 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs text-gray-500">
                    Offered by {d.ngo?.ngoDetails?.orgName || d.ngo?.name || "NGO"}
                    {d.location?.address ? ` · Pickup: ${d.location.address}` : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => acceptTransportOffer(d._id)}
                    className="btn-primary !px-3 !py-2 text-xs w-full"
                  >
                    Accept this task
                  </button>
                </div>
              </DonationCard>
            ))}
          </div>
        )}
      </section>

      {assignments.length === 0 ? (
        <p className="text-gray-500 text-sm">
          No active assignments yet. Accept an open offer above when one suits you.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

          {assignments.map(
            (d) => (
              <DonationCard
                key={d._id}
                donation={d}
                onViewQR={(donation) => {
                  setQrModalDonation(donation);
                  setIsQRModalOpen(true);
                }}
              >

                {/* =====================================
                    ASSIGNED
                    ===================================== */}
                {d.status ===
                  "assigned" && (
                  <div className="space-y-3">

                    {/* Assignment details */}
                    <div className="bg-green-50 border border-green-200 rounded-md p-3 text-sm">

                      <p className="font-semibold text-green-800 mb-2">
                        Food Pickup & Delivery
                      </p>

                      <p>
                        <b>Pickup:</b>{" "}
                        {d.location?.address ||
                          "Host pickup location"}
                      </p>

                      <p>
                        <b>Food:</b>{" "}
                        {d.foodType}
                      </p>

                      <p>
                        <b>Quantity:</b>{" "}
                        {d.quantity}
                      </p>

                      <p>
                        <b>Transportation allowance:</b>{" "}
                        ₹{Number(d.transportationCharge || 0).toLocaleString("en-IN")}
                      </p>

                      <p className="mt-2">
                        <b>Deliver to:</b>{" "}
                        {d.ngo?.ngoDetails
                          ?.orgName ||
                          d.ngo?.name ||
                          "Assigned NGO"}
                      </p>

                    </div>

                    {/* QR Code Verification Button */}
                    <button
                      onClick={() => setIsScannerOpen(true)}
                      className="btn-primary !px-3 !py-2 text-xs w-full flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <span>📷</span> Scan Host QR to Verify Pickup
                    </button>

                    {/* Location Sharing */}
                    <button
                      onClick={() =>
                        sharingIds[d._id]
                          ? stopLocationSharing(d._id)
                          : startLocationSharing(d._id)
                      }
                      className="btn-secondary !px-3 !py-1.5 text-xs w-full"
                    >
                      {sharingIds[d._id]
                        ? "Stop location sharing"
                        : "Enable location sharing"}
                    </button>

                    {!d.assignmentConfirmed && !confirmedAssignments[d._id] && (
                      <button
                        onClick={() =>
                          confirmAssignment(
                            d._id
                          )
                        }
                        className="text-xs text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 py-1.5 rounded-lg w-full font-medium"
                      >
                        Confirm Assignment (OTP Fallback)
                      </button>
                    )}

                    {/* OTP fallback */}
                    {(d.assignmentConfirmed || confirmedAssignments[d._id]) && (
                      <div className="flex items-center gap-2">

                        <input
                          placeholder="OTP"
                          className="w-20 border border-gray-300 rounded-md px-2 py-1 text-xs"
                          value={
                            otpInput[
                              d._id
                            ] || ""
                          }
                          onChange={(
                            e
                          ) =>
                            setOtpInput(
                              {
                                ...otpInput,
                                [d._id]:
                                  e.target.value,
                              }
                            )
                          }
                        />

                        <button
                          onClick={() =>
                            verifyPickup(
                              d._id
                            )
                          }
                          className="btn-primary !px-3 !py-1 text-xs"
                        >
                          Verify OTP
                        </button>

                      </div>
                    )}

                  </div>
                )}

                {/* =====================================
                    PICKED UP
                    ===================================== */}
                {d.status ===
                  "picked_up" && (
                  <div className="space-y-2">
                    <button
                      onClick={() => setIsScannerOpen(true)}
                      className="btn-primary !px-3 !py-2 text-xs w-full flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <span>📷</span> Scan QR to Verify Delivery
                    </button>

                    <button
                      onClick={() =>
                        sharingIds[d._id]
                          ? stopLocationSharing(d._id)
                          : startLocationSharing(d._id)
                      }
                      className="btn-secondary !px-3 !py-1.5 text-xs w-full"
                    >
                      {sharingIds[d._id]
                        ? "Stop location sharing"
                        : "Enable location sharing"}
                    </button>
                    <button
                      onClick={() =>
                        deliver(
                          d._id
                        )
                      }
                      className="text-xs text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 py-1.5 rounded-lg w-full font-medium"
                    >
                      Mark Delivered (Manual Fallback)
                    </button>
                  </div>
                )}

              </DonationCard>
            )
          )}

        </div>
      )}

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

export default VolunteerDashboard;