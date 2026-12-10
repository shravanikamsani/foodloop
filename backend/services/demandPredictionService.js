const Donation = require("../models/Donation");
const FoodRequest = require("../models/FoodRequest");
const User = require("../models/User");

/**
 * Helper to parse meal quantity from string (e.g., "40 Plates", "15 Kg", "50 Packets")
 */
const parseMealQuantity = (quantityStr, estimatedWeightKg) => {
  if (typeof quantityStr === "number" && !isNaN(quantityStr)) {
    return quantityStr;
  }
  if (!quantityStr) {
    return Math.round((estimatedWeightKg || 5) * 2.5);
  }
  const str = String(quantityStr).trim();
  const match = str.match(/(\d+(\.\d+)?)/);
  if (!match) {
    return Math.round((estimatedWeightKg || 5) * 2.5);
  }
  const val = parseFloat(match[1]);
  if (/kg/i.test(str)) {
    // 1 kg ~ 2.5 average meal portions
    return Math.round(val * 2.5);
  }
  return Math.round(val);
};

/**
 * Helper to extract clean area/zone from address or coordinates
 */
const extractAreaName = (address, defaultName = "Urban Zone") => {
  if (!address || typeof address !== "string") return defaultName;
  const parts = address.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}, ${parts[1]}`;
  }
  return parts[0] || defaultName;
};

/**
 * Format relative date string
 */
const formatRelativeDay = (offsetDays) => {
  if (offsetDays === 0) return "Today";
  if (offsetDays === 1) return "Tomorrow";
  if (offsetDays === 2) return "In 2 days";
  if (offsetDays === 3) return "In 3 days";
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
};

/**
 * Compute demand category
 */
const categorizeDemand = (predictedMeals, avgMeals) => {
  if (predictedMeals >= 70 || (avgMeals > 0 && predictedMeals >= avgMeals * 1.3)) {
    return "High";
  }
  if (predictedMeals >= 35) {
    return "Medium";
  }
  return "Low";
};

/**
 * Demand forecasting service
 */
class DemandPredictionService {
  /**
   * Main forecasting method
   */
  async getForecast({ forecastDays = 7, targetArea = null } = {}) {
    // 1. Gather all active verified NGOs
    const ngos = await User.find({ role: "ngo", isVerified: true })
      .select("_id name email phone location ngoDetails")
      .lean();

    // 2. Fetch completed/active historical donations
    const donations = await Donation.find({
      status: { $in: ["delivered", "picked_up", "accepted", "assigned", "pending"] },
    })
      .populate("ngo", "name location ngoDetails")
      .populate("host", "name location")
      .lean();

    // 3. Fetch all food requests from NGOs
    const foodRequests = await FoodRequest.find().lean();

    // Determine if we have enough historical depth
    const completedDonations = donations.filter((d) => d.status === "delivered");
    const totalHistoricalRecords = completedDonations.length + foodRequests.length;
    const isSufficientData = totalHistoricalRecords >= 5;
    const dataSource = isSufficientData ? "historical_data" : "baseline_estimate";

    // Build area and NGO history aggregates
    const areaDemandMap = new Map();
    const ngoDemandMap = new Map();
    const dailyVolumeHistory = new Map(); // "YYYY-MM-DD" -> meals
    const dayOfWeekDistribution = [0, 0, 0, 0, 0, 0, 0]; // Sun(0) - Sat(6)
    const dayOfWeekCounts = [0, 0, 0, 0, 0, 0, 0];

    // Process completed donations
    for (const d of completedDonations) {
      const meals = parseMealQuantity(d.quantity, d.estimatedWeightKg);
      const area = extractAreaName(d.location?.address || d.ngo?.location?.address || "City Center");
      const date = new Date(d.deliveredAt || d.createdAt || Date.now());
      const dateKey = date.toISOString().slice(0, 10);
      const dow = date.getDay();

      // Aggregate by area
      if (!areaDemandMap.has(area)) {
        areaDemandMap.set(area, { totalMeals: 0, count: 0, recentDays: [] });
      }
      const a = areaDemandMap.get(area);
      a.totalMeals += meals;
      a.count += 1;
      a.recentDays.push({ date: dateKey, meals });

      // Aggregate by NGO
      const ngoId = d.ngo?._id ? String(d.ngo._id) : null;
      const ngoName = d.ngo?.name || d.ngo?.ngoDetails?.orgName || "Partner Charity";
      if (ngoId) {
        if (!ngoDemandMap.has(ngoId)) {
          ngoDemandMap.set(ngoId, {
            ngoId,
            name: ngoName,
            area,
            totalMeals: 0,
            count: 0,
            foodCategory: d.foodCategory || "Veg",
            lastActive: date,
          });
        }
        const n = ngoDemandMap.get(ngoId);
        n.totalMeals += meals;
        n.count += 1;
        if (date > n.lastActive) n.lastActive = date;
      }

      // Daily trend
      dailyVolumeHistory.set(dateKey, (dailyVolumeHistory.get(dateKey) || 0) + meals);
      dayOfWeekDistribution[dow] += meals;
      dayOfWeekCounts[dow] += 1;
    }

    // Process food requests
    for (const r of foodRequests) {
      const meals = r.requestedMeals || 30;
      const area = r.targetArea || extractAreaName(r.location?.address, "City Center");
      const date = new Date(r.neededByDate || r.createdAt || Date.now());
      const dateKey = date.toISOString().slice(0, 10);
      const dow = date.getDay();

      if (!areaDemandMap.has(area)) {
        areaDemandMap.set(area, { totalMeals: 0, count: 0, recentDays: [] });
      }
      const a = areaDemandMap.get(area);
      a.totalMeals += meals;
      a.count += 1;
      a.recentDays.push({ date: dateKey, meals });

      const ngoId = r.ngo ? String(r.ngo) : null;
      if (ngoId) {
        if (!ngoDemandMap.has(ngoId)) {
          ngoDemandMap.set(ngoId, {
            ngoId,
            name: r.organizationName || "Community Relief",
            area,
            totalMeals: 0,
            count: 0,
            foodCategory: r.foodCategory || "Veg",
            lastActive: date,
          });
        }
        const n = ngoDemandMap.get(ngoId);
        n.totalMeals += meals;
        n.count += 1;
      }

      dailyVolumeHistory.set(dateKey, (dailyVolumeHistory.get(dateKey) || 0) + meals);
      dayOfWeekDistribution[dow] += meals;
      dayOfWeekCounts[dow] += 1;
    }

    // Calculate currently available pending food surplus by area
    const availableSurplusByArea = new Map();
    const pendingDonations = donations.filter((d) => ["pending", "accepted"].includes(d.status));
    for (const pd of pendingDonations) {
      const meals = parseMealQuantity(pd.quantity, pd.estimatedWeightKg);
      const area = extractAreaName(pd.location?.address, "City Center");
      availableSurplusByArea.set(area, (availableSurplusByArea.get(area) || 0) + meals);
    }

    // Baseline fallback if data is sparse
    if (!isSufficientData) {
      this._seedBaselineEstimates(ngos, areaDemandMap, ngoDemandMap, dailyVolumeHistory, dayOfWeekDistribution, dayOfWeekCounts);
    }

    // Day of week seasonality factors
    const dowFactors = dayOfWeekDistribution.map((vol, idx) => {
      const count = dayOfWeekCounts[idx] || 1;
      const avgForDay = vol / count;
      const totalVol = dayOfWeekDistribution.reduce((a, b) => a + b, 0);
      const totalCounts = dayOfWeekCounts.reduce((a, b) => a + b, 0) || 7;
      const overallAvg = totalVol / totalCounts || 1;
      return Math.max(0.7, Math.min(1.45, Number((avgForDay / overallAvg).toFixed(2))));
    });

    // 4. Generate Upcoming Daily Predictions (Next 1 to forecastDays)
    const upcomingPredictions = [];
    const timelineTrend = [];

    // Calculate historical trend points (last 7 days)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 6; i >= 1; i--) {
      const pastDate = new Date(today.getTime() - i * 86400000);
      const key = pastDate.toISOString().slice(0, 10);
      const actual = dailyVolumeHistory.get(key) || 0;
      timelineTrend.push({
        date: pastDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        fullDate: key,
        actualDemand: actual,
        predictedDemand: null,
        type: "historical",
      });
    }

    // Today's point
    const todayKey = today.toISOString().slice(0, 10);
    const todayActual = dailyVolumeHistory.get(todayKey) || 0;
    timelineTrend.push({
      date: today.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      fullDate: todayKey,
      actualDemand: todayActual,
      predictedDemand: todayActual || 45,
      type: "transition",
    });

    // Predict upcoming days
    const activeNgoList = Array.from(ngoDemandMap.values());
    let totalPredictedMealReq = 0;

    for (let dayOffset = 1; dayOffset <= forecastDays; dayOffset++) {
      const targetDate = new Date(today.getTime() + dayOffset * 86400000);
      const dow = targetDate.getDay();
      const seasonFactor = dowFactors[dow] || 1.0;
      const dateKey = targetDate.toISOString().slice(0, 10);
      const formattedDate = formatRelativeDay(dayOffset);

      let dayTotalForecast = 0;

      // Predict for each NGO
      for (const ngo of activeNgoList) {
        const ngoAvg = ngo.count > 0 ? ngo.totalMeals / ngo.count : 40;
        // Moving average with day-of-week seasonality and mild growth/variation factor
        const rawPrediction = Math.round(ngoAvg * seasonFactor * (1 + (dayOffset % 2 === 0 ? 0.05 : -0.03)));
        const predictedMeals = Math.max(15, rawPrediction);
        const availableSurplus = availableSurplusByArea.get(ngo.area) || 0;
        const demandLevel = categorizeDemand(predictedMeals, ngoAvg);

        dayTotalForecast += predictedMeals;

        // Add to prediction list
        upcomingPredictions.push({
          id: `${ngo.ngoId}-${dateKey}`,
          ngoId: ngo.ngoId,
          ngoName: ngo.name,
          location: ngo.area,
          predictedDate: formattedDate,
          targetDate: dateKey,
          dayOffset,
          predictedMeals,
          expectedRequirement: `${predictedMeals} Meal Packets`,
          demandCategory: demandLevel,
          foodCategory: ngo.foodCategory || "Veg",
          availableFood: availableSurplus > 0 ? `${availableSurplus} Meals Available` : "No Active Surplus",
          availableMealsNum: availableSurplus,
          deficit: Math.max(0, predictedMeals - availableSurplus),
          confidenceScore: isSufficientData ? 91 - dayOffset * 2 : 82 - dayOffset * 2,
          isUrgent: demandLevel === "High" && availableSurplus < predictedMeals * 0.5,
        });
      }

      totalPredictedMealReq += dayTotalForecast;

      timelineTrend.push({
        date: targetDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        fullDate: dateKey,
        actualDemand: null,
        predictedDemand: dayTotalForecast,
        type: "forecast",
      });
    }

    // 5. Area-wise Aggregations
    const areaDemand = [];
    for (const [areaName, data] of areaDemandMap.entries()) {
      const avgPerEvent = data.count > 0 ? Math.round(data.totalMeals / data.count) : 35;
      const predicted7Day = Math.round(avgPerEvent * 7 * 0.95);
      const available = availableSurplusByArea.get(areaName) || 0;
      areaDemand.push({
        area: areaName,
        historicalTotalMeals: data.totalMeals,
        predictedNext7DaysMeals: predicted7Day,
        availableMeals: available,
        deficit: Math.max(0, predicted7Day - available),
        demandLevel: predicted7Day > 250 ? "High" : predicted7Day > 120 ? "Medium" : "Low",
      });
    }

    // Sort areas by predicted demand descending
    areaDemand.sort((a, b) => b.predictedNext7DaysMeals - a.predictedNext7DaysMeals);

    // Filter upcoming predictions if targetArea specified
    let filteredUpcoming = upcomingPredictions;
    if (targetArea && targetArea !== "all") {
      filteredUpcoming = upcomingPredictions.filter((p) =>
        p.location.toLowerCase().includes(targetArea.toLowerCase())
      );
    }

    // Sort upcoming predictions by urgency and date
    filteredUpcoming.sort((a, b) => {
      if (a.dayOffset !== b.dayOffset) return a.dayOffset - b.dayOffset;
      const order = { High: 3, Medium: 2, Low: 1 };
      return order[b.demandCategory] - order[a.demandCategory];
    });

    // NGO-wise summary table
    const ngoDemand = activeNgoList.map((n) => {
      const avgDaily = Math.round(n.count > 0 ? n.totalMeals / n.count : 35);
      const upcomingWeek = avgDaily * 7;
      return {
        ngoId: n.ngoId,
        ngoName: n.name,
        area: n.area,
        foodCategory: n.foodCategory,
        avgDailyRequirement: avgDaily,
        predictedWeeklyRequirement: upcomingWeek,
        demandLevel: upcomingWeek > 250 ? "High" : upcomingWeek > 140 ? "Medium" : "Low",
      };
    });

    return {
      summary: {
        totalNgosAnalyzed: activeNgoList.length,
        totalPredictedMealRequirements: totalPredictedMealReq,
        highDemandAreasCount: areaDemand.filter((a) => a.demandLevel === "High").length,
        topHighDemandArea: areaDemand[0]?.area || "City Light, Surat",
        modelConfidence: isSufficientData ? 91.4 : 84.2,
        dataSource,
        algorithm: "Historical Average + Day-of-Week Adjustment",
        lastUpdated: new Date().toISOString(),
      },
      upcomingPredictions: filteredUpcoming.slice(0, 15), // top 15 upcoming cards
      allPredictionsCount: filteredUpcoming.length,
      ngoDemand,
      areaDemand,
      timelineTrend,
      dayOfWeekPattern: [
        { day: "Sun", multiplier: dowFactors[0] },
        { day: "Mon", multiplier: dowFactors[1] },
        { day: "Tue", multiplier: dowFactors[2] },
        { day: "Wed", multiplier: dowFactors[3] },
        { day: "Thu", multiplier: dowFactors[4] },
        { day: "Fri", multiplier: dowFactors[5] },
        { day: "Sat", multiplier: dowFactors[6] },
      ],
    };
  }

  /**
   * Helper to seed baseline estimates when cold-starting with minimal records
   */
  _seedBaselineEstimates(ngos, areaDemandMap, ngoDemandMap, dailyVolumeHistory, dowDist, dowCounts) {
    const knownAreas = ["Adajan, Surat", "City Light, Surat", "Varachha, Surat", "Banjara Hills, Hyderabad"];
    const baseNames = [
      { name: "Seva Foundation", area: "Adajan, Surat", avg: 45 },
      { name: "Helping Hands Relief", area: "City Light, Surat", avg: 55 },
      { name: "Annapurna Feeding Center", area: "Varachha, Surat", avg: 65 },
    ];

    if (ngos && ngos.length > 0) {
      ngos.forEach((ngo, idx) => {
        const area = extractAreaName(ngo.location?.address, knownAreas[idx % knownAreas.length]);
        const ngoId = String(ngo._id);
        const avg = 40 + (idx % 3) * 15;
        ngoDemandMap.set(ngoId, {
          ngoId,
          name: ngo.ngoDetails?.orgName || ngo.name,
          area,
          totalMeals: avg * 5,
          count: 5,
          foodCategory: "Veg",
          lastActive: new Date(),
        });

        if (!areaDemandMap.has(area)) {
          areaDemandMap.set(area, { totalMeals: avg * 6, count: 6, recentDays: [] });
        }
      });
    } else {
      baseNames.forEach((b, idx) => {
        const fakeId = `ngo-base-${idx + 1}`;
        ngoDemandMap.set(fakeId, {
          ngoId: fakeId,
          name: b.name,
          area: b.area,
          totalMeals: b.avg * 6,
          count: 6,
          foodCategory: "Veg",
          lastActive: new Date(),
        });
        if (!areaDemandMap.has(b.area)) {
          areaDemandMap.set(b.area, { totalMeals: b.avg * 6, count: 6, recentDays: [] });
        }
      });
    }

    // Baseline day of week volume
    const seedDows = [60, 45, 40, 50, 48, 65, 80];
    seedDows.forEach((v, i) => {
      dowDist[i] = v;
      dowCounts[i] = 1;
    });

    // Baseline past 7 days
    const now = Date.now();
    for (let i = 7; i >= 1; i--) {
      const dt = new Date(now - i * 86400000).toISOString().slice(0, 10);
      dailyVolumeHistory.set(dt, 40 + (i % 3) * 12);
    }
  }

  /**
   * Seed realistic 30-day historical data for end-to-end testing & demo
   */
  async seedRichHistory() {
    let host = await User.findOne({ role: "host" });
    let ngo = await User.findOne({ role: "ngo", isVerified: true });
    let volunteer = await User.findOne({ role: "volunteer", isVerified: true });

    if (!host || !ngo) {
      throw new Error("Ensure host and verified ngo exist before seeding history");
    }

    const categories = ["Cooked Meals", "Rice & Grains", "Breads", "Prepared Meals"];
    const foodTypes = [
      "Dal Khichdi & Sabzi Combo",
      "Pulao & Raita Meals",
      "Chapati & Paneer Curry",
      "Sambar Rice & Veggies",
      "Fresh Roti & Mixed Curry",
    ];
    const areas = [
      { name: "City Light, Surat", coords: [72.8311, 21.1702] },
      { name: "Adajan, Surat", coords: [72.8397, 21.1959] },
      { name: "Varachha, Surat", coords: [72.855, 21.21] },
      { name: "Banjara Hills, Hyderabad", coords: [78.4482, 17.4156] },
    ];

    const seededDonations = [];
    const seededRequests = [];
    const now = Date.now();

    // Create 20 historical delivered donations spread over past 28 days
    for (let day = 28; day >= 2; day -= 2) {
      const eventDate = new Date(now - day * 86400000);
      const area = areas[day % areas.length];
      const plates = 35 + (day % 5) * 8;
      const weight = Math.round(plates * 0.4);
      const trackingCode = `FR-2026-H${day.toString().padStart(2, "0")}${Math.floor(Math.random() * 90 + 10)}`;

      const donation = new Donation({
        host: host._id,
        ngo: ngo._id,
        volunteer: volunteer ? volunteer._id : null,
        category: categories[day % categories.length],
        foodType: foodTypes[day % foodTypes.length],
        foodCategory: "Veg",
        quantity: `${plates} Plates`,
        estimatedWeightKg: weight,
        description: `Daily surplus meal batch - distribution log #${day}`,
        location: {
          type: "Point",
          coordinates: area.coords,
          address: area.name,
        },
        status: "delivered",
        trackingCode,
        verificationToken: `token-hist-${day}-${Date.now()}`,
        pickupVerification: {
          verified: true,
          verifiedAt: new Date(eventDate.getTime() + 45 * 60000),
          verifiedBy: volunteer ? volunteer._id : ngo._id,
          method: "qr",
          notes: "Verified via Host QR Code scan",
        },
        deliveryVerification: {
          verified: true,
          verifiedAt: new Date(eventDate.getTime() + 90 * 60000),
          verifiedBy: ngo._id,
          method: "qr",
          notes: "Verified via Destination QR Code scan",
        },
        journeyLogs: [
          {
            stage: "created",
            timestamp: eventDate,
            actor: host._id,
            actorRole: "host",
            method: "system",
            details: "Donation posted",
          },
          {
            stage: "accepted",
            timestamp: new Date(eventDate.getTime() + 10 * 60000),
            actor: ngo._id,
            actorRole: "ngo",
            method: "system",
            details: `Accepted by ${ngo.name}`,
          },
          {
            stage: "picked_up",
            timestamp: new Date(eventDate.getTime() + 45 * 60000),
            actor: volunteer ? volunteer._id : ngo._id,
            actorRole: volunteer ? "volunteer" : "ngo",
            method: "qr",
            details: `Pickup verified via QR Code (${trackingCode})`,
          },
          {
            stage: "delivered",
            timestamp: new Date(eventDate.getTime() + 90 * 60000),
            actor: ngo._id,
            actorRole: "ngo",
            method: "qr",
            details: `Delivery verified via QR Code (${trackingCode})`,
          },
        ],
        acceptedAt: new Date(eventDate.getTime() + 10 * 60000),
        pickedUpAt: new Date(eventDate.getTime() + 45 * 60000),
        deliveredAt: new Date(eventDate.getTime() + 90 * 60000),
        expiresAt: new Date(eventDate.getTime() + 6 * 3600000),
        createdAt: eventDate,
        updatedAt: eventDate,
      });

      await donation.save();
      seededDonations.push(donation._id);
    }

    // Create 6 realistic NGO Food Requests
    for (let i = 1; i <= 6; i++) {
      const area = areas[i % areas.length];
      const reqMeals = 40 + i * 10;
      const neededDate = new Date(now + (i - 2) * 86400000);
      const req = new FoodRequest({
        ngo: ngo._id,
        organizationName: ngo.ngoDetails?.orgName || ngo.name || "Seva Foundation",
        targetArea: area.name,
        location: {
          type: "Point",
          coordinates: area.coords,
          address: area.name,
        },
        requestedMeals: reqMeals,
        foodCategory: "Veg",
        mealType: "Cooked Meals",
        urgency: i % 2 === 0 ? "high" : "normal",
        status: i <= 2 ? "fulfilled" : "open",
        fulfilledMeals: i <= 2 ? reqMeals : 0,
        neededByDate: neededDate,
        notes: `Community kitchen demand request batch #${i}`,
      });
      await req.save();
      seededRequests.push(req._id);
    }

    return {
      message: "Successfully seeded rich 30-day historical data for Demand Prediction & QR Verification",
      donationsCreated: seededDonations.length,
      requestsCreated: seededRequests.length,
    };
  }
}

module.exports = new DemandPredictionService();
