import React from "react";

const DonationTrackingTimeline = ({ donation, onOpenQR }) => {
  if (!donation) return null;

  const trackingCode = donation.trackingCode || `FR-${donation._id?.slice(-6).toUpperCase()}`;

  // Milestone Stages definition
  const milestones = [
    {
      id: "created",
      title: "Donation Created",
      subtitle: donation.host?.name ? `Posted by ${donation.host.name}` : "Posted by Host",
      timestamp: donation.createdAt,
      isCompleted: true,
      badge: "Completed",
      icon: "🍲",
      details: `${donation.quantity} · ${donation.foodType}`,
    },
    {
      id: "qr_generated",
      title: "QR Code Generated",
      subtitle: `Security ID: ${trackingCode}`,
      timestamp: donation.createdAt,
      isCompleted: true,
      badge: "Secure",
      icon: "📱",
      action: onOpenQR ? { label: "View QR", onClick: onOpenQR } : null,
      details: "Unique verification token encrypted for handoff validation",
    },
    {
      id: "accepted",
      title: "Claimed by NGO",
      subtitle: donation.ngo?.name
        ? `${donation.ngo.ngoDetails?.orgName || donation.ngo.name}`
        : "Awaiting NGO Acceptance",
      timestamp: donation.acceptedAt,
      isCompleted: ["accepted", "assigned", "picked_up", "delivered"].includes(donation.status),
      badge: ["accepted", "assigned", "picked_up", "delivered"].includes(donation.status)
        ? "Claimed"
        : "Pending",
      icon: "🏢",
      details: donation.volunteer?.name
        ? `Volunteer carrier assigned: ${donation.volunteer.name}`
        : null,
    },
    {
      id: "pickup",
      title: "Pickup Verified",
      subtitle: donation.pickupVerification?.verified
        ? `Verified via ${donation.pickupVerification.method === "manual" ? "Manual ID" : "QR Code"}`
        : "Awaiting Pickup Verification",
      timestamp: donation.pickedUpAt || donation.pickupVerification?.verifiedAt,
      isCompleted: !!donation.pickupVerification?.verified || ["picked_up", "delivered"].includes(donation.status),
      badge: donation.pickupVerification?.verified || ["picked_up", "delivered"].includes(donation.status)
        ? "Verified"
        : "In Transit / Pending",
      icon: "📦",
      details: donation.pickupVerification?.notes || null,
    },
    {
      id: "delivery",
      title: "Delivery Verified",
      subtitle: donation.deliveryVerification?.verified
        ? `Delivered & Verified via ${donation.deliveryVerification.method === "manual" ? "Manual ID" : "QR Code"}`
        : "Awaiting Destination Delivery",
      timestamp: donation.deliveredAt || donation.deliveryVerification?.verifiedAt,
      isCompleted: !!donation.deliveryVerification?.verified || donation.status === "delivered",
      badge: donation.deliveryVerification?.verified || donation.status === "delivered"
        ? "Delivered"
        : "En Route",
      icon: "🎉",
      details: donation.deliveryVerification?.notes || null,
    },
  ];

  return (
    <div className="card-premium p-6">
      <div className="flex items-center justify-between mb-6 pb-3 border-b border-gray-100">
        <div>
          <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
            <span>🛡️</span> Donation Journey & Verification Timeline
          </h3>
          <p className="text-xs text-gray-400">
            Real-time stage tracking with cryptographically verified handoffs
          </p>
        </div>
        <div className="text-right">
          <span className="text-[11px] text-gray-400 block">Tracking ID</span>
          <span className="font-mono font-bold text-brand-700 text-xs bg-brand-50 border border-brand-200 px-2.5 py-1 rounded-lg inline-block">
            {trackingCode}
          </span>
        </div>
      </div>

      {/* Progress Line and Timeline steps */}
      <div className="relative pl-6 space-y-7 before:absolute before:left-[19px] before:top-3 before:bottom-3 before:w-0.5 before:bg-gray-200">
        {milestones.map((step) => {
          return (
            <div key={step.id} className="relative flex items-start gap-4 group">
              {/* Node Indicator */}
              <div
                className={`absolute -left-6 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${
                  step.isCompleted
                    ? "bg-brand-600 border-brand-600 text-white shadow-xs shadow-brand-200"
                    : "bg-white border-gray-300 text-gray-400"
                }`}
              >
                {step.isCompleted ? (
                  step.id === "delivery" ? (
                    "✓"
                  ) : (
                    <span>{step.icon}</span>
                  )
                ) : (
                  <span className="text-xs">○</span>
                )}
              </div>

              {/* Step Info */}
              <div className="flex-1 bg-gray-50/70 hover:bg-gray-50 p-3.5 rounded-2xl border border-gray-100 transition-colors">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div>
                    <h4
                      className={`text-sm font-bold leading-tight ${
                        step.isCompleted ? "text-gray-900" : "text-gray-400"
                      }`}
                    >
                      {step.title}
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">{step.subtitle}</p>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-block ${
                        step.isCompleted
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      {step.badge}
                    </span>
                    {step.timestamp && (
                      <span className="text-[10px] text-gray-400 block mt-1 font-mono">
                        {new Date(step.timestamp).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                </div>

                {step.details && (
                  <p className="text-xs text-gray-500 mt-1 italic bg-white/70 p-2 rounded-xl border border-gray-100">
                    ℹ️ {step.details}
                  </p>
                )}

                {step.action && (
                  <button
                    onClick={step.action.onClick}
                    className="mt-2 text-xs font-semibold text-brand-700 hover:text-brand-800 flex items-center gap-1 hover:underline"
                  >
                    <span>🔍</span> {step.action.label} →
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DonationTrackingTimeline;

