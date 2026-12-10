const mongoose = require("mongoose");

const siteSettingSchema = new mongoose.Schema(
  {
    platformName: { type: String, default: "Food Loop" },
    tagline: { type: String, default: "Close the Loop on Hunger & Food Waste" },
    subheading: {
      type: String,
      default:
        "Connecting surplus food from commercial kitchens, restaurants, and event venues to verified community shelters — with real-time GPS dispatch and tamper-proof QR handoffs.",
    },
    announcementText: {
      type: String,
      default: "Food Loop 2.0 · Demand Forecasting & QR Verification Live",
    },
    announcementEnabled: { type: Boolean, default: true },
    emergencyNotice: { type: String, default: "" },
    emergencyNoticeActive: { type: Boolean, default: false },
    contactEmail: { type: String, default: "contact@foodloop.org" },
    contactPhone: { type: String, default: "+91 90000 00000" },
    matchRadiusKm: { type: Number, default: 25 },
    defaultExpiryHours: { type: Number, default: 4 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SiteSetting", siteSettingSchema);
