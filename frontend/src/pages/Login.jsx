import React, { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import BackgroundPattern from "../components/BackgroundPattern";
import Logo from "../components/Logo";

const roleHome = {
  host: "/host",
  ngo: "/ngo",
  volunteer: "/volunteer",
  admin: "/admin",
};

const demoCredentials = [
  { role: "admin", label: "🛡️ Admin", email: "admin@foodloop.com", pass: "admin123", color: "border-purple-200 bg-purple-50 text-purple-800" },
  { role: "host", label: "🍲 Host", email: "host@foodrescue.com", pass: "host123", color: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  { role: "ngo", label: "🏢 NGO", email: "ngo@foodrescue.com", pass: "ngo123", color: "border-blue-200 bg-blue-50 text-blue-800" },
  { role: "volunteer", label: "🚴 Volunteer", email: "volunteer@foodrescue.com", pass: "volunteer123", color: "border-orange-200 bg-orange-50 text-orange-800" },
];

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isAdminMode, setIsAdminMode] = useState(
    location.search.includes("role=admin")
  );
  const [form, setForm] = useState({
    email: isAdminMode ? "admin@foodloop.com" : "",
    password: isAdminMode ? "admin123" : "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const switchToAdmin = () => {
    setIsAdminMode(true);
    setForm({ email: "admin@foodloop.com", password: "admin123" });
    setError("");
  };

  const switchToUser = () => {
    setIsAdminMode(false);
    setForm({ email: "", password: "" });
    setError("");
  };

  const fillDemo = (email, pass, role) => {
    setForm({ email, password: pass });
    setIsAdminMode(role === "admin");
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(form.email, form.password);
      navigate(roleHome[user.role] || "/");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Check your email and password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden bg-gradient-to-br from-green-50/60 via-white to-orange-50/60 flex items-start justify-center py-10">
      <BackgroundPattern tint={isAdminMode ? "#9333ea" : "#16A34A"} icon="bowl" density={12} />

      <div className="relative max-w-md w-full mx-4 card-premium p-8 shadow-xl border border-gray-100">
        <div className="flex justify-center mb-4">
          <Logo size={42} />
        </div>

        {/* Portal Switcher Tabs */}
        <div className="flex bg-gray-100 p-1 rounded-xl mb-6 text-xs font-semibold">
          <button
            type="button"
            onClick={switchToUser}
            className={`flex-1 py-2 rounded-lg transition-all ${
              !isAdminMode ? "bg-white text-gray-900 shadow-xs" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Community Portal
          </button>
          <button
            type="button"
            onClick={switchToAdmin}
            className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
              isAdminMode ? "bg-purple-600 text-white shadow-xs" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <span>🛡️</span> Admin Portal
          </button>
        </div>

        <h1 className="text-2xl font-bold mb-1 text-center text-gray-900">
          {isAdminMode ? "Admin Sign In" : "Welcome Back"}
        </h1>
        <p className="text-gray-500 text-xs mb-6 text-center italic">
          {isAdminMode
            ? "Sign in to manage NGO verifications and website configuration."
            : "Sign in to donate, claim, or transport surplus food."}
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl mb-4 flex items-center gap-1.5 animate-in fade-in">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-gray-700 block mb-1">
              {isAdminMode ? "Administrator Email" : "Email Address"}
            </label>
            <input
              type="email"
              required
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder={isAdminMode ? "admin@foodloop.com" : "you@example.com"}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-gray-700">Password</label>
              {!isAdminMode && (
                <Link to="/forgot-password" className="text-[11px] text-brand-700 hover:underline">
                  Forgot?
                </Link>
              )}
            </div>
            <input
              type="password"
              required
              className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 bg-white text-sm focus:outline-brand-600"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          <button
            disabled={busy}
            className={`w-full !py-3 rounded-xl font-bold text-sm shadow-md transition-all ${
              isAdminMode
                ? "bg-purple-700 hover:bg-purple-800 text-white"
                : "btn-primary"
            }`}
          >
            {busy
              ? "Authenticating..."
              : isAdminMode
              ? "🛡️ Access Admin Control Center"
              : "Log In to Account"}
          </button>
        </form>

        {/* 1-Click Quick Fill Chips for Testing */}
        <div className="mt-6 pt-5 border-t border-gray-100">
          <span className="text-[11px] font-semibold text-gray-400 block mb-2 text-center uppercase tracking-wider">
            Quick 1-Click Demo Logins:
          </span>
          <div className="grid grid-cols-2 gap-2">
            {demoCredentials.map((c) => (
              <button
                key={c.role}
                type="button"
                onClick={() => fillDemo(c.email, c.pass, c.role)}
                className={`border rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-all hover:brightness-95 text-left flex items-center justify-between ${c.color}`}
              >
                <span>{c.label}</span>
                <span className="text-[9px] opacity-70">Fill →</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-gray-500">
          <span>Need an account? </span>
          <Link to="/register" className="text-brand-700 font-bold hover:underline">
            Register here
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
