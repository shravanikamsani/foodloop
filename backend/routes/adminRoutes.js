const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/auth");
const ctrl = require("../controllers/adminController");

// Public/Read-only settings for website
router.get("/settings", ctrl.getSiteSettings);

// Admin-only management endpoints
router.put("/settings", protect, authorize("admin"), ctrl.updateSiteSettings);
router.get("/pending-verifications", protect, authorize("admin"), ctrl.getPendingVerifications);
router.get("/ngos", protect, authorize("admin"), ctrl.getNGOs);
router.put("/verify/:userId", protect, authorize("admin"), ctrl.verifyUser);
router.put("/reject/:userId", protect, authorize("admin"), ctrl.rejectUser);
router.put("/toggle-active/:userId", protect, authorize("admin"), ctrl.toggleUserActive);
router.get("/users", protect, authorize("admin"), ctrl.getAllUsers);
router.get("/donations", protect, authorize("admin"), ctrl.getAllDonations);
router.delete("/donations/:id", protect, authorize("admin"), ctrl.deleteDonation);

module.exports = router;
