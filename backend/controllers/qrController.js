const Donation = require("../models/Donation");
const { notifyUser } = require("../utils/notify");

/**
 * Check if the user is authorized to perform/view verification for this donation
 */
const isAuthorizedForVerification = (donation, user) => {
  if (user.role === "admin") return true;

  const userId = String(user._id);
  const hostId = donation.host?._id ? String(donation.host._id) : String(donation.host || "");
  const ngoId = donation.ngo?._id ? String(donation.ngo._id) : String(donation.ngo || "");
  const volunteerId = donation.volunteer?._id
    ? String(donation.volunteer._id)
    : String(donation.volunteer || "");

  return userId === ngoId || userId === volunteerId || userId === hostId;
};

/**
 * GET /api/qr/lookup/:code
 * Look up donation by tracking code, mongo ID, or verification token
 */
const lookupDonation = async (req, res) => {
  try {
    const rawCode = req.params.code?.trim();
    if (!rawCode) {
      return res.status(400).json({ message: "Verification code is required" });
    }

    // Try finding by trackingCode, _id, or verificationToken
    const query = {
      $or: [
        { trackingCode: rawCode.toUpperCase() },
        { verificationToken: rawCode },
      ],
    };

    if (/^[0-9a-fA-F]{24}$/.test(rawCode)) {
      query.$or.push({ _id: rawCode });
    }

    const donation = await Donation.findOne(query)
      .populate("host", "name phone email location")
      .populate("ngo", "name phone email ngoDetails location")
      .populate("volunteer", "name phone email")
      .lean();

    if (!donation) {
      return res.status(404).json({
        message: "No donation found matching this QR code or tracking ID",
      });
    }

    // Check authorization
    const authorized = isAuthorizedForVerification(donation, req.user);
    if (!authorized) {
      return res.status(403).json({
        message: "You are not authorized to view or verify this donation",
      });
    }

    // Determine verification state
    const isPickupDone = !!(donation.pickupVerification?.verified || donation.status === "picked_up" || donation.status === "delivered");
    const isDeliveryDone = !!(donation.deliveryVerification?.verified || donation.status === "delivered");

    let stageStatus = "pending_claim";
    let canVerifyPickup = false;
    let canVerifyDelivery = false;

    if (["accepted", "assigned"].includes(donation.status) && !isPickupDone) {
      stageStatus = "ready_for_pickup";
      canVerifyPickup = true;
    } else if (donation.status === "picked_up" && !isDeliveryDone) {
      stageStatus = "in_transit_ready_for_delivery";
      canVerifyDelivery = true;
    } else if (donation.status === "delivered") {
      stageStatus = "completed";
    }

    res.json({
      success: true,
      donation: {
        _id: donation._id,
        trackingCode: donation.trackingCode,
        foodType: donation.foodType,
        quantity: donation.quantity,
        category: donation.category,
        foodCategory: donation.foodCategory,
        status: donation.status,
        description: donation.description,
        photoUrl: donation.photoUrl,
        location: donation.location,
        host: donation.host ? { name: donation.host.name, phone: donation.host.phone } : null,
        ngo: donation.ngo ? { name: donation.ngo.ngoDetails?.orgName || donation.ngo.name, phone: donation.ngo.phone } : null,
        volunteer: donation.volunteer ? { name: donation.volunteer.name, phone: donation.volunteer.phone } : null,
        pickupVerification: donation.pickupVerification,
        deliveryVerification: donation.deliveryVerification,
        journeyLogs: donation.journeyLogs || [],
        createdAt: donation.createdAt,
        expiresAt: donation.expiresAt,
      },
      verificationMeta: {
        canVerifyPickup,
        canVerifyDelivery,
        isPickupDone,
        isDeliveryDone,
        stageStatus,
      },
    });
  } catch (err) {
    console.error("QR lookup error:", err);
    res.status(500).json({ message: "Failed to look up QR code", error: err.message });
  }
};

/**
 * POST /api/qr/verify-pickup
 * Verify food pickup from host using QR code or tracking code
 */
const verifyPickup = async (req, res) => {
  try {
    const { donationId, code, token, notes, method = "qr" } = req.body;

    if (!donationId && !code && !token) {
      return res.status(400).json({ message: "Donation identifier is required" });
    }

    const query = {};
    if (donationId && /^[0-9a-fA-F]{24}$/.test(donationId)) {
      query._id = donationId;
    } else if (code) {
      query.$or = [{ trackingCode: code.toUpperCase() }, { verificationToken: code }];
    } else if (token) {
      query.verificationToken = token;
    }

    const existing = await Donation.findOne(query);
    if (!existing) {
      return res.status(404).json({ message: "Donation not found" });
    }

    // Role check: Only assigned volunteer, assigned NGO, or admin can verify pickup
    const userId = String(req.user._id);
    const assignedNgo = existing.ngo ? String(existing.ngo) : null;
    const assignedVolunteer = existing.volunteer ? String(existing.volunteer) : null;

    const isPermitted =
      req.user.role === "admin" ||
      userId === assignedVolunteer ||
      (userId === assignedNgo && !assignedVolunteer) ||
      userId === assignedNgo; // NGO rep can always confirm pickup if present

    if (!isPermitted) {
      return res.status(403).json({
        message: "You are not authorized to verify pickup for this donation.",
      });
    }

    // Status validations
    if (existing.status === "delivered") {
      return res.status(400).json({
        message: "Invalid action: Donation has already been delivered to the NGO.",
      });
    }

    if (existing.status === "picked_up" || existing.pickupVerification?.verified) {
      return res.status(400).json({
        message: `Duplicate scan: Pickup was already verified at ${new Date(
          existing.pickedUpAt || existing.pickupVerification?.verifiedAt
        ).toLocaleTimeString()}.`,
      });
    }

    if (!["accepted", "assigned"].includes(existing.status)) {
      return res.status(400).json({
        message: `Cannot verify pickup: Donation is currently in '${existing.status}' status.`,
      });
    }

    const now = new Date();
    const journeyEntry = {
      stage: "picked_up",
      timestamp: now,
      actor: req.user._id,
      actorRole: req.user.role,
      method: method === "manual" ? "manual" : "qr",
      details: `Pickup verified via ${method === "manual" ? "Manual ID" : "QR Code"} (${existing.trackingCode})`,
    };

    // Atomic update to avoid race conditions
    const updated = await Donation.findOneAndUpdate(
      {
        _id: existing._id,
        status: { $in: ["accepted", "assigned"] },
        "pickupVerification.verified": false,
      },
      {
        $set: {
          status: "picked_up",
          pickedUpAt: now,
          "pickupVerification.verified": true,
          "pickupVerification.verifiedAt": now,
          "pickupVerification.verifiedBy": req.user._id,
          "pickupVerification.method": method === "manual" ? "manual" : "qr",
          "pickupVerification.notes": notes || "Pickup verified successfully via QR verification",
        },
        $push: { journeyLogs: journeyEntry },
      },
      { new: true }
    )
      .populate("host", "name phone email")
      .populate("ngo", "name phone")
      .populate("volunteer", "name phone");

    if (!updated) {
      return res.status(409).json({
        message: "Pickup verification could not be completed (conflict or already verified).",
      });
    }

    // Real-time socket notification
    const io = req.app.get("io");
    if (io) {
      io.to(`donation:${updated._id}`).emit("tracking_status", {
        donationId: String(updated._id),
        status: updated.status,
        stage: "picked_up",
        trackingCode: updated.trackingCode,
        verifiedAt: now,
      });
    }

    // Notify host that food has been collected
    if (updated.host) {
      await notifyUser({
        userId: updated.host._id,
        donationId: updated._id,
        type: "pickup_verified",
        message: `Your food donation (${updated.foodType}) has been verified and picked up!`,
      });
    }

    res.json({
      success: true,
      message: "Pickup verified successfully! Food is on its way to the NGO.",
      donation: updated,
    });
  } catch (err) {
    console.error("Verify pickup error:", err);
    res.status(500).json({ message: "Failed to verify pickup", error: err.message });
  }
};

/**
 * POST /api/qr/verify-delivery
 * Verify food delivery at NGO using QR code
 */
const verifyDelivery = async (req, res) => {
  try {
    const { donationId, code, token, notes, method = "qr" } = req.body;

    if (!donationId && !code && !token) {
      return res.status(400).json({ message: "Donation identifier is required" });
    }

    const query = {};
    if (donationId && /^[0-9a-fA-F]{24}$/.test(donationId)) {
      query._id = donationId;
    } else if (code) {
      query.$or = [{ trackingCode: code.toUpperCase() }, { verificationToken: code }];
    } else if (token) {
      query.verificationToken = token;
    }

    const existing = await Donation.findOne(query);
    if (!existing) {
      return res.status(404).json({ message: "Donation not found" });
    }

    // Role check: Only assigned NGO, assigned volunteer, or admin can verify delivery
    const userId = String(req.user._id);
    const assignedNgo = existing.ngo ? String(existing.ngo) : null;
    const assignedVolunteer = existing.volunteer ? String(existing.volunteer) : null;

    const isPermitted =
      req.user.role === "admin" ||
      userId === assignedNgo ||
      userId === assignedVolunteer;

    if (!isPermitted) {
      return res.status(403).json({
        message: "You are not authorized to verify delivery for this donation.",
      });
    }

    // Status validations: Pickup MUST have happened first!
    if (["pending", "accepted", "assigned"].includes(existing.status)) {
      return res.status(400).json({
        message: "Delivery cannot be verified before pickup has been completed.",
      });
    }

    if (existing.status === "delivered" || existing.deliveryVerification?.verified) {
      return res.status(400).json({
        message: `Duplicate scan: Delivery was already verified on ${new Date(
          existing.deliveredAt || existing.deliveryVerification?.verifiedAt
        ).toLocaleTimeString()}.`,
      });
    }

    if (existing.status !== "picked_up") {
      return res.status(400).json({
        message: `Cannot verify delivery: Donation is currently in '${existing.status}' status.`,
      });
    }

    const now = new Date();
    const journeyEntry = {
      stage: "delivered",
      timestamp: now,
      actor: req.user._id,
      actorRole: req.user.role,
      method: method === "manual" ? "manual" : "qr",
      details: `Delivery verified via ${method === "manual" ? "Manual ID" : "QR Code"} (${existing.trackingCode})`,
    };

    // Atomic update
    const updated = await Donation.findOneAndUpdate(
      {
        _id: existing._id,
        status: "picked_up",
        "deliveryVerification.verified": false,
      },
      {
        $set: {
          status: "delivered",
          deliveredAt: now,
          receivedAt: now,
          "deliveryVerification.verified": true,
          "deliveryVerification.verifiedAt": now,
          "deliveryVerification.verifiedBy": req.user._id,
          "deliveryVerification.method": method === "manual" ? "manual" : "qr",
          "deliveryVerification.notes": notes || "Delivery verified successfully via QR verification",
        },
        $push: { journeyLogs: journeyEntry },
      },
      { new: true }
    )
      .populate("host", "name phone email")
      .populate("ngo", "name phone")
      .populate("volunteer", "name phone");

    if (!updated) {
      return res.status(409).json({
        message: "Delivery verification failed due to conflict or already marked delivered.",
      });
    }

    // Real-time socket notification
    const io = req.app.get("io");
    if (io) {
      io.to(`donation:${updated._id}`).emit("tracking_status", {
        donationId: String(updated._id),
        status: updated.status,
        stage: "delivered",
        trackingCode: updated.trackingCode,
        verifiedAt: now,
      });
      io.to(`donation:${updated._id}`).emit("tracking_stopped", {
        donationId: String(updated._id),
        status: updated.status,
      });
    }

    // Notify host
    if (updated.host) {
      await notifyUser({
        userId: updated.host._id,
        donationId: updated._id,
        type: "delivered",
        message: `Success! Your food donation (${updated.foodType}) was verified and delivered to the NGO.`,
      });
    }

    res.json({
      success: true,
      message: "Delivery verified successfully! Thank you for completing this food loop mission.",
      donation: updated,
    });
  } catch (err) {
    console.error("Verify delivery error:", err);
    res.status(500).json({ message: "Failed to verify delivery", error: err.message });
  }
};

/**
 * GET /api/qr/timeline/:id
 * Retrieve donation timeline and audit logs
 */
const getDonationTimeline = async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate("host", "name email phone")
      .populate("ngo", "name email phone ngoDetails")
      .populate("volunteer", "name email phone")
      .populate("pickupVerification.verifiedBy", "name role")
      .populate("deliveryVerification.verifiedBy", "name role")
      .populate("journeyLogs.actor", "name role")
      .lean();

    if (!donation) {
      return res.status(404).json({ message: "Donation not found" });
    }

    res.json({
      success: true,
      timeline: {
        trackingCode: donation.trackingCode,
        foodType: donation.foodType,
        quantity: donation.quantity,
        status: donation.status,
        qrCodeData: donation.qrCodeData,
        createdAt: donation.createdAt,
        acceptedAt: donation.acceptedAt,
        assignedAt: donation.assignedAt,
        pickedUpAt: donation.pickedUpAt,
        deliveredAt: donation.deliveredAt,
        pickupVerification: donation.pickupVerification,
        deliveryVerification: donation.deliveryVerification,
        journeyLogs: donation.journeyLogs || [],
        host: donation.host,
        ngo: donation.ngo,
        volunteer: donation.volunteer,
      },
    });
  } catch (err) {
    console.error("Timeline error:", err);
    res.status(500).json({ message: "Failed to load timeline", error: err.message });
  }
};

/**
 * GET /api/qr/admin/verifications
 * Admin view of all QR verifications and journey audit logs
 */
const getAdminVerifications = async (req, res) => {
  try {
    const verifications = await Donation.find({
      $or: [
        { "pickupVerification.verified": true },
        { "deliveryVerification.verified": true },
        { trackingCode: { $exists: true } },
      ],
    })
      .select(
        "foodType quantity trackingCode status pickupVerification deliveryVerification journeyLogs createdAt deliveredAt host ngo volunteer"
      )
      .populate("host", "name email")
      .populate("ngo", "name email ngoDetails")
      .populate("volunteer", "name email")
      .populate("pickupVerification.verifiedBy", "name role")
      .populate("deliveryVerification.verifiedBy", "name role")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    res.json({
      success: true,
      verifications,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch admin verifications", error: err.message });
  }
};

module.exports = {
  lookupDonation,
  verifyPickup,
  verifyDelivery,
  getDonationTimeline,
  getAdminVerifications,
};

