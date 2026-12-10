const express = require("express");
const router = express.Router();
const { protect, authorize, requireVerified } = require("../middleware/auth");
const ctrl = require("../controllers/qrController");

// Lookup donation by QR code / tracking code
router.get("/lookup/:code", protect, ctrl.lookupDonation);

// QR Pickup verification (NGO, Volunteer, Admin)
router.post(
  "/verify-pickup",
  protect,
  authorize("ngo", "volunteer", "admin"),
  requireVerified,
  ctrl.verifyPickup
);

// QR Delivery verification (NGO, Volunteer, Admin)
router.post(
  "/verify-delivery",
  protect,
  authorize("ngo", "volunteer", "admin"),
  requireVerified,
  ctrl.verifyDelivery
);

// Donation journey timeline & audit log
router.get("/timeline/:id", protect, ctrl.getDonationTimeline);

// Admin verifications overview
router.get(
  "/admin/verifications",
  protect,
  authorize("admin"),
  ctrl.getAdminVerifications
);

module.exports = router;

