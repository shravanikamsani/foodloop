const mongoose = require("mongoose");

const journeyLogSchema = new mongoose.Schema(
  {
    stage: {
      type: String,
      enum: [
        "created",
        "accepted",
        "assigned",
        "picked_up",
        "delivered",
        "receipt_confirmed",
        "cancelled",
        "expired",
      ],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorRole: { type: String, default: "" },
    method: { type: String, enum: ["qr", "manual", "otp", "system"], default: "system" },
    details: { type: String, default: "" },
  },
  { _id: true }
);

const donationSchema = new mongoose.Schema(
  {
    host: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    category: { type: String, required: true },
    foodType: { type: String, required: true },
    foodCategory: { type: String, enum: ["Veg", "Non-Veg"], required: true },
    quantity: { type: String, required: true },

    description: { type: String, default: "" },
    photoUrl: { type: String, default: "" },

    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: { type: [Number], required: true }, // [lng, lat]
      address: { type: String, default: "" },
    },

    status: {
      type: String,
      enum: [
        "pending", // just posted, waiting for an NGO
        "accepted", // an NGO has claimed it (first-accept-wins)
        "assigned", // a volunteer has been assigned
        "picked_up", // volunteer/NGO collected it from host (QR/OTP verified)
        "delivered", // delivered to the NGO (QR verified)
        "cancelled",
        "expired",
      ],
      default: "pending",
    },

    ngo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    volunteer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    transportationCharge: { type: Number, min: 0, default: 0 },
    transportationOfferOpen: { type: Boolean, default: false },
    assignmentConfirmed: { type: Boolean, default: false },

    // QR & Verification fields
    trackingCode: { type: String, sparse: true, index: true },
    verificationToken: { type: String, sparse: true, index: true },
    qrCodeData: { type: String, default: "" },

    pickupVerification: {
      verified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      method: { type: String, enum: ["qr", "manual", "otp"], default: "qr" },
      notes: { type: String, default: "" },
    },

    deliveryVerification: {
      verified: { type: Boolean, default: false },
      verifiedAt: { type: Date },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      method: { type: String, enum: ["qr", "manual"], default: "qr" },
      notes: { type: String, default: "" },
    },

    journeyLogs: [journeyLogSchema],

    // Legacy OTP support
    otp: { type: String, default: null },
    pickupPhotoUrl: { type: String, default: "" },

    // Simple numeric estimate used for the impact dashboard (kg)
    estimatedWeightKg: { type: Number, default: 5 },

    // Live volunteer location updates
    volunteerLocation: {
      coordinates: { type: [Number], default: [0, 0] },
      updatedAt: { type: Date },
    },

    acceptedAt: Date,
    assignedAt: Date,
    pickedUpAt: Date,
    deliveredAt: Date,
    receivedAt: Date,
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

donationSchema.index({ location: "2dsphere" });
donationSchema.index({ createdAt: -1 });
donationSchema.index({ status: 1 });

module.exports = mongoose.model("Donation", donationSchema);
