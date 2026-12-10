import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import L from "leaflet";
import api from "../api/axios";
import StatusBadge from "../components/StatusBadge";
import LiveTrackingPanel from "../components/LiveTrackingPanel";
import DonationTrackingTimeline from "../components/DonationTrackingTimeline";
import DonationQRModal from "../components/DonationQRModal";
import QRScannerModal from "../components/QRScannerModal";
import { useAuth } from "../context/AuthContext";

// Default Leaflet marker icons workaround
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const steps = ["pending", "accepted", "assigned", "picked_up", "delivered"];

// Feedback panel
const FeedbackPanel = ({ donation }) => {
  const { user } = useAuth();
  const [alreadyGiven, setAlreadyGiven] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const participants = [
    { id: donation.host?._id, name: donation.host?.name, label: "Host" },
    { id: donation.ngo?._id, name: donation.ngo?.name, label: "NGO" },
    { id: donation.volunteer?._id, name: donation.volunteer?.name, label: "Volunteer" },
  ].filter((p) => p.id && p.id !== user?._id);

  useEffect(() => {
    api.get(`/feedback/donation/${donation._id}`).then((res) => {
      setAlreadyGiven(res.data.feedback.map((f) => f.to));
      if (participants.length) setTarget(participants[0].id);
    });
  }, [donation._id]);

  if (!user || participants.length === 0) return null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await api.post("/feedback", { donationId: donation._id, to: target, rating, comment });
      setAlreadyGiven((a) => [...a, target]);
      setMessage("Thanks for the feedback!");
      setComment("");
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to submit feedback");
    } finally {
      setBusy(false);
    }
  };

  const remaining = participants.filter((p) => !alreadyGiven.includes(p.id));
  if (remaining.length === 0) {
    return (
      <div className="card-premium p-5 mt-6 text-sm text-gray-500">
        You've already shared feedback for this donation. Thank you! 🙏
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card-premium p-5 mt-6 space-y-3">
      <h3 className="font-semibold text-gray-900">Leave feedback</h3>
      {message && <p className="text-sm text-brand-700 font-medium">{message}</p>}
      <div>
        <label className="text-xs text-gray-500 block mb-1">About</label>
        <select
          className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          {remaining.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} — {p.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-xs text-gray-500 block mb-1">Rating</label>
        <div className="flex gap-1.5 mt-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} onClick={() => setRating(n)} className="text-2xl transition-transform hover:scale-110">
              {n <= rating ? "⭐" : "☆"}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="text-xs text-gray-500 block mb-1">Comment (optional)</label>
        <textarea
          className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <button disabled={busy} className="btn-primary !py-2 text-sm">
        {busy ? "Submitting..." : "Submit feedback"}
      </button>
    </form>
  );
};

const TrackDonation = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [donation, setDonation] = useState(null);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchDonation = () => {
    api.get(`/donations/${id}`).then((res) => {
      setDonation(res.data.donation);
    });
  };

  useEffect(() => {
    fetchDonation();
  }, [id]);

  if (!donation) return <div className="p-16 text-center text-gray-400">Loading donation details...</div>;

  const stepIndex = steps.indexOf(donation.status);
  const trackingCode = donation.trackingCode || `FR-${donation._id?.slice(-6).toUpperCase()}`;

  const copyTracking = () => {
    navigator.clipboard.writeText(trackingCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadQR = () => {
    if (!donation.qrCodeData) return;
    const a = document.createElement("a");
    a.href = donation.qrCodeData;
    a.download = `QR-Donation-${trackingCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const canScanVerify =
    user &&
    ["ngo", "volunteer", "admin"].includes(user.role) &&
    ["accepted", "assigned", "picked_up"].includes(donation.status);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Title & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold text-gray-900">{donation.foodType}</h1>
            <StatusBadge status={donation.status} />
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Tracking ID:</span>
            <span className="font-mono font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
              {trackingCode}
            </span>
            <button onClick={copyTracking} className="text-gray-400 hover:text-brand-600 transition-colors">
              {copied ? "✓ Copied" : "📋"}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canScanVerify && (
            <button
              onClick={() => setIsScannerOpen(true)}
              className="btn-primary !py-2 !px-4 text-xs flex items-center gap-1.5"
            >
              <span>📷</span> Scan to Verify
            </button>
          )}
          <button
            onClick={() => setIsQRModalOpen(true)}
            className="btn-secondary !py-2 !px-4 text-xs flex items-center gap-1.5"
          >
            <span>📱</span> View QR Code
          </button>
        </div>
      </div>

      {/* Progress tracker */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-xs">
        <h3 className="text-xs font-bold uppercase text-gray-400 tracking-wider mb-4">Delivery Progression</h3>
        <div className="flex items-center">
          {steps.map((s, i) => (
            <React.Fragment key={s}>
              <div className={`flex flex-col items-center ${i <= stepIndex ? "text-brand-700" : "text-gray-300"}`}>
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
                    i <= stepIndex ? "bg-brand-600 border-brand-600 text-white shadow-xs" : "border-gray-300"
                  }`}
                >
                  {i < stepIndex ? "✓" : i + 1}
                </div>
                <span className="text-[11px] mt-1.5 font-medium capitalize">{s.replace("_", " ")}</span>
              </div>
              {i < steps.length - 1 && (
                <div className={`flex-1 h-1 mx-2 rounded-full ${i < stepIndex ? "bg-brand-600" : "bg-gray-200"}`} />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* QR Code & Information Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* QR Code Preview Card */}
        <div className="card-premium p-5 flex flex-col items-center text-center justify-between">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Verification QR Code
          </span>
          {donation.qrCodeData ? (
            <div className="bg-white p-2 rounded-xl border border-gray-200 shadow-xs my-2">
              <img
                src={donation.qrCodeData}
                alt={`QR code for ${trackingCode}`}
                className="w-40 h-40 object-contain cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => setIsQRModalOpen(true)}
                title="Click to view full QR"
              />
            </div>
          ) : (
            <div className="w-40 h-40 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 text-xs">
              Generating QR...
            </div>
          )}
          <div className="w-full space-y-1.5 pt-2">
            <button
              onClick={downloadQR}
              className="btn-primary w-full !py-2 text-xs flex items-center justify-center gap-1.5"
            >
              <span>⬇️</span> Download QR
            </button>
            <button
              onClick={() => setIsQRModalOpen(true)}
              className="btn-secondary w-full !py-1.5 text-xs text-gray-600"
            >
              Enlarge & Print Label
            </button>
          </div>
        </div>

        {/* Donation Details Card */}
        <div className="md:col-span-2 card-premium p-6 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider border-b border-gray-100 pb-2">
              Donation Specifications
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-gray-400 block">Food Type:</span>
                <span className="font-semibold text-gray-800 text-sm">{donation.foodType}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Quantity:</span>
                <span className="font-bold text-brand-700 text-sm">{donation.quantity}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Category:</span>
                <span className="text-gray-700 font-medium">
                  {donation.category} ({donation.foodCategory})
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Expires:</span>
                <span className="text-gray-700 font-medium">
                  {donation.expiresAt ? new Date(donation.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Host:</span>
                <span className="text-gray-800 font-medium">{donation.host?.name || "Host"}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Assigned NGO:</span>
                <span className="text-gray-800 font-medium">
                  {donation.ngo?.ngoDetails?.orgName || donation.ngo?.name || "Not yet accepted"}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Volunteer Carrier:</span>
                <span className="text-gray-800 font-medium">
                  {donation.volunteer?.name || "Not yet assigned"}
                </span>
              </div>
              {donation.location?.address && (
                <div>
                  <span className="text-gray-400 block">Pickup Location:</span>
                  <span className="text-gray-800 truncate block">📍 {donation.location.address}</span>
                </div>
              )}
            </div>
            {donation.description && (
              <p className="text-xs text-gray-500 bg-gray-50 p-2.5 rounded-xl border border-gray-100 mt-2">
                "{donation.description}"
              </p>
            )}
          </div>

          {donation.photoUrl && (
            <div className="mt-4 pt-3 border-t border-gray-100">
              <span className="text-[11px] text-gray-400 block mb-1">Attached Photo:</span>
              <img
                src={donation.photoUrl}
                alt={donation.foodType}
                className="w-full h-36 object-cover rounded-xl border border-gray-200"
              />
            </div>
          )}
        </div>
      </div>

      {/* DETAILED VERIFICATION JOURNEY TIMELINE */}
      <DonationTrackingTimeline
        donation={donation}
        onOpenQR={() => setIsQRModalOpen(true)}
      />

      {/* Live Volunteer Location tracking if active */}
      {["assigned", "picked_up"].includes(donation.status) &&
        donation.volunteer && <LiveTrackingPanel donation={donation} />}

      {/* Feedback panel on delivered */}
      {donation.status === "delivered" && <FeedbackPanel donation={donation} />}

      {/* Modals */}
      <DonationQRModal
        donation={donation}
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
      />

      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onVerificationSuccess={(updated) => {
          setDonation(updated);
          setIsScannerOpen(false);
        }}
      />
    </div>
  );
};

export default TrackDonation;
