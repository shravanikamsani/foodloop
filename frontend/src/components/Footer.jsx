import React from "react";
import { Link } from "react-router-dom";
import Logo from "./Logo";

const Footer = () => {
  return (
    <footer className="bg-white border-t border-gray-200 mt-20">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 mb-10">
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-3">
            <Logo size={36} textClass="text-2xl" />
            <p className="text-xs text-gray-500 leading-relaxed max-w-sm mt-2">
              Food Loop closes the gap between surplus food and community hunger. Backed by real-time geolocation matching, demand forecasts, and secure QR-based handoff verification.
            </p>
            <div className="pt-2 flex items-center gap-2 text-xs text-gray-400">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>All Systems Operational · Active Matching 24/7</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-3">
              Role Portals
            </h4>
            <ul className="space-y-2 text-xs text-gray-500">
              <li>
                <Link to="/host" className="hover:text-brand-700 transition-colors">
                  Host Dashboard
                </Link>
              </li>
              <li>
                <Link to="/ngo" className="hover:text-brand-700 transition-colors">
                  NGO Portal
                </Link>
              </li>
              <li>
                <Link to="/volunteer" className="hover:text-brand-700 transition-colors">
                  Volunteer Carrier
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-brand-700 transition-colors">
                  Admin Control Center
                </Link>
              </li>
            </ul>
          </div>

          {/* Technology */}
          <div>
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-3">
              Technology
            </h4>
            <ul className="space-y-2 text-xs text-gray-500">
              <li>
                <span className="hover:text-gray-800 transition-colors flex items-center gap-1">
                  <span>📊</span> Food Demand Forecasting
                </span>
              </li>
              <li>
                <span className="hover:text-gray-800 transition-colors flex items-center gap-1">
                  <span>📱</span> QR Chain-of-Custody
                </span>
              </li>
              <li>
                <Link to="/impact" className="hover:text-brand-700 transition-colors flex items-center gap-1">
                  <span>📊</span> Impact Dashboard
                </Link>
              </li>
              <li>
                <span className="hover:text-gray-800 transition-colors flex items-center gap-1">
                  <span>📍</span> 25km Radius Matching
                </span>
              </li>
            </ul>
          </div>

          {/* Standards & Safety */}
          <div>
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-3">
              Standards & Safety
            </h4>
            <ul className="space-y-2 text-xs text-gray-500">
              <li>Verified NGO Credentials</li>
              <li>Food Temperature Safety</li>
              <li>Zero Waste Protocols</li>
              <li>Privacy & Data Security</li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright row */}
        <div className="pt-8 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-400">
          <p>© 2026 Food Loop. Closing the loop on hunger and food waste.</p>
          <div className="flex items-center gap-4">
            <Link to="/impact" className="hover:text-gray-600 transition-colors">
              Platform Impact
            </Link>
            <span>·</span>
            <Link to="/register" className="hover:text-gray-600 transition-colors">
              Join the Network
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
