import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BackgroundPattern from "../components/BackgroundPattern";
import Logo from "../components/Logo";

const roleHome = {
  host: "/host",
  ngo: "/ngo",
  volunteer: "/volunteer",
  admin: "/admin",
};

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role: "host",
    orgName: "",
    registrationNumber: "",
    address: "",
    adminSecret: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setForm((f) => ({ ...f, lat: pos.coords.latitude, lng: pos.coords.longitude }));
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);

    if (form.role === "admin" && !form.adminSecret.trim()) {
      setError("Please enter the Admin Security Passcode to register an administrator account.");
      setBusy(false);
      return;
    }

    try {
      const user = await register(form);
      navigate(roleHome[user.role] || "/");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. Please check your details.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-orange-50/60 via-white to-green-50/60 py-12 flex justify-center">
      <BackgroundPattern tint="#F97316" icon="leaf" density={12} />

      <div className="relative max-w-md w-full mx-4 card-premium p-8 shadow-xl border border-gray-100">
        <div className="flex justify-center mb-4">
          <Logo size={42} />
        </div>

        <h1 className="text-2xl font-bold mb-1 text-center text-gray-900">Create an Account</h1>
        <p className="text-gray-500 text-xs mb-6 text-center italic">
          Join Food Loop as a Host, NGO, Volunteer, or Platform Administrator
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl mb-4 flex items-center gap-1.5 animate-in fade-in">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4 text-xs">
          {/* ROLE SELECTOR */}
          <div>
            <label className="font-semibold text-gray-700 block mb-1">Select Account Type:</label>
            <select
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600 font-medium"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="host">🍲 Host (Restaurant / Caterer / Individual)</option>
              <option value="ngo">🏢 NGO / Community Shelter</option>
              <option value="volunteer">🚴 Volunteer Carrier (Pickup & Delivery)</option>
              <option value="admin">🛡️ Platform Administrator</option>
            </select>
          </div>

          {/* ADMIN SECURITY PASSCODE FIELD */}
          {form.role === "admin" && (
            <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 space-y-1.5 animate-in fade-in">
              <label className="font-bold text-purple-900 block text-xs">
                Admin Security Passcode:
              </label>
              <input
                type="password"
                required
                className="w-full border border-purple-300 rounded-xl px-3 py-2 bg-white text-sm font-mono"
                placeholder="Enter admin passcode"
                value={form.adminSecret}
                onChange={(e) => setForm({ ...form, adminSecret: e.target.value })}
              />
              <p className="text-[10px] text-purple-700">
                Default security passcode: <span className="font-mono font-bold">foodloop_admin_2026</span> or <span className="font-mono font-bold">admin123</span>
              </p>
            </div>
          )}

          {/* NAME */}
          <div>
            <label className="font-semibold text-gray-700 block mb-1">Full Name</label>
            <input
              type="text"
              required
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder="e.g. Anand Sharma"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          {/* NGO SPECIFIC FIELDS */}
          {form.role === "ngo" && (
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-3 animate-in fade-in">
              <div>
                <label className="font-semibold text-blue-900 block mb-1">Organisation Name</label>
                <input
                  type="text"
                  required
                  className="w-full border border-blue-300 rounded-xl px-3 py-2 bg-white text-sm"
                  placeholder="e.g. Seva Feeding Foundation"
                  value={form.orgName}
                  onChange={(e) => setForm({ ...form, orgName: e.target.value })}
                />
              </div>
              <div>
                <label className="font-semibold text-blue-900 block mb-1">
                  Registration / Trust License Number
                </label>
                <input
                  type="text"
                  required
                  className="w-full border border-blue-300 rounded-xl px-3 py-2 bg-white text-sm"
                  placeholder="e.g. NGO-GJ-1029 or 12A/80G"
                  value={form.registrationNumber}
                  onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* EMAIL */}
          <div>
            <label className="font-semibold text-gray-700 block mb-1">Email Address</label>
            <input
              type="email"
              required
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder="name@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          {/* PHONE */}
          <div>
            <label className="font-semibold text-gray-700 block mb-1">Phone Number</label>
            <input
              type="tel"
              required
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder="e.g. 9876543210"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          {/* PASSWORD */}
          <div>
            <label className="font-semibold text-gray-700 block mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder="At least 6 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          {/* ADDRESS */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-gray-700">Operating City / Locality</label>
              <button
                type="button"
                onClick={useMyLocation}
                className="text-[11px] text-brand-700 font-semibold hover:underline"
              >
                📍 GPS Locate
              </button>
            </div>
            <input
              type="text"
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder="e.g. City Light, Surat"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>

          <button
            disabled={busy}
            className={`w-full !py-3 rounded-xl font-bold text-sm shadow-md transition-all ${
              form.role === "admin"
                ? "bg-purple-700 hover:bg-purple-800 text-white"
                : "btn-primary"
            }`}
          >
            {busy
              ? "Creating Account..."
              : form.role === "admin"
              ? "🛡️ Register as Administrator"
              : "Register Account"}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-500">
          <span>Already registered? </span>
          <Link to="/login" className="text-brand-700 font-bold hover:underline">
            Log in here
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
