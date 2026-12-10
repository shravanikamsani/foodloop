const express = require("express");
const router = express.Router();
const { protect, authorize, requireVerified } = require("../middleware/auth");
const ctrl = require("../controllers/predictionController");

// Demand prediction forecast (accessible to hosts, NGOs, and admins)
router.get("/demand-forecast", protect, ctrl.getDemandForecast);

// Seed realistic sample history for demo & verification
router.post("/seed-sample-history", protect, ctrl.seedSampleHistory);

// NGO food requests
router.get("/requests", protect, ctrl.getFoodRequests);
router.post("/requests", protect, authorize("ngo"), requireVerified, ctrl.createFoodRequest);

module.exports = router;

