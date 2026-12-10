import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "../components/Logo";
import BackgroundPattern from "../components/BackgroundPattern";
import api from "../api/axios";

const roleHome = {
  host: "/host",
  ngo: "/ngo",
  volunteer: "/volunteer",
  admin: "/admin",
};

const faqs = [
  {
    q: "How does Food Loop differ from a standard donation platform?",
    a: "Food Loop combines demand forecasting with QR verification. Historical donations and NGO requests help estimate upcoming meal requirements for local NGOs, and every physical handoff is scanned and verified.",
  },
  {
    q: "How does QR-Based Verification work?",
    a: "Every donation receives a unique, encrypted tracking code and QR passport. The pickup volunteer scans the host's QR code on arrival to verify quantity and packaging. Upon reaching the shelter, the NGO scans the same code to confirm receipt, ensuring complete chain-of-custody.",
  },
  {
    q: "How does the demand forecast work?",
    a: "The forecast uses historical donations and NGO food requests to calculate typical meal requirements, then adjusts estimates based on past day-of-week patterns. When there is too little history, it uses baseline estimates.",
  },
  {
    q: "How are NGOs and Volunteers verified?",
    a: "All non-profit organizations submit official government registration certificates (e.g. 12A/80G or equivalent), which are manually verified by platform administrators before they can claim surplus food.",
  },
];

const Home = () => {
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState(null);
  const [siteSettings, setSiteSettings] = useState({
    platformName: "Food Loop",
    tagline: "Close the Loop on Hunger & Food Waste",
    subheading:
      "Connecting surplus food from commercial kitchens, restaurants, and event venues to verified community shelters — with real-time GPS dispatch and tamper-proof QR handoffs.",
    announcementText: "Food Loop 2.0 · Demand Forecasting & QR Verification Live",
    announcementEnabled: true,
    emergencyNotice: "",
    emergencyNoticeActive: false,
  });

  useEffect(() => {
    api
      .get("/admin/settings")
      .then((res) => {
        if (res.data?.settings) {
          setSiteSettings(res.data.settings);
        }
      })
      .catch(() => { });
  }, []);

  const toggleFaq = (idx) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* EMERGENCY CRISIS NOTICE BANNER IF ACTIVATED BY ADMIN */}
      {siteSettings.emergencyNoticeActive && siteSettings.emergencyNotice && (
        <div className="bg-orange-600 text-white py-2.5 px-4 text-xs sm:text-sm font-semibold text-center flex items-center justify-center gap-2 shadow-sm animate-pulse">
          <span>🚨</span>
          <span>{siteSettings.emergencyNotice}</span>
        </div>
      )}

      {/* HERO SECTION */}
      <div className="relative overflow-hidden bg-gradient-to-b from-emerald-50/70 via-white to-gray-50/40 border-b border-gray-100">
        <BackgroundPattern tint="#16A34A" icon="leaf" density={14} />

        <div className="relative max-w-5xl mx-auto px-4 pt-16 pb-20 text-center">
          {/* Announcement Tag */}
          {siteSettings.announcementEnabled && siteSettings.announcementText && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/80 border border-emerald-200 text-emerald-800 text-xs font-semibold mb-6 shadow-xs">
              <span className="animate-pulse">✨</span>
              <span>{siteSettings.announcementText}</span>
            </div>
          )}

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-6xl font-black text-gray-900 tracking-tight leading-[1.15] mb-5">
            {siteSettings.tagline}
          </h1>

          {/* Subtitle */}
          <p className="text-gray-600 text-base sm:text-lg max-w-2xl mx-auto mb-8 leading-relaxed">
            {siteSettings.subheading}
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            {user ? (
              <Link to={roleHome[user.role] || "/"} className="btn-primary !px-7 !py-3.5 text-base flex items-center gap-2 shadow-md">
                <span>Go to My Dashboard</span>
                <span>→</span>
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn-primary !px-7 !py-3.5 text-base flex items-center gap-2 shadow-md">
                  <span>Start Donating / Rescuing</span>
                  <span>→</span>
                </Link>
                <Link to="/login" className="btn-secondary !px-6 !py-3.5 text-base">
                  Sign In to Account
                </Link>
              </>
            )}
            <Link to="/impact" className="text-xs font-semibold text-brand-700 hover:text-brand-800 underline sm:ml-2">
              Explore Platform Impact
            </Link>
          </div>

          {/* Live Stats Ribbon */}
          <div className="mt-14 pt-8 border-t border-gray-200/60 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-2xl border border-gray-100 shadow-xs">
              <span className="text-2xl sm:text-3xl font-black text-brand-700 block">3,500+</span>
              <span className="text-xs text-gray-500 font-medium">Meals Rescued</span>
            </div>
            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-2xl border border-gray-100 shadow-xs">
              <span className="text-2xl sm:text-3xl font-black text-emerald-700 block">40+</span>
              <span className="text-xs text-gray-500 font-medium">Verified NGOs</span>
            </div>
            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-2xl border border-gray-100 shadow-xs">
              <span className="text-2xl sm:text-3xl font-black text-orange-600 block">100%</span>
              <span className="text-xs text-gray-500 font-medium">QR Chain Verified</span>
            </div>
            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-2xl border border-gray-100 shadow-xs">
              <span className="text-2xl sm:text-3xl font-black text-teal-700 block">&lt; 15m</span>
              <span className="text-xs text-gray-500 font-medium">Average Match Time</span>
            </div>
          </div>
        </div>
      </div>

      {/* CORE INNOVATION SPOTLIGHT: DEMAND FORECASTING & QR VERIFICATION */}
      <div className="max-w-6xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-700 bg-brand-50 px-3 py-1 rounded-full border border-brand-200">
            Intelligent Infrastructure
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-gray-900 mt-3 mb-2">
            Engineered for Transparency & Impact
          </h2>
          <p className="text-sm text-gray-500">
            Traditional food recovery relies on slow phone calls and uncertain logistics. Food Loop automates forecasting and handoff security.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Card 1: Demand Forecasting */}
          <div className="card-premium p-6 sm:p-8 flex flex-col justify-between border-2 hover:border-brand-200 transition-colors">
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <span className="text-3xl">📊</span>
                <div>
                  <span className="text-[11px] font-bold text-brand-700 uppercase tracking-wider">Historical Demand Patterns</span>
                  <h3 className="text-xl font-bold text-gray-900">Food Demand Forecasting</h3>
                </div>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed mb-6">
                Use historical demand and day-of-week patterns to help food hosts plan surplus meals for nearby communities.
              </p>

              {/* Mini Preview Box */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200/80 space-y-2 text-xs">
                <div className="flex justify-between items-center text-gray-700">
                  <span className="font-semibold flex items-center gap-1.5">
                    <span>📍</span> City Light, Surat
                  </span>
                  <span className="bg-red-100 text-red-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                    High Demand Forecast
                  </span>
                </div>
                <div className="flex justify-between items-center text-gray-500 pt-1 border-t border-gray-200/60">
                  <span>Anticipated Requirement:</span>
                  <span className="font-bold text-brand-700">60 Meal Packets (Tomorrow)</span>
                </div>
                <div className="flex justify-between items-center text-gray-500">
                  <span>Confidence Score:</span>
                  <span className="font-semibold text-emerald-700">91.4% (Trained Model)</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100">
              <Link to="/register" className="text-xs font-bold text-brand-700 hover:text-brand-800 flex items-center gap-1">
                <span>View Demand Dashboard in Host Portal</span>
                <span>→</span>
              </Link>
            </div>
          </div>

          {/* Card 2: QR-Based Verification */}
          <div className="card-premium p-6 sm:p-8 flex flex-col justify-between border-2 hover:border-emerald-200 transition-colors">
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <span className="text-3xl">📱</span>
                <div>
                  <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Chain of Custody</span>
                  <h3 className="text-xl font-bold text-gray-900">QR-Based Donation Verification</h3>
                </div>
              </div>
              <p className="text-sm text-gray-600 leading-relaxed mb-6">
                Every surplus meal receives an encrypted digital tracking passport. Carriers scan the host's QR code at pickup to verify food safety and quantity, and scan again upon delivery to prevent fraud or diversion.
              </p>

              {/* Mini Preview Box */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-200/80 space-y-2 text-xs font-mono">
                <div className="flex justify-between items-center text-gray-700">
                  <span className="font-bold text-brand-700">FR-2026-X8B9K2</span>
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full font-sans">
                    Fully Verified
                  </span>
                </div>
                <div className="text-[11px] text-gray-500 font-sans space-y-1 pt-1 border-t border-gray-200/60">
                  <p>✅ Stage 1: Verified Pickup from Green Leaf Restaurant</p>
                  <p>✅ Stage 2: Verified Delivery to Seva Foundation</p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100">
              <Link to="/register" className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
                <span>Try Live QR Camera Scanner in NGO Portal</span>
                <span>→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* HOW THE FOOD LOOP WORKS (CYCLIC 4-STEP PROCESS) */}
      <div className="max-w-6xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-orange-600 bg-orange-50 px-3 py-1 rounded-full border border-orange-200">
            Simple 4-Step Cycle
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-3 mb-2">
            How The Food Loop Closes the Gap
          </h2>
          <p className="text-sm text-gray-500">
            From excess kitchen supply to someone's dinner plate in four coordinated steps.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="card-premium p-6 relative">
            <span className="text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg border border-brand-200 inline-block mb-3">
              Step 01
            </span>
            <div className="text-3xl mb-3">🍲</div>
            <h3 className="font-bold text-base text-gray-900 mb-1">Host Posts Surplus</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Restaurant or caterer inputs food name, plate count, and expiry. A unique QR passport is generated instantly.
            </p>
          </div>

          <div className="card-premium p-6 relative">
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 inline-block mb-3">
              Step 02
            </span>
            <div className="text-3xl mb-3">📡</div>
            <h3 className="font-bold text-base text-gray-900 mb-1">Smart Radius Match</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Nearby verified NGOs within 25 km are pinged in real-time. Highest deficit shelters claim the donation with 1 tap.
            </p>
          </div>

          <div className="card-premium p-6 relative">
            <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-200 inline-block mb-3">
              Step 03
            </span>
            <div className="text-3xl mb-3">🚴</div>
            <h3 className="font-bold text-base text-gray-900 mb-1">QR Pickup Check-in</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Volunteer arrives at kitchen and scans the host QR code. Food condition is confirmed and status becomes "Picked Up".
            </p>
          </div>

          <div className="card-premium p-6 relative">
            <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200 inline-block mb-3">
              Step 04
            </span>
            <div className="text-3xl mb-3">🎉</div>
            <h3 className="font-bold text-base text-gray-900 mb-1">QR Delivery Verified</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Shelter scans to verify receipt. Meals are distributed immediately to individuals in need and logged on the public ledger.
            </p>
          </div>
        </div>
      </div>

      {/* THREE ROLES BREAKDOWN */}
      <div className="bg-gray-50/80 border-y border-gray-200/80 py-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              Built for Every Pillar of the Food Ecosystem
            </h2>
            <p className="text-sm text-gray-500 mt-2">
              Choose your role and start making an impact in under two minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-3xl mb-3 block">🏪</span>
                <h3 className="text-lg font-bold text-gray-900 mb-2">For Food Hosts</h3>
                <p className="text-xs text-gray-500 leading-relaxed mb-4">
                  Hotels, restaurants, bakeries, corporate cafeterias, and wedding caterers. Convert surplus into tax-deductible social impact rather than landfill waste.
                </p>
                <ul className="text-xs text-gray-600 space-y-1.5 mb-6">
                  <li>✓ 1-Click GPS location posting</li>
                  <li>✓ Downloadable & printable QR badges</li>
                  <li>✓ Demand forecast recommendations</li>
                </ul>
              </div>
              <Link to="/register" className="btn-primary !py-2 text-xs text-center block">
                Join as a Host
              </Link>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-3xl mb-3 block">🏢</span>
                <h3 className="text-lg font-bold text-gray-900 mb-2">For NGOs & Shelters</h3>
                <p className="text-xs text-gray-500 leading-relaxed mb-4">
                  Registered charities, child care shelters, old age homes, and community soup kitchens. Get alerted the moment nutritious food is available nearby.
                </p>
                <ul className="text-xs text-gray-600 space-y-1.5 mb-6">
                  <li>✓ Live radius notifications</li>
                  <li>✓ In-app camera QR verifier</li>
                  <li>✓ Post community food demand requests</li>
                </ul>
              </div>
              <Link to="/register" className="btn-secondary !py-2 text-xs text-center block">
                Register Verified NGO
              </Link>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-3xl mb-3 block">🚴</span>
                <h3 className="text-lg font-bold text-gray-900 mb-2">For Volunteer Carriers</h3>
                <p className="text-xs text-gray-500 leading-relaxed mb-4">
                  Bike riders, motorists, and community volunteers who want to spend 30 minutes transporting meals from donor to shelter.
                </p>
                <ul className="text-xs text-gray-600 space-y-1.5 mb-6">
                  <li>✓ Turn-by-turn route maps</li>
                  <li>✓ Rapid QR check-in & OTP backup</li>
                  <li>✓ Personal impact score & badges</li>
                </ul>
              </div>
              <Link to="/register" className="btn-secondary !py-2 text-xs text-center block">
                Volunteer with Food Loop
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* FREQUENTLY ASKED QUESTIONS */}
      <div className="max-w-4xl mx-auto px-4">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Frequently Asked Questions
          </h2>
          <p className="text-xs text-gray-400 mt-1">Everything you need to know about Food Loop</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div
              key={idx}
              className="card-premium p-4 cursor-pointer hover:border-gray-200 transition-colors"
              onClick={() => toggleFaq(idx)}
            >
              <div className="flex items-center justify-between text-sm font-bold text-gray-900">
                <span>{faq.q}</span>
                <span className="text-brand-600 text-base">{openFaq === idx ? "−" : "+"}</span>
              </div>
              {openFaq === idx && (
                <p className="text-xs text-gray-600 leading-relaxed mt-2.5 pt-2.5 border-t border-gray-100 animate-in fade-in">
                  {faq.a}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* FINAL CALL TO ACTION */}
      <div className="max-w-6xl mx-auto px-4">
        <div className="bg-gradient-to-r from-emerald-600 via-brand-600 to-teal-800 rounded-3xl p-8 sm:p-12 text-white text-center shadow-xl relative overflow-hidden">
          <div className="relative z-10 max-w-2xl mx-auto space-y-4">
            <span className="text-3xl">🍲</span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Ready to Close the Loop in Your City?
            </h2>
            <p className="text-emerald-100 text-sm sm:text-base leading-relaxed">
              Every surplus plate saved is a hungry family nourished. Sign up today and connect with verified partners in your neighborhood.
            </p>
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/register"
                className="bg-white text-brand-800 hover:bg-emerald-50 font-bold px-6 py-3 rounded-xl shadow-md transition-all text-sm w-full sm:w-auto"
              >
                <span style={{ color: "black" }}>Join Food Loop Free</span>
              </Link>
              <Link
                to="/impact"
                className="bg-white/20 hover:bg-white/30 text-white font-medium px-6 py-3 rounded-xl border border-white/30 transition-all text-sm w-full sm:w-auto"
              >
                Explore Live Data
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
