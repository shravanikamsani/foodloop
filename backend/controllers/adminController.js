const User = require("../models/User");
const Donation = require("../models/Donation");
const SiteSetting = require("../models/SiteSetting");
const { notifyUser } = require("../utils/notify");

/**
 * Helper to get or create site settings singleton
 */
const getOrCreateSettings = async () => {
  let settings = await SiteSetting.findOne();
  if (!settings) {
    settings = await SiteSetting.create({});
  }
  return settings;
};

// GET /api/admin/settings (Publicly accessible to render website hero, announcements, etc.)
const getSiteSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ success: true, settings });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/admin/settings (Admin updates website content & parameters)
const updateSiteSettings = async (req, res) => {
  try {
    const {
      platformName,
      tagline,
      subheading,
      announcementText,
      announcementEnabled,
      emergencyNotice,
      emergencyNoticeActive,
      contactEmail,
      contactPhone,
      matchRadiusKm,
      defaultExpiryHours,
    } = req.body;

    let settings = await getOrCreateSettings();

    if (platformName !== undefined) settings.platformName = platformName.trim();
    if (tagline !== undefined) settings.tagline = tagline.trim();
    if (subheading !== undefined) settings.subheading = subheading.trim();
    if (announcementText !== undefined) settings.announcementText = announcementText.trim();
    if (announcementEnabled !== undefined) settings.announcementEnabled = !!announcementEnabled;
    if (emergencyNotice !== undefined) settings.emergencyNotice = emergencyNotice.trim();
    if (emergencyNoticeActive !== undefined) settings.emergencyNoticeActive = !!emergencyNoticeActive;
    if (contactEmail !== undefined) settings.contactEmail = contactEmail.trim();
    if (contactPhone !== undefined) settings.contactPhone = contactPhone.trim();
    if (matchRadiusKm !== undefined) settings.matchRadiusKm = Number(matchRadiusKm) || 25;
    if (defaultExpiryHours !== undefined) settings.defaultExpiryHours = Number(defaultExpiryHours) || 4;

    await settings.save();

    res.json({
      success: true,
      message: "Website settings & content updated successfully!",
      settings,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/pending-verifications
const getPendingVerifications = async (req, res) => {
  try {
    const users = await User.find({ role: { $in: ["ngo", "volunteer"] }, isVerified: false })
      .select("-password")
      .sort("-createdAt");
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/ngos - Dedicated NGO inspection & verification management
const getNGOs = async (req, res) => {
  try {
    const { status } = req.query; // 'pending', 'verified', 'inactive', 'all'
    const filter = { role: "ngo" };

    if (status === "pending") {
      filter.isVerified = false;
    } else if (status === "verified") {
      filter.isVerified = true;
      filter.isActive = true;
    } else if (status === "inactive") {
      filter.isActive = false;
    }

    const ngos = await User.find(filter).select("-password").sort("-createdAt");
    const counts = {
      total: await User.countDocuments({ role: "ngo" }),
      pending: await User.countDocuments({ role: "ngo", isVerified: false }),
      verified: await User.countDocuments({ role: "ngo", isVerified: true, isActive: true }),
      inactive: await User.countDocuments({ role: "ngo", isActive: false }),
    };

    res.json({ success: true, ngos, counts });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/admin/verify/:userId
const verifyUser = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isVerified: true, isActive: true },
      { new: true }
    ).select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });

    // Send congratulatory notification to verified NGO
    try {
      await notifyUser({
        userId: user._id,
        type: "volunteer_assigned", // Uses valid existing notification enum
        message: `Your organization (${user.ngoDetails?.orgName || user.name}) has been officially verified by Food Loop! You can now claim nearby food donations and post demand requests.`,
      });
    } catch (e) {
      // Non-blocking notification
    }

    res.json({
      success: true,
      message: `Verified ${user.role.toUpperCase()} account for ${user.name}`,
      user,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/admin/reject/:userId - Revoke or reject verification
const rejectUser = async (req, res) => {
  try {
    const { reason } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isVerified: false },
      { new: true }
    ).select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({
      success: true,
      message: `Verification rejected/revoked for ${user.name}`,
      user,
      reason: reason || "Credentials need re-submission",
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/admin/toggle-active/:userId - Dispute resolution / account suspension
const toggleUserActive = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.isActive = !user.isActive;
    await user.save();

    res.json({
      success: true,
      message: `User ${user.name} is now ${user.isActive ? "Active" : "Suspended"}`,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        isVerified: user.isVerified,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/admin/donations/:id - Remove test / fraudulent donation
const deleteDonation = async (req, res) => {
  try {
    const donation = await Donation.findByIdAndDelete(req.params.id);
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    res.json({ success: true, message: "Donation removed successfully", donationId: req.params.id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/users
const getAllUsers = async (req, res) => {
  try {
    const { role } = req.query;
    const filter = role ? { role } : {};
    const users = await User.find(filter).select("-password").sort("-createdAt");
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/admin/donations
const getAllDonations = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = status && status !== "all" ? { status } : {};
    const donations = await Donation.find(filter)
      .populate("host", "name phone")
      .populate("ngo", "name ngoDetails.orgName")
      .populate("volunteer", "name phone")
      .sort("-createdAt");
    res.json({ donations });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  getSiteSettings,
  updateSiteSettings,
  getPendingVerifications,
  getNGOs,
  verifyUser,
  rejectUser,
  toggleUserActive,
  deleteDonation,
  getAllUsers,
  getAllDonations,
};
