const express = require("express");

const router = express.Router();

const {
  protect,
  authorize,
  requireVerified,
} = require("../middleware/auth");

const upload = require("../middleware/upload");

const ctrl = require("../controllers/donationController");

// ======================================================
// HOST
// Create a new food donation
// ======================================================
router.post(
  "/",
  protect,
  authorize("host"),
  upload.single("photo"),
  ctrl.createDonation
);

// ======================================================
// NGO
// Get nearby pending donations
// ======================================================
router.get(
  "/nearby",
  protect,
  authorize("ngo"),
  requireVerified,
  ctrl.getNearbyDonations
);

// ======================================================
// ALL ROLES
// Get my donations
// ======================================================
router.get(
  "/mine",
  protect,
  ctrl.getMyDonations
);

// ======================================================
// VOLUNTEER
// Browse open transportation offers
// ======================================================
router.get(
  "/volunteers/offers",
  protect,
  authorize("volunteer"),
  requireVerified,
  ctrl.getTransportationOffers
);

// ======================================================
// SINGLE DONATION
// Get donation details
// ======================================================
router.get(
  "/:id",
  protect,
  ctrl.getDonationById
);

// ======================================================
// NGO
// Accept a pending donation
// ======================================================
router.put(
  "/:id/accept",
  protect,
  authorize("ngo"),
  requireVerified,
  ctrl.acceptDonation
);

// ======================================================
// NGO
// Post a transportation offer for a donation
// ======================================================
router.put(
  "/:id/offer-transportation",
  protect,
  authorize("ngo"),
  requireVerified,
  ctrl.offerTransportation
);

// ======================================================
// VOLUNTEER
// Accept an open transportation offer
// ======================================================
router.put(
  "/:id/accept-transport-offer",
  protect,
  authorize("volunteer"),
  requireVerified,
  ctrl.acceptTransportationOffer
);

// ======================================================
// VOLUNTEER
// Confirm assigned task
// Host will receive pickup OTP
// ======================================================
router.put(
  "/:id/confirm-assignment",
  protect,
  authorize("volunteer"),
  requireVerified,
  ctrl.confirmAssignment
);

// ======================================================
// VOLUNTEER
// Update live location
// ======================================================
router.put(
  "/:id/location",
  protect,
  authorize("volunteer"),
  requireVerified,
  ctrl.updateVolunteerLocation
);

// ======================================================
// VOLUNTEER
// Verify pickup using host OTP
// ======================================================
router.put(
  "/:id/verify-pickup",
  protect,
  authorize("volunteer"),
  requireVerified,
  upload.single("photo"),
  ctrl.verifyPickup
);

// ======================================================
// VOLUNTEER
// Mark food as delivered to NGO
// ======================================================
router.put(
  "/:id/deliver",
  protect,
  authorize("volunteer"),
  requireVerified,
  ctrl.markDelivered
);

// ======================================================
// NGO
// Confirm receipt of a delivered donation
// ======================================================
router.put(
  "/:id/confirm-receipt",
  protect,
  authorize("ngo"),
  requireVerified,
  ctrl.confirmReceipt
);

module.exports = router;