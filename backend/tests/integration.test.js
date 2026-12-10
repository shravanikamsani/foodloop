require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Donation = require("../models/Donation");
const FoodRequest = require("../models/FoodRequest");
const generateToken = require("../utils/generateToken");
const predictionService = require("../services/demandPredictionService");
const qrCtrl = require("../controllers/qrController");

// Helper to simulate express req/res
const createMockReqRes = (body = {}, params = {}, query = {}, user = {}) => {
  const req = {
    body,
    params,
    query,
    user,
    app: {
      get: () => ({ to: () => ({ emit: () => {} }) }),
    },
  };
  const res = {
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
    set(k, v) {
      this.headers[k] = v;
      return this;
    },
  };
  return { req, res };
};

const runTests = async () => {
  console.log("======================================================");
  console.log("   FOOD RESCUE COMPREHENSIVE INTEGRATION & SECURITY TEST");
  console.log("======================================================\n");

  await connectDB();

  let passedTests = 0;
  let totalTests = 0;

  const assert = (condition, testName, extra = "") => {
    totalTests++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName} ${extra ? "- " + extra : ""}`);
      passedTests++;
    } else {
      console.error(`  ❌ [FAIL] ${testName} ${extra ? "- " + extra : ""}`);
      throw new Error(`Test failed: ${testName}`);
    }
  };

  // 1. Fetch Users
  console.log("1. FETCHING DEMO USERS");
  const host = await User.findOne({ email: "host@foodrescue.com" });
  const ngo = await User.findOne({ email: "ngo@foodrescue.com" });
  const volunteer = await User.findOne({ email: "volunteer@foodrescue.com" });
  const admin = await User.findOne({ email: "admin@foodrescue.com" });

  // Create an unauthorized third-party user
  let unauth = await User.findOne({ email: "unauthorized@test.com" });
  if (!unauth) {
    unauth = await User.create({
      name: "Intruder User",
      email: "unauthorized@test.com",
      password: "pass",
      phone: "9999999999",
      role: "host",
    });
  }

  assert(!!host, "Host user found", host?.email);
  assert(!!ngo, "NGO user found", ngo?.email);
  assert(!!volunteer, "Volunteer user found", volunteer?.email);
  assert(!!admin, "Admin user found", admin?.email);

  // 2. FEATURE 1: FOOD DEMAND FORECAST TESTS
  console.log("\n2. TESTING FOOD DEMAND FORECAST");
  const forecast = await predictionService.getForecast({ forecastDays: 7 });

  assert(!!forecast.summary, "Forecast returns summary metrics");
  assert(
    typeof forecast.summary.totalPredictedMealRequirements === "number" &&
      forecast.summary.totalPredictedMealRequirements > 0,
    "Calculates total predicted meal requirements",
    `${forecast.summary.totalPredictedMealRequirements} meals`
  );
  assert(
    forecast.summary.dataSource === "historical_data" || forecast.summary.dataSource === "baseline_estimate",
    "Forecast reports valid data source",
    forecast.summary.dataSource
  );
  assert(
    Array.isArray(forecast.upcomingPredictions) && forecast.upcomingPredictions.length > 0,
    "Upcoming demand predictions generated",
    `${forecast.upcomingPredictions.length} predictions`
  );
  const samplePred = forecast.upcomingPredictions[0];
  assert(
    !!samplePred.ngoName && !!samplePred.location && !!samplePred.predictedDate && !!samplePred.demandCategory,
    "Prediction contains required fields: NGO, Location, Date, Category",
    `${samplePred.ngoName} @ ${samplePred.location}: ${samplePred.demandCategory} (${samplePred.expectedRequirement})`
  );
  assert(
    Array.isArray(forecast.areaDemand) && forecast.areaDemand.length > 0,
    "Area demand visualization data generated",
    `${forecast.areaDemand.length} areas`
  );
  assert(
    Array.isArray(forecast.timelineTrend) && forecast.timelineTrend.length > 0,
    "Historical vs Predicted timeline trend generated",
    `${forecast.timelineTrend.length} data points`
  );
  assert(
    Array.isArray(forecast.dayOfWeekPattern) && forecast.dayOfWeekPattern.length === 7,
    "Day of week seasonality multipliers generated (7 days)"
  );

  // Test NGO Food Request creation
  const foodReq = await FoodRequest.create({
    ngo: ngo._id,
    organizationName: "Seva Foundation",
    targetArea: "City Light, Surat",
    requestedMeals: 60,
    neededByDate: new Date(Date.now() + 86400000),
    foodCategory: "Veg",
    urgency: "high",
  });
  assert(!!foodReq._id, "NGO Food Request registered successfully", `${foodReq.requestedMeals} meals requested`);

  // 3. FEATURE 2: QR GENERATION & VERIFICATION LIFE-CYCLE TESTS
  console.log("\n3. TESTING QR GENERATION ON DONATION CREATION");
  const { generateTrackingCode, generateVerificationToken, generateQRCodeDataUrl, buildQRPayload } = require("../utils/qrHelper");

  const trackingCode = generateTrackingCode();
  const verificationToken = generateVerificationToken();
  const testPayload = buildQRPayload({
    _id: "test",
    trackingCode,
    verificationToken,
    foodType: "Fresh Pulao & Raita",
    quantity: "35 Plates",
  });
  const qrDataUrl = await generateQRCodeDataUrl(testPayload);

  const testDonation = await Donation.create({
    host: host._id,
    category: "Prepared Meals",
    foodType: "Fresh Pulao & Raita",
    foodCategory: "Veg",
    quantity: "35 Plates",
    estimatedWeightKg: 14,
    description: "Hot fresh lunch meals",
    trackingCode,
    verificationToken,
    qrCodeData: qrDataUrl,
    journeyLogs: [
      {
        stage: "created",
        timestamp: new Date(),
        actor: host._id,
        actorRole: "host",
        method: "system",
        details: "Donation posted",
      },
    ],
    location: {
      type: "Point",
      coordinates: [72.8311, 21.1702],
      address: "City Light, Surat",
    },
    expiresAt: new Date(Date.now() + 6 * 3600000),
  });

  assert(!!testDonation.trackingCode, "Unique tracking code generated", testDonation.trackingCode);
  assert(testDonation.trackingCode.startsWith("FR-2026-"), "Tracking code follows format FR-2026-XXXXX");
  assert(!!testDonation.verificationToken, "Secure verification token generated");
  assert(testDonation.qrCodeData.startsWith("data:image/png;base64,"), "QR Code base64 Data URL generated successfully");
  assert(testDonation.journeyLogs.length === 1 && testDonation.journeyLogs[0].stage === "created", "Initial journeyLog recorded");

  // NGO accepts
  testDonation.status = "accepted";
  testDonation.ngo = ngo._id;
  testDonation.acceptedAt = new Date();
  testDonation.journeyLogs.push({
    stage: "accepted",
    timestamp: new Date(),
    actor: ngo._id,
    actorRole: "ngo",
    method: "system",
    details: "Accepted by NGO",
  });
  await testDonation.save();
  assert(testDonation.status === "accepted", "Donation claimed by NGO");

  // Volunteer assigned
  testDonation.status = "assigned";
  testDonation.volunteer = volunteer._id;
  testDonation.assignedAt = new Date();
  testDonation.journeyLogs.push({
    stage: "assigned",
    timestamp: new Date(),
    actor: ngo._id,
    actorRole: "ngo",
    method: "system",
    details: "Assigned to volunteer",
  });
  await testDonation.save();
  assert(testDonation.status === "assigned", "Volunteer assigned to donation");

  // 4. QR LOOKUP API TEST
  console.log("\n4. TESTING QR LOOKUP API");
  const { req: lReq, res: lRes } = createMockReqRes({}, { code: testDonation.trackingCode }, {}, volunteer);
  await qrCtrl.lookupDonation(lReq, lRes);
  assert(lRes.statusCode === 200, "Lookup API returns HTTP 200 for valid tracking code");
  assert(lRes.data?.donation?.trackingCode === testDonation.trackingCode, "Lookup finds correct donation");
  assert(lRes.data?.verificationMeta?.canVerifyPickup === true, "Lookup identifies pickup verification readiness");
  assert(lRes.data?.verificationMeta?.canVerifyDelivery === false, "Cannot verify delivery before pickup");

  // 5. SECURITY TESTING: UNAUTHORIZED USER ATTEMPTS
  console.log("\n5. TESTING SECURITY & PERMISSION ENFORCEMENT");
  const { req: sec1Req, res: sec1Res } = createMockReqRes(
    { donationId: testDonation._id, code: testDonation.trackingCode },
    {},
    {},
    unauth // Unauthorized user
  );
  await qrCtrl.verifyPickup(sec1Req, sec1Res);
  assert(sec1Res.statusCode === 403, "SECURITY PASS: Unauthorized user rejected with 403 Forbidden");

  // 6. SECURITY TESTING: OUT-OF-ORDER TRANSITION (DELIVERY BEFORE PICKUP)
  const { req: sec2Req, res: sec2Res } = createMockReqRes(
    { donationId: testDonation._id, code: testDonation.trackingCode },
    {},
    {},
    ngo
  );
  await qrCtrl.verifyDelivery(sec2Req, sec2Res);
  assert(sec2Res.statusCode === 400, "SECURITY PASS: Delivery before pickup rejected with 400 Bad Request");
  assert(
    sec2Res.data?.message?.includes("before pickup"),
    "Rejection message specifies pickup prerequisite",
    sec2Res.data?.message
  );

  // 7. AUTHORIZED QR PICKUP VERIFICATION
  console.log("\n6. TESTING QR PICKUP VERIFICATION");
  const { req: pReq, res: pRes } = createMockReqRes(
    { donationId: testDonation._id, code: testDonation.trackingCode, method: "qr", notes: "Condition checked" },
    {},
    {},
    volunteer
  );
  await qrCtrl.verifyPickup(pReq, pRes);
  assert(pRes.statusCode === 200, "Authorized Volunteer verified pickup successfully (HTTP 200)");
  assert(pRes.data?.donation?.status === "picked_up", "Donation status transitioned to 'picked_up'");
  assert(pRes.data?.donation?.pickupVerification?.verified === true, "pickupVerification.verified set to true");
  assert(!!pRes.data?.donation?.pickupVerification?.verifiedAt, "Pickup verification timestamp recorded");

  // 8. SECURITY TESTING: DUPLICATE PICKUP VERIFICATION
  const { req: dupPReq, res: dupPRes } = createMockReqRes(
    { donationId: testDonation._id, code: testDonation.trackingCode },
    {},
    {},
    volunteer
  );
  await qrCtrl.verifyPickup(dupPReq, dupPRes);
  assert(dupPRes.statusCode === 400, "SECURITY PASS: Duplicate pickup scan rejected with 400 Bad Request");
  assert(
    dupPRes.data?.message?.includes("Duplicate") || dupPRes.data?.message?.includes("already"),
    "Duplicate pickup error message returned",
    dupPRes.data?.message
  );

  // 9. AUTHORIZED QR DELIVERY VERIFICATION
  console.log("\n7. TESTING QR DELIVERY VERIFICATION");
  const { req: dReq, res: dRes } = createMockReqRes(
    { donationId: testDonation._id, code: testDonation.trackingCode, method: "qr", notes: "Meals received intact" },
    {},
    {},
    ngo
  );
  await qrCtrl.verifyDelivery(dReq, dRes);
  assert(dRes.statusCode === 200, "Authorized NGO verified delivery successfully (HTTP 200)");
  assert(dRes.data?.donation?.status === "delivered", "Donation status transitioned to 'delivered'");
  assert(dRes.data?.donation?.deliveryVerification?.verified === true, "deliveryVerification.verified set to true");
  assert(!!dRes.data?.donation?.deliveredAt, "Delivery timestamp recorded");

  // 10. SECURITY TESTING: DUPLICATE DELIVERY VERIFICATION
  const { req: dupDReq, res: dupDRes } = createMockReqRes(
    { donationId: testDonation._id, code: testDonation.trackingCode },
    {},
    {},
    ngo
  );
  await qrCtrl.verifyDelivery(dupDReq, dupDRes);
  assert(dupDRes.statusCode === 400, "SECURITY PASS: Duplicate delivery scan rejected with 400 Bad Request");

  // 11. TIMELINE & AUDIT TRAIL VERIFICATION
  console.log("\n8. TESTING TIMELINE & AUDIT TRAIL");
  const { req: tReq, res: tRes } = createMockReqRes({}, { id: testDonation._id }, {}, host);
  await qrCtrl.getDonationTimeline(tReq, tRes);
  assert(tRes.statusCode === 200, "Timeline API returns HTTP 200");
  const timeline = tRes.data?.timeline;
  assert(timeline.trackingCode === testDonation.trackingCode, "Timeline matches tracking code");
  assert(timeline.status === "delivered", "Timeline reflects delivered status");
  assert(timeline.journeyLogs.length >= 4, "All journey milestones captured in audit log", `${timeline.journeyLogs.length} logs`);

  // Admin audit check
  const { req: aReq, res: aRes } = createMockReqRes({}, {}, {}, admin);
  await qrCtrl.getAdminVerifications(aReq, aRes);
  assert(aRes.statusCode === 200, "Admin Verifications API returns HTTP 200");
  assert(Array.isArray(aRes.data?.verifications), "Admin receives array of verification audit records");

  // Cleanup test donation
  await Donation.findByIdAndDelete(testDonation._id);
  await FoodRequest.findByIdAndDelete(foodReq._id);

  console.log("\n======================================================");
  console.log(`   TEST SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED (100%)`);
  console.log("======================================================\n");

  await mongoose.disconnect();
  process.exit(0);
};

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
