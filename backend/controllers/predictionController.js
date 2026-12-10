const predictionService = require("../services/demandPredictionService");
const FoodRequest = require("../models/FoodRequest");

/**
 * GET /api/prediction/demand-forecast
 * Query params: forecastDays (default 7), targetArea
 */
const getDemandForecast = async (req, res) => {
  try {
    const forecastDays = Math.min(14, Math.max(1, parseInt(req.query.forecastDays) || 7));
    const targetArea = req.query.targetArea || null;

    const forecast = await predictionService.getForecast({
      forecastDays,
      targetArea,
    });

    res.json({
      success: true,
      forecast,
    });
  } catch (err) {
    console.error("Demand forecast error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to generate food demand predictions",
      error: err.message,
    });
  }
};

/**
 * POST /api/prediction/seed-sample-history
 * Seed 30 days of realistic history for forecast demo and validation
 */
const seedSampleHistory = async (req, res) => {
  try {
    const result = await predictionService.seedRichHistory();
    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error("Seed history error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to seed historical data",
      error: err.message,
    });
  }
};

/**
 * GET /api/prediction/requests
 * Get food requests
 */
const getFoodRequests = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === "ngo") {
      // NGO can view their own or all open requests
      if (req.query.mine === "true") {
        filter.ngo = req.user._id;
      }
    }
    const requests = await FoodRequest.find(filter)
      .populate("ngo", "name phone email")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, requests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/prediction/requests
 * NGO creates a food request
 */
const createFoodRequest = async (req, res) => {
  try {
    const { requestedMeals, targetArea, foodCategory, mealType, urgency, neededByDate, notes } = req.body;

    if (!requestedMeals || !targetArea) {
      return res.status(400).json({ message: "requestedMeals and targetArea are required" });
    }

    const request = await FoodRequest.create({
      ngo: req.user._id,
      organizationName: req.user.ngoDetails?.orgName || req.user.name,
      targetArea,
      location: req.user.location || { type: "Point", coordinates: [0, 0] },
      requestedMeals: Number(requestedMeals),
      foodCategory: foodCategory || "Veg",
      mealType: mealType || "Cooked Meals",
      urgency: urgency || "normal",
      neededByDate: neededByDate ? new Date(neededByDate) : new Date(Date.now() + 86400000),
      notes: notes || "",
    });

    res.status(201).json({ success: true, request });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getDemandForecast,
  seedSampleHistory,
  getFoodRequests,
  createFoodRequest,
};
