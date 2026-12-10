const crypto = require("crypto");
const QRCode = require("qrcode");

/**
 * Generate human-readable unique tracking ID, e.g. FR-2026-X8B9K2
 */
const generateTrackingCode = () => {
  const year = new Date().getFullYear();
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `FR-${year}-${randomPart}`;
};

/**
 * Generate secure cryptographically random verification token
 */
const generateVerificationToken = () => {
  return crypto.randomBytes(16).toString("hex");
};

/**
 * Build safe, non-sensitive JSON payload for QR code
 */
const buildQRPayload = (donation) => {
  return JSON.stringify({
    app: "FoodLoop",
    type: "FOOD_RESCUE_DONATION",
    donationId: String(donation._id),
    trackingCode: donation.trackingCode,
    token: donation.verificationToken,
    foodType: donation.foodType,
    quantity: donation.quantity,
    version: "1.0",
  });
};

/**
 * Generate base64 Data URL for the QR code
 */
const generateQRCodeDataUrl = async (payload) => {
  const content = typeof payload === "string" ? payload : JSON.stringify(payload);
  return await QRCode.toDataURL(content, {
    width: 360,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
};

module.exports = {
  generateTrackingCode,
  generateVerificationToken,
  buildQRPayload,
  generateQRCodeDataUrl,
};

