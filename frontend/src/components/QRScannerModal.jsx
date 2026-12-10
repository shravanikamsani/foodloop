import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import api from "../api/axios";

const QRScannerModal = ({ isOpen, onClose, onVerificationSuccess, defaultMode = "camera" }) => {
  const [activeTab, setActiveTab] = useState(defaultMode); // 'camera', 'upload', 'manual'
  const [manualCode, setManualCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameras, setCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState("");

  const [loadingLookup, setLoadingLookup] = useState(false);
  const [scannedDonation, setScannedDonation] = useState(null);
  const [verificationMeta, setVerificationMeta] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [verificationNotes, setVerificationNotes] = useState("");

  const scannerRef = useRef(null);
  const scannerContainerId = "html5-qr-reader";

  // Stop scanner safely
  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch (err) {
        console.warn("Scanner stop error:", err);
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  // Start Camera
  const startCamera = async (cameraId) => {
    setCameraError("");
    await stopScanner();

    try {
      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        setCameraError("No camera detected on this device. Please use Manual Code Entry.");
        return;
      }
      setCameras(devices);

      const targetCameraId =
        cameraId ||
        devices.find((c) => /back|rear|environment/i.test(c.label))?.id ||
        devices[0].id;

      setSelectedCamera(targetCameraId);

      const html5QrCode = new Html5Qrcode(scannerContainerId);
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        targetCameraId,
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        async (decodedText) => {
          console.log("Decoded QR Text:", decodedText);
          await stopScanner();
          handleCodeDetected(decodedText, "qr");
        },
        (errorMessage) => {
          // Ignore frequent scan frame misses
        }
      );

      setScanning(true);
    } catch (err) {
      console.error("Camera start error:", err);
      setCameraError(
        "Camera access blocked or not supported. Please allow camera permissions or enter the Tracking ID manually below."
      );
      setScanning(false);
    }
  };

  // Start or stop camera based on modal state & active tab
  useEffect(() => {
    if (isOpen && activeTab === "camera" && !scannedDonation) {
      // Small timeout to allow container element to render in DOM
      const timer = setTimeout(() => {
        startCamera();
      }, 250);
      return () => clearTimeout(timer);
    } else {
      stopScanner();
    }
    return () => {
      stopScanner();
    };
  }, [isOpen, activeTab, scannedDonation]);

  // Handle scanned/entered code
  const handleCodeDetected = async (rawString, method = "qr") => {
    setActionError("");
    setActionSuccess("");
    setLoadingLookup(true);

    let codeToQuery = rawString.trim();

    // If QR payload is JSON string, parse it
    try {
      if (codeToQuery.startsWith("{") && codeToQuery.endsWith("}")) {
        const parsed = JSON.parse(codeToQuery);
        codeToQuery = parsed.trackingCode || parsed.donationId || parsed.token || codeToQuery;
      }
    } catch (e) {
      // Continue with raw code
    }

    try {
      const res = await api.get(`/qr/lookup/${encodeURIComponent(codeToQuery)}`);
      setScannedDonation(res.data.donation);
      setVerificationMeta(res.data.verificationMeta);
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Failed to look up donation. Verify the code and try again."
      );
    } finally {
      setLoadingLookup(false);
    }
  };

  // File upload scan
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setActionError("");
    setLoadingLookup(true);

    try {
      const html5QrCode = new Html5Qrcode("qr-file-dummy");
      const decodedText = await html5QrCode.scanFile(file, true);
      html5QrCode.clear();
      await handleCodeDetected(decodedText, "qr");
    } catch (err) {
      setActionError("Could not detect a valid Food Loop QR code in the uploaded image.");
      setLoadingLookup(false);
    }
  };

  // Manual lookup
  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleCodeDetected(manualCode.trim(), "manual");
  };

  // Execute Pickup Verification
  const executeVerifyPickup = async () => {
    if (!scannedDonation) return;
    setSubmitting(true);
    setActionError("");
    setActionSuccess("");

    try {
      const res = await api.post("/qr/verify-pickup", {
        donationId: scannedDonation._id,
        code: scannedDonation.trackingCode,
        notes: verificationNotes,
        method: activeTab === "manual" ? "manual" : "qr",
      });

      setActionSuccess(res.data.message || "Pickup verified successfully!");
      setScannedDonation(res.data.donation);
      setVerificationMeta((prev) => ({
        ...prev,
        canVerifyPickup: false,
        canVerifyDelivery: true,
        isPickupDone: true,
        stageStatus: "in_transit_ready_for_delivery",
      }));

      if (onVerificationSuccess) {
        onVerificationSuccess(res.data.donation, "pickup");
      }
    } catch (err) {
      setActionError(err.response?.data?.message || "Pickup verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  // Execute Delivery Verification
  const executeVerifyDelivery = async () => {
    if (!scannedDonation) return;
    setSubmitting(true);
    setActionError("");
    setActionSuccess("");

    try {
      const res = await api.post("/qr/verify-delivery", {
        donationId: scannedDonation._id,
        code: scannedDonation.trackingCode,
        notes: verificationNotes,
        method: activeTab === "manual" ? "manual" : "qr",
      });

      setActionSuccess(res.data.message || "Delivery verified successfully!");
      setScannedDonation(res.data.donation);
      setVerificationMeta((prev) => ({
        ...prev,
        canVerifyPickup: false,
        canVerifyDelivery: false,
        isDeliveryDone: true,
        stageStatus: "completed",
      }));

      if (onVerificationSuccess) {
        onVerificationSuccess(res.data.donation, "delivery");
      }
    } catch (err) {
      setActionError(err.response?.data?.message || "Delivery verification failed.");
    } finally {
      setSubmitting(false);
    }
  };

  // Reset to scan another
  const resetToScan = () => {
    setScannedDonation(null);
    setVerificationMeta(null);
    setActionError("");
    setActionSuccess("");
    setManualCode("");
    setVerificationNotes("");
    if (activeTab === "camera") {
      setTimeout(() => startCamera(selectedCamera), 200);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 via-brand-600 to-teal-700 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">📷</span>
            <div>
              <h3 className="font-bold text-lg leading-tight">QR Donation Verifier</h3>
              <p className="text-xs text-emerald-100">Verify food handoffs at Pickup & Delivery</p>
            </div>
          </div>
          <button
            onClick={() => {
              stopScanner();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors text-lg"
          >
            ✕
          </button>
        </div>

        {/* Tab navigation when no donation is being inspected */}
        {!scannedDonation && (
          <div className="flex border-b border-gray-100 bg-gray-50/70 p-1.5 gap-1.5 text-xs font-medium">
            <button
              onClick={() => setActiveTab("camera")}
              className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                activeTab === "camera"
                  ? "bg-white text-brand-700 shadow-xs font-semibold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <span>🎥</span> Live Camera
            </button>
            <button
              onClick={() => {
                stopScanner();
                setActiveTab("upload");
              }}
              className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                activeTab === "upload"
                  ? "bg-white text-brand-700 shadow-xs font-semibold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <span>🖼️</span> Upload Image
            </button>
            <button
              onClick={() => {
                stopScanner();
                setActiveTab("manual");
              }}
              className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                activeTab === "manual"
                  ? "bg-white text-brand-700 shadow-xs font-semibold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <span>⌨️</span> Manual Code
            </button>
          </div>
        )}

        {/* Body content */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* Alerts */}
          {actionError && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-start gap-2 animate-in fade-in">
              <span className="text-base">⚠️</span>
              <div>
                <p className="font-semibold">Verification Alert</p>
                <p>{actionError}</p>
              </div>
            </div>
          )}

          {actionSuccess && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3.5 rounded-xl flex items-start gap-2 animate-in fade-in">
              <span className="text-base">✅</span>
              <div>
                <p className="font-semibold">Success</p>
                <p>{actionSuccess}</p>
              </div>
            </div>
          )}

          {/* LOADING STATE */}
          {loadingLookup && (
            <div className="py-12 text-center text-gray-500">
              <div className="w-10 h-10 border-3 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm font-medium">Looking up donation record & security token...</p>
            </div>
          )}

          {/* VIEW: SCANNED DONATION VERIFICATION CARD */}
          {!loadingLookup && scannedDonation && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Status Header Banner */}
              <div
                className={`p-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold ${
                  scannedDonation.status === "delivered"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : scannedDonation.status === "picked_up"
                    ? "bg-purple-50 text-purple-700 border border-purple-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span>
                    {scannedDonation.status === "delivered"
                      ? "🎉"
                      : scannedDonation.status === "picked_up"
                      ? "🚚"
                      : "📦"}
                  </span>
                  <span>Current Status: {scannedDonation.status.replace("_", " ").toUpperCase()}</span>
                </div>
                <span className="font-mono bg-white/70 px-2.5 py-0.5 rounded-lg border border-current">
                  {scannedDonation.trackingCode}
                </span>
              </div>

              {/* Food Details */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 text-xs space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm">{scannedDonation.foodType}</h4>
                    <p className="text-gray-500">
                      {scannedDonation.category} · {scannedDonation.foodCategory}
                    </p>
                  </div>
                  <span className="bg-brand-100 text-brand-800 font-bold px-2.5 py-1 rounded-lg text-xs">
                    {scannedDonation.quantity}
                  </span>
                </div>

                <div className="pt-2 border-t border-gray-200/70 grid grid-cols-2 gap-2 text-gray-600">
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase">Donor / Host:</span>
                    <span className="font-medium text-gray-800">{scannedDonation.host?.name || "Host"}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase">Assigned NGO:</span>
                    <span className="font-medium text-gray-800">{scannedDonation.ngo?.name || "Not Assigned"}</span>
                  </div>
                  {scannedDonation.volunteer?.name && (
                    <div className="col-span-2">
                      <span className="text-gray-400 block text-[10px] uppercase">Volunteer Carrier:</span>
                      <span className="font-medium text-gray-800">{scannedDonation.volunteer.name}</span>
                    </div>
                  )}
                  {scannedDonation.location?.address && (
                    <div className="col-span-2">
                      <span className="text-gray-400 block text-[10px] uppercase">Pickup Address:</span>
                      <span className="text-gray-700 truncate block">📍 {scannedDonation.location.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Verification Checklist */}
              <div className="bg-white rounded-2xl p-3 border border-gray-200 text-xs space-y-2">
                <p className="font-semibold text-gray-700">Verification Checkpoints:</p>
                <div className="flex items-center justify-between p-2 rounded-xl bg-gray-50">
                  <div className="flex items-center gap-2">
                    <span className={scannedDonation.pickupVerification?.verified ? "text-emerald-600" : "text-gray-400"}>
                      {scannedDonation.pickupVerification?.verified ? "✅" : "⭕"}
                    </span>
                    <span>1. Host Pickup Verification</span>
                  </div>
                  <span className="text-[11px] font-mono text-gray-500">
                    {scannedDonation.pickupVerification?.verified
                      ? new Date(scannedDonation.pickupVerification.verifiedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Pending"}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-xl bg-gray-50">
                  <div className="flex items-center gap-2">
                    <span className={scannedDonation.deliveryVerification?.verified ? "text-emerald-600" : "text-gray-400"}>
                      {scannedDonation.deliveryVerification?.verified ? "✅" : "⭕"}
                    </span>
                    <span>2. NGO Delivery Verification</span>
                  </div>
                  <span className="text-[11px] font-mono text-gray-500">
                    {scannedDonation.deliveryVerification?.verified
                      ? new Date(scannedDonation.deliveryVerification.verifiedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Pending"}
                  </span>
                </div>
              </div>

              {/* Optional verification notes */}
              {!scannedDonation.deliveryVerification?.verified && (
                <div>
                  <label className="text-xs text-gray-500 block mb-1">
                    Verification Notes / Condition Check (Optional):
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Temperature checked, packaging intact, 40 boxes counted"
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value)}
                    className="w-full text-xs border border-gray-300 rounded-xl px-3 py-2 bg-white focus:outline-brand-600"
                  />
                </div>
              )}

              {/* ACTION BUTTONS BASED ON STAGE */}
              <div className="pt-2 space-y-2">
                {verificationMeta?.canVerifyPickup && (
                  <button
                    onClick={executeVerifyPickup}
                    disabled={submitting}
                    className="btn-primary w-full !py-3 flex items-center justify-center gap-2 text-sm shadow-md"
                  >
                    <span>📦</span>
                    {submitting ? "Verifying Hand-off..." : "Confirm & Verify Pickup from Host"}
                  </button>
                )}

                {verificationMeta?.canVerifyDelivery && (
                  <button
                    onClick={executeVerifyDelivery}
                    disabled={submitting}
                    className="w-full !py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold flex items-center justify-center gap-2 text-sm shadow-md hover:brightness-105 active:brightness-95 transition-all"
                  >
                    <span>🎉</span>
                    {submitting ? "Verifying Delivery..." : "Confirm & Verify Final Delivery to NGO"}
                  </button>
                )}

                {scannedDonation.status === "delivered" && (
                  <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs text-center font-medium">
                    ✨ This donation has been fully verified, picked up, and delivered!
                  </div>
                )}

                <button
                  type="button"
                  onClick={resetToScan}
                  className="btn-secondary w-full !py-2 text-xs flex items-center justify-center gap-1.5"
                >
                  <span>🔄</span> Scan Another Code
                </button>
              </div>
            </div>
          )}

          {/* VIEW: CAMERA SCANNER */}
          {!loadingLookup && !scannedDonation && activeTab === "camera" && (
            <div className="space-y-4">
              {cameraError && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 rounded-xl space-y-2">
                  <p className="font-semibold">📷 Camera Notice</p>
                  <p>{cameraError}</p>
                  <button
                    onClick={() => setActiveTab("manual")}
                    className="text-brand-700 font-bold underline block"
                  >
                    Switch to Manual Code Entry →
                  </button>
                </div>
              )}

              {/* Viewfinder element */}
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-w-[320px] mx-auto shadow-inner border-2 border-emerald-500/50">
                <div id={scannerContainerId} className="w-full h-full"></div>
                {/* Visual crosshair / scanning guide */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-dashed border-emerald-400/80 rounded-2xl animate-pulse"></div>
                </div>
              </div>

              {/* Camera selection dropdown if multiple cameras exist */}
              {cameras.length > 1 && (
                <div className="flex items-center justify-between text-xs text-gray-500 max-w-[320px] mx-auto">
                  <span>Switch Camera:</span>
                  <select
                    value={selectedCamera}
                    onChange={(e) => {
                      setSelectedCamera(e.target.value);
                      startCamera(e.target.value);
                    }}
                    className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white"
                  >
                    {cameras.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label || `Camera ${c.id.slice(0, 5)}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <p className="text-center text-xs text-gray-400">
                Align the Food Loop donation QR code within the frame to scan automatically
              </p>
            </div>
          )}

          {/* VIEW: UPLOAD IMAGE */}
          {!loadingLookup && !scannedDonation && activeTab === "upload" && (
            <div className="py-6 space-y-4 text-center">
              <div id="qr-file-dummy" className="hidden"></div>
              <div className="border-2 border-dashed border-gray-300 rounded-3xl p-8 hover:border-brand-500 transition-colors bg-gray-50/50">
                <span className="text-4xl block mb-2">📸</span>
                <p className="font-semibold text-sm text-gray-700 mb-1">
                  Upload QR Code Screenshot or Photo
                </p>
                <p className="text-xs text-gray-400 mb-4">
                  Select an image file containing the donation QR code
                </p>
                <label className="btn-primary !py-2.5 !px-5 text-xs cursor-pointer inline-block">
                  <span>Choose Image File</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}

          {/* VIEW: MANUAL CODE ENTRY */}
          {!loadingLookup && !scannedDonation && activeTab === "manual" && (
            <form onSubmit={handleManualSubmit} className="py-4 space-y-4">
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Donation Tracking ID or Verification Token:
                </label>
                <p className="text-xs text-gray-400 mb-3">
                  Enter the unique tracking code shown on the host's donation slip (e.g. FR-2026-47D03A).
                </p>
                <input
                  type="text"
                  required
                  placeholder="e.g. FR-2026-47D03A"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  className="w-full font-mono text-base uppercase border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white tracking-wider focus:outline-brand-600 font-bold"
                />
              </div>

              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="btn-primary w-full !py-3 flex items-center justify-center gap-2 text-sm shadow-md"
              >
                <span>🔍</span> Find & Verify Donation
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default QRScannerModal;

