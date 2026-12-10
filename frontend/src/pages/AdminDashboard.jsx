import React, { useEffect, useState } from "react";
import api from "../api/axios";
import StatusBadge from "../components/StatusBadge";
import RoleBanner from "../components/RoleBanner";
import DonationTrackingTimeline from "../components/DonationTrackingTimeline";
import DonationQRModal from "../components/DonationQRModal";
import FoodDemandPredictionSection from "../components/FoodDemandPredictionSection";

const AdminDashboard = () => {
  const [tab, setTab] = useState("ngos"); // "ngos", "website_cms", "qr_audits", "demand_prediction", "donations"
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // NGOs state
  const [ngos, setNgos] = useState([]);
  const [ngoCounts, setNgoCounts] = useState({ total: 0, pending: 0, verified: 0, inactive: 0 });
  const [ngoFilter, setNgoFilter] = useState("pending"); // "pending", "verified", "all"
  const [selectedNgoDetail, setSelectedNgoDetail] = useState(null);

  // Website Settings CMS state
  const [settings, setSettings] = useState({
    platformName: "Food Loop",
    tagline: "Close the Loop on Hunger & Food Waste",
    subheading:
      "Connecting surplus food from commercial kitchens, restaurants, and event venues to verified community shelters — with real-time GPS dispatch and tamper-proof QR handoffs.",
    announcementText: "Food Loop 2.0 · Demand Forecasting & QR Verification Live",
    announcementEnabled: true,
    emergencyNotice: "",
    emergencyNoticeActive: false,
    contactEmail: "contact@foodloop.org",
    contactPhone: "+91 90000 00000",
    matchRadiusKm: 25,
    defaultExpiryHours: 4,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Donations & Audits state
  const [donations, setDonations] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [donationStatusFilter, setDonationStatusFilter] = useState("all");
  const [selectedTimelineDonation, setSelectedTimelineDonation] = useState(null);
  const [selectedQRDonation, setSelectedQRDonation] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setActionError("");
    try {
      const [ngoRes, donRes, verRes, setRes] = await Promise.all([
        api.get(`/admin/ngos?status=${ngoFilter}`),
        api.get(`/admin/donations?status=${donationStatusFilter}`),
        api.get("/qr/admin/verifications"),
        api.get("/admin/settings"),
      ]);

      setNgos(ngoRes.data.ngos || []);
      setNgoCounts(ngoRes.data.counts || { total: 0, pending: 0, verified: 0, inactive: 0 });
      setDonations(donRes.data.donations || []);
      setVerifications(verRes.data.verifications || []);
      if (setRes.data?.settings) {
        setSettings(setRes.data.settings);
      }
    } catch (err) {
      console.error("Admin load error:", err);
      setActionError(err.response?.data?.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [ngoFilter, donationStatusFilter]);

  // NGO Verification Actions
  const handleVerifyNGO = async (userId, orgName) => {
    setActionMessage("");
    setActionError("");
    try {
      const res = await api.put(`/admin/verify/${userId}`);
      setActionMessage(res.data?.message || `Successfully verified ${orgName}!`);
      loadData();
      setTimeout(() => setActionMessage(""), 5000);
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to verify NGO");
    }
  };

  const handleRejectNGO = async (userId, orgName) => {
    setActionMessage("");
    setActionError("");
    try {
      const res = await api.put(`/admin/reject/${userId}`, {
        reason: "Credentials verification pending documentation clarity",
      });
      setActionMessage(`Revoked/Rejected verification for ${orgName}`);
      loadData();
      setTimeout(() => setActionMessage(""), 5000);
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to revoke verification");
    }
  };

  const handleToggleActive = async (userId) => {
    setActionMessage("");
    setActionError("");
    try {
      const res = await api.put(`/admin/toggle-active/${userId}`);
      setActionMessage(res.data?.message || "User status updated");
      loadData();
      setTimeout(() => setActionMessage(""), 5000);
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to toggle status");
    }
  };

  // Website Settings CMS Save
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setActionMessage("");
    setActionError("");
    try {
      const res = await api.put("/admin/settings", settings);
      setActionMessage("Website changes saved! Updated platform text is now live across the site.");
      setSettings(res.data.settings);
      setTimeout(() => setActionMessage(""), 6000);
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to save website changes");
    } finally {
      setSavingSettings(false);
    }
  };

  // Delete Donation
  const handleDeleteDonation = async (id) => {
    if (!window.confirm("Are you sure you want to permanently delete this donation record?")) {
      return;
    }
    setActionMessage("");
    setActionError("");
    try {
      await api.delete(`/admin/donations/${id}`);
      setActionMessage("Donation record removed successfully.");
      loadData();
      setTimeout(() => setActionMessage(""), 5000);
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to delete donation");
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Role Banner */}
      <RoleBanner
        role="admin"
        icon="🛡️"
        title="Admin Control Center"
        caption="Manage NGO verifications, customize live website content, and oversee food demand forecasts."
      />

      {/* Global Alerts */}
      {actionMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3.5 rounded-xl flex items-center gap-2 animate-in fade-in">
          <span>✅</span>
          <span className="font-semibold">{actionMessage}</span>
        </div>
      )}

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-center gap-2 animate-in fade-in">
          <span>⚠️</span>
          <span className="font-semibold">{actionError}</span>
        </div>
      )}

      {/* ADMIN TABS NAVIGATION */}
      <div className="flex gap-2 border-b border-gray-200 pb-3 overflow-x-auto text-xs sm:text-sm font-medium">
        <button
          onClick={() => setTab("ngos")}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
            tab === "ngos" ? "btn-primary" : "btn-secondary"
          }`}
        >
          <span>🏢</span>
          <span>Verify & Manage NGOs</span>
          {ngoCounts.pending > 0 && (
            <span className="bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
              {ngoCounts.pending} Pending
            </span>
          )}
        </button>

        <button
          onClick={() => setTab("website_cms")}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
            tab === "website_cms" ? "btn-primary" : "btn-secondary"
          }`}
        >
          <span>✏️</span>
          <span>Make Changes in Website (CMS)</span>
        </button>

        <button
          onClick={() => setTab("qr_audits")}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
            tab === "qr_audits" ? "btn-primary" : "btn-secondary"
          }`}
        >
          <span>🛡️</span>
          <span>QR Verification Logs ({verifications.length})</span>
        </button>

        <button
          onClick={() => setTab("demand_prediction")}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
            tab === "demand_prediction" ? "btn-primary" : "btn-secondary"
          }`}
        >
          <span>📊</span>
          <span>Food Demand Forecasts</span>
        </button>

        <button
          onClick={() => setTab("donations")}
          className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
            tab === "donations" ? "btn-primary" : "btn-secondary"
          }`}
        >
          <span>📦</span>
          <span>Donations ({donations.length})</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: NGO VERIFICATION & MANAGEMENT */}
      {/* ========================================================================= */}
      {tab === "ngos" && (
        <div className="space-y-6">
          {/* NGO Status Metrics Ribbon */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div
              onClick={() => setNgoFilter("pending")}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                ngoFilter === "pending"
                  ? "bg-amber-50 border-amber-300 ring-2 ring-amber-400/50"
                  : "bg-white border-gray-100 hover:border-gray-200"
              }`}
            >
              <span className="text-xs text-amber-800 font-semibold block">Pending Review</span>
              <p className="text-2xl font-extrabold text-amber-900 mt-1">{ngoCounts.pending}</p>
              <span className="text-[10px] text-amber-600">Requires verification</span>
            </div>

            <div
              onClick={() => setNgoFilter("verified")}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                ngoFilter === "verified"
                  ? "bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400/50"
                  : "bg-white border-gray-100 hover:border-gray-200"
              }`}
            >
              <span className="text-xs text-emerald-800 font-semibold block">Verified NGOs</span>
              <p className="text-2xl font-extrabold text-emerald-900 mt-1">{ngoCounts.verified}</p>
              <span className="text-[10px] text-emerald-600">Active community shelters</span>
            </div>

            <div
              onClick={() => setNgoFilter("inactive")}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                ngoFilter === "inactive"
                  ? "bg-red-50 border-red-300 ring-2 ring-red-400/50"
                  : "bg-white border-gray-100 hover:border-gray-200"
              }`}
            >
              <span className="text-xs text-red-800 font-semibold block">Suspended</span>
              <p className="text-2xl font-extrabold text-red-900 mt-1">{ngoCounts.inactive}</p>
              <span className="text-[10px] text-red-600">Account blocked</span>
            </div>

            <div
              onClick={() => setNgoFilter("all")}
              className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                ngoFilter === "all"
                  ? "bg-blue-50 border-blue-300 ring-2 ring-blue-400/50"
                  : "bg-white border-gray-100 hover:border-gray-200"
              }`}
            >
              <span className="text-xs text-blue-800 font-semibold block">Total Registered</span>
              <p className="text-2xl font-extrabold text-blue-900 mt-1">{ngoCounts.total}</p>
              <span className="text-[10px] text-blue-600">All non-profits</span>
            </div>
          </div>

          {/* NGO List Table */}
          <div className="card-premium overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  {ngoFilter === "pending"
                    ? "Pending NGO Applications Awaiting Approval"
                    : ngoFilter === "verified"
                    ? "Verified Non-Profit Partners"
                    : "Non-Profit Organizations"}
                </h3>
                <p className="text-xs text-gray-400">
                  Verify government credentials, registration numbers, and active service areas
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span>Filter:</span>
                <select
                  value={ngoFilter}
                  onChange={(e) => setNgoFilter(e.target.value)}
                  className="border border-gray-300 rounded-lg px-2.5 py-1 bg-white font-medium"
                >
                  <option value="pending">Pending Approval</option>
                  <option value="verified">Verified & Active</option>
                  <option value="inactive">Suspended</option>
                  <option value="all">All NGOs</option>
                </select>
              </div>
            </div>

            {ngos.length === 0 ? (
              <div className="p-10 text-center text-gray-400 text-sm">
                No NGOs found matching the filter "{ngoFilter}".
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                    <tr>
                      <th className="p-3.5">Organization</th>
                      <th className="p-3.5">Registration / License</th>
                      <th className="p-3.5">Contact Details</th>
                      <th className="p-3.5">Location / City</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-center">Admin Verification Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {ngos.map((ngo) => (
                      <tr key={ngo._id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="p-3.5 font-bold text-gray-900">
                          <div>
                            <span>{ngo.ngoDetails?.orgName || ngo.name}</span>
                            {ngo.ngoDetails?.orgName && (
                              <span className="block text-[10px] text-gray-400 font-normal">
                                Rep: {ngo.name}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="p-3.5 font-mono text-gray-700">
                          {ngo.ngoDetails?.registrationNumber || (
                            <span className="text-gray-400 italic">Not Provided</span>
                          )}
                        </td>

                        <td className="p-3.5 text-gray-600">
                          <div>{ngo.email}</div>
                          <div className="text-gray-400">{ngo.phone}</div>
                        </td>

                        <td className="p-3.5 text-gray-600">
                          {ngo.location?.address || (
                            <span className="text-gray-400 italic">Pending GPS setup</span>
                          )}
                        </td>

                        <td className="p-3.5">
                          <div className="flex flex-col gap-1 items-start">
                            {ngo.isVerified ? (
                              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                ✓ Verified NGO
                              </span>
                            ) : (
                              <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                ⏳ Pending Review
                              </span>
                            )}
                            {!ngo.isActive && (
                              <span className="bg-red-100 text-red-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Suspended
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {!ngo.isVerified ? (
                              <button
                                onClick={() => handleVerifyNGO(ngo._id, ngo.ngoDetails?.orgName || ngo.name)}
                                className="btn-primary !px-3 !py-1 text-xs shadow-xs"
                              >
                                ✓ Verify & Approve
                              </button>
                            ) : (
                              <button
                                onClick={() => handleRejectNGO(ngo._id, ngo.ngoDetails?.orgName || ngo.name)}
                                className="text-xs text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-1 rounded-lg"
                                title="Revoke verification status"
                              >
                                Revoke
                              </button>
                            )}

                            <button
                              onClick={() => handleToggleActive(ngo._id)}
                              className={`text-xs px-2 py-1 rounded-lg border ${
                                ngo.isActive
                                  ? "text-red-700 bg-red-50 hover:bg-red-100 border-red-200"
                                  : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200"
                              }`}
                            >
                              {ngo.isActive ? "Suspend" : "Reactivate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: WEBSITE CMS & SETTINGS ("MAKE CHANGES IN WEBSITE") */}
      {/* ========================================================================= */}
      {tab === "website_cms" && (
        <div className="space-y-6">
          <div className="card-premium p-6 sm:p-8">
            <div className="border-b border-gray-100 pb-4 mb-6">
              <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                <span>✏️</span> Website Content Management System (CMS)
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Directly edit the website branding, announcement banner, hero headlines, operational radius, and public notice.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-6 text-xs">
              {/* BRANDING SECTION */}
              <div className="space-y-4">
                <h4 className="font-bold text-gray-900 text-sm uppercase tracking-wider text-brand-700 border-b border-gray-100 pb-1">
                  1. Brand Identity & Hero Text
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">
                      Platform Name / Brand Title
                    </label>
                    <input
                      type="text"
                      required
                      value={settings.platformName}
                      onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">
                      Main Hero Tagline
                    </label>
                    <input
                      type="text"
                      required
                      value={settings.tagline}
                      onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">
                    Hero Subtitle / Mission Statement
                  </label>
                  <textarea
                    rows={3}
                    value={settings.subheading}
                    onChange={(e) => setSettings({ ...settings, subheading: e.target.value })}
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                  />
                </div>
              </div>

              {/* ANNOUNCEMENT BANNER */}
              <div className="space-y-4 pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-gray-900 text-sm uppercase tracking-wider text-brand-700">
                    2. Announcement Pill & Public Notices
                  </h4>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-gray-700">
                    <input
                      type="checkbox"
                      checked={settings.announcementEnabled}
                      onChange={(e) => setSettings({ ...settings, announcementEnabled: e.target.checked })}
                      className="rounded text-brand-600 w-4 h-4"
                    />
                    <span>Show Announcement Pill on Homepage</span>
                  </label>
                </div>

                <div>
                  <label className="font-semibold text-gray-700 block mb-1">
                    Announcement Banner Text
                  </label>
                  <input
                    type="text"
                    value={settings.announcementText}
                    onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                    placeholder="e.g. Food Loop 2.0 · Demand Forecasting & QR Verification Live"
                  />
                </div>

                {/* Emergency Public Alert */}
                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-orange-900 flex items-center gap-1.5">
                      <span>🚨</span> Emergency Crisis Notice (Floods, Disasters, Hunger Relinquishment)
                    </span>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-orange-900">
                      <input
                        type="checkbox"
                        checked={settings.emergencyNoticeActive}
                        onChange={(e) => setSettings({ ...settings, emergencyNoticeActive: e.target.checked })}
                        className="rounded text-orange-600 w-4 h-4"
                      />
                      <span>Activate Alert</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={settings.emergencyNotice}
                    onChange={(e) => setSettings({ ...settings, emergencyNotice: e.target.value })}
                    placeholder="e.g. High Priority: Emergency cyclone relief distribution active across Adajan & Surat shelters."
                    className="w-full border border-orange-300 rounded-xl px-3 py-2 bg-white text-xs"
                  />
                </div>
              </div>

              {/* OPERATIONAL PARAMETERS */}
              <div className="space-y-4 pt-4 border-t border-gray-100">
                <h4 className="font-bold text-gray-900 text-sm uppercase tracking-wider text-brand-700 border-b border-gray-100 pb-1">
                  3. Operational Match Rules & Contacts
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">
                      NGO Match Radius (KM)
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="100"
                      value={settings.matchRadiusKm}
                      onChange={(e) => setSettings({ ...settings, matchRadiusKm: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">
                      Default Expiry Window (Hours)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="24"
                      value={settings.defaultExpiryHours}
                      onChange={(e) => setSettings({ ...settings, defaultExpiryHours: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">
                      Public Support Email
                    </label>
                    <input
                      type="email"
                      value={settings.contactEmail}
                      onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-gray-700 block mb-1">
                      Public Helpline Phone
                    </label>
                    <input
                      type="text"
                      value={settings.contactPhone}
                      onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* SAVE BUTTON */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="btn-primary !px-8 !py-3 text-sm flex items-center gap-2 shadow-md"
                >
                  <span>💾</span>
                  <span>{savingSettings ? "Saving Changes..." : "Publish Website Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: QR VERIFICATION AUDIT LOGS */}
      {/* ========================================================================= */}
      {tab === "qr_audits" && (
        <div className="card-premium overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900 text-sm">QR Chain-of-Custody Verification Logs</h3>
              <p className="text-xs text-gray-400">
                Cryptographically track each donation handoff from Host pickup to NGO delivery
              </p>
            </div>
            <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-lg">
              Atomic Validation Active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-3.5">Tracking ID</th>
                  <th className="p-3.5">Food Item</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Pickup Verification</th>
                  <th className="p-3.5">Delivery Verification</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {verifications.map((d) => (
                  <tr key={d._id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-brand-700">
                      {d.trackingCode || `FR-${d._id.slice(-6).toUpperCase()}`}
                    </td>
                    <td className="p-3.5">
                      <span className="font-medium text-gray-900 block">{d.foodType}</span>
                      <span className="text-[11px] text-gray-400">{d.quantity}</span>
                    </td>
                    <td className="p-3.5">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="p-3.5">
                      {d.pickupVerification?.verified ? (
                        <div>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <span>✅</span> Verified ({d.pickupVerification.method?.toUpperCase()})
                          </span>
                          <span className="text-[10px] text-gray-400 block font-mono">
                            {new Date(d.pickupVerification.verifiedAt).toLocaleString()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">Pending pickup</span>
                      )}
                    </td>
                    <td className="p-3.5">
                      {d.deliveryVerification?.verified ? (
                        <div>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <span>🎉</span> Delivered ({d.deliveryVerification.method?.toUpperCase()})
                          </span>
                          <span className="text-[10px] text-gray-400 block font-mono">
                            {new Date(d.deliveryVerification.verifiedAt).toLocaleString()}
                          </span>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">Pending delivery</span>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedTimelineDonation(d)}
                          className="text-xs text-brand-700 hover:text-brand-800 font-semibold underline"
                        >
                          Timeline
                        </button>
                        <button
                          onClick={() => setSelectedQRDonation(d)}
                          className="text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200"
                        >
                          QR
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: DEMAND PREDICTION OVERVIEW */}
      {/* ========================================================================= */}
      {tab === "demand_prediction" && (
        <div className="space-y-6">
          <FoodDemandPredictionSection />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: ALL DONATIONS MANAGEMENT */}
      {/* ========================================================================= */}
      {tab === "donations" && (
        <div className="card-premium overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-bold text-gray-900 text-sm">
              Platform Food Donations ({donations.length})
            </h3>
            <div className="flex items-center gap-1.5 text-xs">
              <span>Status Filter:</span>
              <select
                value={donationStatusFilter}
                onChange={(e) => setDonationStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-2.5 py-1 bg-white font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="assigned">Assigned</option>
                <option value="picked_up">Picked Up</option>
                <option value="delivered">Delivered</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-3.5">Food</th>
                  <th className="p-3.5">Tracking ID</th>
                  <th className="p-3.5">Host</th>
                  <th className="p-3.5">NGO</th>
                  <th className="p-3.5">Volunteer</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {donations.map((d) => (
                  <tr key={d._id} className="hover:bg-gray-50/60">
                    <td className="p-3.5">
                      <span className="font-semibold text-gray-900 block">{d.foodType}</span>
                      <span className="text-gray-400">{d.quantity}</span>
                    </td>
                    <td className="p-3.5 font-mono font-semibold text-brand-700">
                      {d.trackingCode || `FR-${d._id.slice(-6).toUpperCase()}`}
                    </td>
                    <td className="p-3.5 text-gray-600">{d.host?.name || "Host"}</td>
                    <td className="p-3.5 text-gray-600">{d.ngo?.ngoDetails?.orgName || d.ngo?.name || "—"}</td>
                    <td className="p-3.5 text-gray-600">{d.volunteer?.name || "—"}</td>
                    <td className="p-3.5">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setSelectedTimelineDonation(d)}
                          className="text-xs text-brand-700 hover:underline font-semibold"
                        >
                          Timeline
                        </button>
                        <button
                          onClick={() => setSelectedQRDonation(d)}
                          className="text-xs text-emerald-700 hover:underline"
                        >
                          QR
                        </button>
                        <button
                          onClick={() => handleDeleteDonation(d._id)}
                          className="text-xs text-red-600 hover:text-red-800"
                          title="Delete test/duplicate donation"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TIMELINE MODAL */}
      {selectedTimelineDonation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedTimelineDonation(null)}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 text-lg w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center"
            >
              ✕
            </button>
            <DonationTrackingTimeline
              donation={selectedTimelineDonation}
              onOpenQR={() => {
                setSelectedQRDonation(selectedTimelineDonation);
              }}
            />
          </div>
        </div>
      )}

      {/* QR MODAL */}
      <DonationQRModal
        donation={selectedQRDonation}
        isOpen={!!selectedQRDonation}
        onClose={() => setSelectedQRDonation(null)}
      />
    </div>
  );
};

export default AdminDashboard;
