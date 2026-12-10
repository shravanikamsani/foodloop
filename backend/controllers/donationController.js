const Donation = require("../models/Donation");
const User = require("../models/User");
const generateOtp = require("../utils/generateOtp");
const { notifyUser } = require("../utils/notify");
const {
  generateTrackingCode,
  generateVerificationToken,
  buildQRPayload,
  generateQRCodeDataUrl,
} = require("../utils/qrHelper");

const RADIUS_KM = Number(process.env.MATCH_RADIUS_KM) || 25;

const isValidCoordinates = (coordinates) =>
  Array.isArray(coordinates) &&
  coordinates.length === 2 &&
  Number.isFinite(Number(coordinates[0])) &&
  Number.isFinite(Number(coordinates[1])) &&
  Number(coordinates[0]) >= -180 &&
  Number(coordinates[0]) <= 180 &&
  Number(coordinates[1]) >= -90 &&
  Number(coordinates[1]) <= 90 &&
  !(Number(coordinates[0]) === 0 && Number(coordinates[1]) === 0);

const isDonationParticipant = (donation, user) =>
  user.role === "admin" ||
  [donation.host, donation.ngo, donation.volunteer]
    .filter(Boolean)
    .some((participant) => String(participant._id || participant) === String(user._id));

// ======================================================
// POST /api/donations
// HOST creates a donation
// ======================================================
const createDonation = async (req, res) => {
  try {
    const {
      category,
      foodType,
      foodCategory,
      quantity,
      description,
      lat,
      lng,
      address,
      estimatedWeightKg,
      hoursValid,
    } = req.body;

    if (
      !category ||
      !foodType ||
      !foodCategory ||
      !quantity ||
      lat === undefined ||
      lng === undefined
    ) {
      return res.status(400).json({
        message:
          "category, foodType, foodCategory, quantity, lat and lng are required",
      });
    }

    const latitude = Number(lat);
    const longitude = Number(lng);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180 ||
      (latitude === 0 && longitude === 0)
    ) {
      return res.status(400).json({
        message: "Invalid latitude or longitude",
      });
    }

    const photoUrl = req.file
      ? `/uploads/${req.file.filename}`
      : "";

    const expiresAt = new Date(
      Date.now() +
        (Number(hoursValid) || 4) * 60 * 60 * 1000
    );

    const trackingCode = generateTrackingCode();
    const verificationToken = generateVerificationToken();
    const now = new Date();
    const initialLogs = [
      {
        stage: "created",
        timestamp: now,
        actor: req.user._id,
        actorRole: "host",
        method: "system",
        details: `Donation posted (${quantity})`,
      },
    ];

    // Save donation location as GeoJSON
    // IMPORTANT: GeoJSON order = [longitude, latitude]
    const donation = await Donation.create({
      host: req.user._id,
      category,
      foodType,
      foodCategory,
      quantity,
      description,
      photoUrl,
      estimatedWeightKg: Number(estimatedWeightKg) || 5,
      trackingCode,
      verificationToken,
      journeyLogs: initialLogs,

      location: {
        type: "Point",
        coordinates: [longitude, latitude],
        address: address || "",
      },

      expiresAt,
    });

    try {
      const qrPayload = buildQRPayload(donation);
      donation.qrCodeData = await generateQRCodeDataUrl(qrPayload);
      await donation.save();
    } catch (qrErr) {
      console.error("Failed to generate initial QR data URL:", qrErr);
    }

    console.log("========== NEW DONATION ==========");
    console.log("Category:", category);
    console.log("Food:", foodType);
    console.log("Food Type:", foodCategory);
    console.log("Quantity:", quantity);
    console.log("Donation location:", [
      longitude,
      latitude,
    ]);
    console.log("Expires:", expiresAt);
    console.log("===================================");

    // Find VERIFIED NGOs within 25 KM
    const nearbyNGOs = await User.find({
      role: "ngo",
      isVerified: true,

      location: {
        $nearSphere: {
          $geometry: {
            type: "Point",
            coordinates: [
              longitude,
              latitude,
            ],
          },
          $maxDistance: RADIUS_KM * 1000,
        },
      },
    }).select("_id name location");

    console.log(
      "Nearby verified NGOs:",
      nearbyNGOs.length
    );

    nearbyNGOs.forEach((ngo) => {
      console.log(
        "NGO:",
        ngo.name,
        "Location:",
        ngo.location?.coordinates
      );
    });

    await Promise.all(
      nearbyNGOs.map((ngo) =>
        notifyUser({
          userId: ngo._id,
          donationId: donation._id,
          type: "new_donation_nearby",
          message: `New surplus food donation (${foodType}, ${quantity}) posted ${RADIUS_KM}km or closer to you.`,
        })
      )
    );

    res.status(201).json({
      donation,
      notifiedNgoCount: nearbyNGOs.length,
    });
  } catch (err) {
    console.error("Create donation error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// GET /api/donations/nearby
// NGO gets pending donations within 25 KM
// ======================================================
const getNearbyDonations = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");

    const ngo = req.user;

    // ---------------------------------------------
    // Check NGO location exists
    // ---------------------------------------------
    if (
      !ngo.location ||
      !Array.isArray(ngo.location.coordinates) ||
      ngo.location.coordinates.length !== 2
    ) {
      return res.status(400).json({
        message:
          "NGO location is not set. Please update your current location.",
      });
    }

    const [lng, lat] = ngo.location.coordinates;

    // ---------------------------------------------
    // Validate NGO coordinates
    // ---------------------------------------------
    if (!isValidCoordinates([lng, lat])) {
      return res.status(400).json({
        message:
          "NGO GPS location is missing. Please use current location and save your profile.",
      });
    }

    const ngoLongitude = Number(lng);
    const ngoLatitude = Number(lat);

    console.log("========== NEARBY SEARCH ==========");
    console.log("NGO:", ngo.name);
    console.log(
      "NGO coordinates:",
      [ngoLongitude, ngoLatitude]
    );
    console.log("Radius:", RADIUS_KM, "KM");

    const now = new Date();
    const totalCount = await Donation.countDocuments({});
    const pendingCount = await Donation.countDocuments({
      status: "pending",
    });
    const unexpiredPendingCount = await Donation.countDocuments({
      status: "pending",
      expiresAt: { $gt: now },
    });

    // ---------------------------------------------
    // Find pending donations within 25 KM
    // ---------------------------------------------
    const donations = await Donation.find({
      status: "pending",

      // Donation must not be expired
      expiresAt: {
        $gt: now,
      },

      location: {
        $nearSphere: {
          $geometry: {
            type: "Point",
            coordinates: [
              ngoLongitude,
              ngoLatitude,
            ],
          },

          $maxDistance: RADIUS_KM * 1000,
        },
      },
    }).populate("host", "name phone");

    console.log(
      "Nearby donations found:",
      donations.length
    );
    console.log("Pending donations before filters:", pendingCount);
    console.log(
      "Pending, unexpired donations before distance filter:",
      unexpiredPendingCount
    );
    console.log(
      "Nearby exclusions:",
      JSON.stringify({
        excludedByStatus: totalCount - pendingCount,
        excludedByExpiry: pendingCount - unexpiredPendingCount,
        excludedByDistance:
          unexpiredPendingCount - donations.length,
      })
    );

    // Print every matched donation location
    donations.forEach((donation) => {
      console.log("-----------------------------------");
      console.log(
        "Donation ID:",
        donation._id
      );
      console.log(
        "Food:",
        donation.foodType
      );
      console.log(
        "Donation location:",
        donation.location?.coordinates
      );
      console.log(
        "Status:",
        donation.status
      );
      console.log(
        "Expires:",
        donation.expiresAt
      );
    });

    console.log("===================================");

    res.json({
      donations,
    });
  } catch (err) {
    console.error(
      "Nearby donations error:",
      err
    );

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// PUT /api/donations/:id/accept
// NGO accepts donation
// ======================================================
const acceptDonation = async (req, res) => {
  try {
    const donation =
      await Donation.findOneAndUpdate(
        {
          _id: req.params.id,
          status: "pending",
        },
        {
          status: "accepted",
          ngo: req.user._id,
          acceptedAt: new Date(),
          $push: {
            journeyLogs: {
              stage: "accepted",
              timestamp: new Date(),
              actor: req.user._id,
              actorRole: "ngo",
              method: "system",
              details: `Claimed by ${req.user.ngoDetails?.orgName || req.user.name}`,
            },
          },
        },
        {
          new: true,
        }
      );

    if (!donation) {
      return res.status(409).json({
        message:
          "Too late — this donation was already claimed by another NGO",
      });
    }

  
    res.json({
      donation,
    });
  } catch (err) {
    console.error("Accept donation error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// PUT /api/donations/:id/offer-transportation
// NGO posts a transportation offer for volunteers
// ======================================================
const offerTransportation = async (req, res) => {
  try {
    const rawTransportationCharge = req.body.transportationCharge;
    const transportationCharge =
      rawTransportationCharge === undefined
        ? 0
        : Number(rawTransportationCharge);

    if (
      (rawTransportationCharge !== undefined &&
        ((typeof rawTransportationCharge !== "number" &&
          typeof rawTransportationCharge !== "string") ||
          String(rawTransportationCharge).trim() === "")) ||
      !Number.isFinite(transportationCharge) ||
      transportationCharge < 0
    ) {
      return res.status(400).json({
        message: "A valid non-negative transportation charge is required",
      });
    }

    const donation = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        ngo: req.user._id,
        status: "accepted",
        transportationOfferOpen: { $ne: true },
      },
      {
        transportationCharge,
        transportationOfferOpen: true,
      },
      { new: true }
    );

    if (!donation) {
      return res.status(404).json({
        message:
          "Donation not found or not available for a transportation offer",
      });
    }

    res.json({
      donation,
      message: "Transportation offer posted for verified volunteers",
    });
  } catch (err) {
    console.error("Transportation offer error:", err);
    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// GET /api/donations/volunteers/offers
// Verified volunteers browse open transportation offers
// ======================================================
const getTransportationOffers = async (req, res) => {
  try {
    const donations = await Donation.find({
      status: "accepted",
      transportationOfferOpen: true,
      expiresAt: { $gt: new Date() },
    })
      .populate("host", "name phone")
      .populate("ngo", "name location ngoDetails.orgName")
      .sort("-updatedAt");

    res.json({ donations });
  } catch (err) {
    console.error("Get transportation offers error:", err);
    res.status(500).json({ message: err.message });
  }
};

// ======================================================
// PUT /api/donations/:id/accept-transport-offer
// A volunteer claims an open offer; first claim wins
// ======================================================
const acceptTransportationOffer = async (req, res) => {
  try {
    const otp = generateOtp();
    const donation = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: "accepted",
        transportationOfferOpen: true,
        expiresAt: { $gt: new Date() },
      },
      {
        status: "assigned",
        volunteer: req.user._id,
        transportationOfferOpen: false,
        assignmentConfirmed: true,
        assignedAt: new Date(),
        otp,
        $push: {
          journeyLogs: {
            stage: "assigned",
            timestamp: new Date(),
            actor: req.user._id,
            actorRole: "volunteer",
            method: "system",
            details: `Transportation offer accepted by volunteer ${req.user.name}`,
          },
        },
      },
      { new: true }
    );

    if (!donation) {
      return res.status(409).json({
        message: "This transportation offer is no longer available",
      });
    }

    const [host, ngo] = await Promise.all([
      User.findById(donation.host).select("name"),
      User.findById(donation.ngo).select("name"),
    ]);
    await notifyUser({
      userId: donation.host,
      donationId: donation._id,
      type: "volunteer_assigned",
      message: `Volunteer ${req.user.name} accepted the transportation offer from ${ngo?.name || "the NGO"}. Your pickup OTP is ${otp}. Please share this OTP with the volunteer at pickup.`,
    });
    await notifyUser({
      userId: donation.ngo,
      donationId: donation._id,
      type: "volunteer_assigned",
      message: `Volunteer ${req.user.name} accepted your transportation offer for the donation from ${host?.name || "the host"}.`,
    });

    res.json({
      donation,
      message: "Transportation offer accepted. Pickup OTP has been sent to the host.",
    });
  } catch (err) {
    console.error("Accept transportation offer error:", err);
    res.status(500).json({ message: err.message });
  }
};


// ======================================================
// PUT /api/donations/:id/confirm-assignment
// Volunteer confirms assigned donation
// ======================================================
const confirmAssignment = async (req, res) => {
  try {
    const donation = await Donation.findOne({
      _id: req.params.id,
      volunteer: req.user._id,
      status: "assigned",
    });

    if (!donation) {
      return res.status(404).json({
        message: "Donation not found or not assigned to you",
      });
    }

    const host = await User.findById(donation.host).select("name email");

    if (!host) {
      return res.status(404).json({
        message: "Host not found",
      });
    }

    await notifyUser({
      userId: host._id,
      donationId: donation._id,
      type: "volunteer_assigned",
      message: `Volunteer ${req.user.name} has confirmed the assignment for your food donation. Your pickup OTP is ${donation.otp}. Please share this OTP with the volunteer when they arrive to collect the food.`,
    });

    donation.assignmentConfirmed = true;
    await donation.save();

    res.json({
      message: "Assignment confirmed. Pickup OTP has been sent to the host.",
      donation,
    });
  } catch (err) {
    console.error("Confirm assignment error:", err);

    res.status(500).json({
      message: err.message,
    });
  }
};
// ======================================================
// PUT /api/donations/:id/location
// Volunteer live location
// ======================================================
const updateVolunteerLocation = async (
  req,
  res
) => {
  try {
    const { lat, lng } = req.body;
    const latitude = Number(lat);
    const longitude = Number(lng);

    if (!isValidCoordinates([longitude, latitude])) {
      return res.status(400).json({
        message: "Invalid volunteer latitude or longitude",
      });
    }

    const donation =
      await Donation.findOneAndUpdate(
        {
          _id: req.params.id,
          volunteer: req.user._id,
          status: { $in: ["assigned", "picked_up"] },
        },
        {
          volunteerLocation: {
            coordinates: [
              longitude,
              latitude,
            ],
            updatedAt: new Date(),
          },
        },
        {
          new: true,
        }
      );

    if (!donation) {
      return res.status(404).json({
        message: "Donation not found",
      });
    }

    if (!isValidCoordinates(donation.volunteerLocation.coordinates)) {
      return res.status(500).json({ message: "Invalid volunteer location" });
    }

    const io = req.app.get("io");

    if (io) {
      io.to(`donation:${donation._id}`).emit(
        "volunteer_location",
        {
          donationId: String(donation._id),
          status: donation.status,
          ...donation.volunteerLocation.toObject(),
        }
      );
    }

    res.json({
      ok: true,
    });
  } catch (err) {
    console.error(
      "Volunteer location error:",
      err
    );

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// PUT /api/donations/:id/verify-pickup
// Volunteer verifies pickup using OTP
// ======================================================
const verifyPickup = async (req, res) => {
  try {
    const { otp } = req.body;

    const donation =
      await Donation.findOne({
        _id: req.params.id,
        volunteer: req.user._id,
      });

    if (!donation) {
      return res.status(404).json({
        message: "Donation not found",
      });
    }

    if (donation.status !== "assigned") {
      return res.status(400).json({
        message:
          "Donation is not awaiting pickup",
      });
    }

    if (String(donation.otp) !== String(otp)) {
      return res.status(400).json({
        message: "Incorrect OTP",
      });
    }

    donation.status = "picked_up";
    donation.pickedUpAt = new Date();

    if (req.file) {
      donation.pickupPhotoUrl =
        `/uploads/${req.file.filename}`;
    }

    await donation.save();

    const io = req.app.get("io");
    if (io) {
      io.to(`donation:${donation._id}`).emit("tracking_status", {
        donationId: String(donation._id),
        status: donation.status,
      });
    }

    res.json({
      donation,
    });
  } catch (err) {
    console.error(
      "Verify pickup error:",
      err
    );

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// PUT /api/donations/:id/deliver
// Volunteer marks donation delivered
// ======================================================
const markDelivered = async (req, res) => {
  try {
    const donation =
      await Donation.findOneAndUpdate(
        {
          _id: req.params.id,
          volunteer: req.user._id,
          status: "picked_up",
        },
        {
          status: "delivered",
          deliveredAt: new Date(),
        },
        {
          new: true,
        }
      );

    if (!donation) {
      return res.status(400).json({
        message:
          "Donation is not awaiting delivery",
      });
    }

    const io = req.app.get("io");
    if (io) {
      io.to(`donation:${donation._id}`).emit("tracking_stopped", {
        donationId: String(donation._id),
        status: donation.status,
      });
    }

    await notifyUser({
  userId: donation.host,
  donationId: donation._id,
  type: "delivered",
  message: "Your food donation has been successfully delivered to the NGO. Thank you for helping us reduce food waste!",
});

    res.json({

      donation,
    });
  } catch (err) {
    console.error(
      "Mark delivered error:",
      err
    );

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// PUT /api/donations/:id/confirm-receipt
// NGO confirms delivery
// ======================================================
const confirmReceipt = async (req, res) => {
  try {
    const donation = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        ngo: req.user._id,
        status: "delivered",
      },
      { receivedAt: new Date() },
      { new: true }
    );

    if (!donation) {
      return res.status(404).json({
        message: "Delivered donation not found or not assigned to this NGO",
      });
    }

    res.json({
      donation,
      message: "Donation receipt confirmed",
    });
  } catch (err) {
    console.error("Confirm receipt error:", err);
    res.status(500).json({ message: err.message });
  }
};

// ======================================================
// GET /api/donations/mine
// Role-aware donation history
// ======================================================
const getMyDonations = async (req, res) => {
  try {
    const filter = {
      [req.user.role === "host"
        ? "host"
        : req.user.role]: req.user._id,
    };

    const donations =
      await Donation.find(filter)
        .populate("host", "name phone")
        .populate(
          "ngo",
          "name location ngoDetails.orgName"
        )
        .populate(
          "volunteer",
          "name phone location"
        )
        .sort("-createdAt");

    res.json({
      donations,
    });
  } catch (err) {
    console.error(
      "Get my donations error:",
      err
    );

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// GET /api/donations/:id
// Single donation detail
// ======================================================
const getDonationById = async (req, res) => {
  try {
    const donation =
      await Donation.findById(
        req.params.id
      )
        .populate(
          "host",
          "name phone"
        )
        .populate(
          "ngo",
          "name location ngoDetails.orgName"
        )
        .populate(
          "volunteer",
          "name phone location"
        );

    if (!donation) {
      return res.status(404).json({
        message: "Donation not found",
      });
    }

    if (!isDonationParticipant(donation, req.user)) {
      return res.status(403).json({ message: "Not authorized to view this donation" });
    }

    if (!donation.trackingCode || !donation.qrCodeData) {
      if (!donation.trackingCode) donation.trackingCode = generateTrackingCode();
      if (!donation.verificationToken) donation.verificationToken = generateVerificationToken();
      const payload = buildQRPayload(donation);
      donation.qrCodeData = await generateQRCodeDataUrl(payload);
      await donation.save();
    }

    res.json({
      donation,
    });
  } catch (err) {
    console.error(
      "Get donation error:",
      err
    );

    res.status(500).json({
      message: err.message,
    });
  }
};

// ======================================================
// ======================================================
// EXPORTS
// ======================================================
module.exports = {
  createDonation,
  getNearbyDonations,
  acceptDonation,
  offerTransportation,
  getTransportationOffers,
  acceptTransportationOffer,
  confirmAssignment,
  updateVolunteerLocation,
  verifyPickup,
  markDelivered,
  confirmReceipt,
  getMyDonations,
  getDonationById,
};
