require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Donation = require("../models/Donation");
const {
  generateTrackingCode,
  generateVerificationToken,
  buildQRPayload,
  generateQRCodeDataUrl,
} = require("./qrHelper");

const backfill = async () => {
  await connectDB();
  console.log("Connected to MongoDB for backfill...");

  const donations = await Donation.find({});
  console.log(`Found ${donations.length} donations to verify/backfill...`);

  let updatedCount = 0;
  for (const d of donations) {
    let modified = false;

    if (!d.trackingCode) {
      d.trackingCode = generateTrackingCode();
      modified = true;
    }
    if (!d.verificationToken) {
      d.verificationToken = generateVerificationToken();
      modified = true;
    }
    if (!d.qrCodeData) {
      const payload = buildQRPayload(d);
      d.qrCodeData = await generateQRCodeDataUrl(payload);
      modified = true;
    }
    if (!d.journeyLogs || d.journeyLogs.length === 0) {
      const logs = [
        {
          stage: "created",
          timestamp: d.createdAt || new Date(),
          actor: d.host,
          actorRole: "host",
          method: "system",
          details: `Donation created (${d.quantity})`,
        },
      ];
      if (["accepted", "assigned", "picked_up", "delivered"].includes(d.status) && d.ngo) {
        logs.push({
          stage: "accepted",
          timestamp: d.acceptedAt || d.createdAt || new Date(),
          actor: d.ngo,
          actorRole: "ngo",
          method: "system",
          details: "Accepted by NGO",
        });
      }
      if (["assigned", "picked_up", "delivered"].includes(d.status) && d.volunteer) {
        logs.push({
          stage: "assigned",
          timestamp: d.assignedAt || d.createdAt || new Date(),
          actor: d.ngo || d.volunteer,
          actorRole: "ngo",
          method: "system",
          details: "Volunteer assigned for pickup",
        });
      }
      if (["picked_up", "delivered"].includes(d.status)) {
        logs.push({
          stage: "picked_up",
          timestamp: d.pickedUpAt || d.createdAt || new Date(),
          actor: d.volunteer || d.ngo,
          actorRole: d.volunteer ? "volunteer" : "ngo",
          method: d.pickupVerification?.method || "qr",
          details: `Pickup verified (${d.trackingCode})`,
        });
        d.pickupVerification = d.pickupVerification || {
          verified: true,
          verifiedAt: d.pickedUpAt || d.createdAt,
          verifiedBy: d.volunteer || d.ngo,
          method: "qr",
          notes: "Backfilled verified pickup",
        };
      }
      if (d.status === "delivered") {
        logs.push({
          stage: "delivered",
          timestamp: d.deliveredAt || d.createdAt || new Date(),
          actor: d.ngo,
          actorRole: "ngo",
          method: d.deliveryVerification?.method || "qr",
          details: `Delivery verified (${d.trackingCode})`,
        });
        d.deliveryVerification = d.deliveryVerification || {
          verified: true,
          verifiedAt: d.deliveredAt || d.createdAt,
          verifiedBy: d.ngo,
          method: "qr",
          notes: "Backfilled verified delivery",
        };
      }
      d.journeyLogs = logs;
      modified = true;
    }

    if (modified) {
      await d.save();
      updatedCount++;
    }
  }

  console.log(`Backfill complete. Updated ${updatedCount} donations.`);
  await mongoose.disconnect();
};

if (require.main === module) {
  backfill()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Backfill failed:", err);
      process.exit(1);
    });
}

module.exports = backfill;

