const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Donation = require("./models/Donation");

function initSocket(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.userRole = decoded.role;
      next();
    } catch (err) {
      next(new Error("Invalid authentication"));
    }
  });

  io.on("connection", (socket) => {
    if (socket.userId) socket.join(`user:${socket.userId}`);

    socket.on("watch_donation", async (donationId, callback) => {
      try {
        if (!mongoose.isValidObjectId(donationId)) {
          throw new Error("Invalid donation");
        }

        const donation = await Donation.findById(donationId)
          .select("host ngo volunteer status volunteerLocation")
          .lean();

        const userId = String(socket.userId);
        const allowed =
          donation &&
          (socket.userRole === "admin" ||
            String(donation.host) === userId ||
            String(donation.ngo) === userId ||
            String(donation.volunteer) === userId);

        if (!allowed) {
          throw new Error("Not authorized to watch this donation");
        }

        socket.join(`donation:${donationId}`);
        socket.emit("tracking_snapshot", {
          donationId: String(donation._id),
          status: donation.status,
          volunteerLocation: donation.volunteerLocation || null,
        });
        if (callback) callback({ ok: true });
      } catch (err) {
        if (callback) callback({ ok: false, message: err.message });
      }
    });

    socket.on("unwatch_donation", (donationId) => {
      socket.leave(`donation:${donationId}`);
    });
  });
}

module.exports = initSocket;
