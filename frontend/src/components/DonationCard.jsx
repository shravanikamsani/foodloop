import React from "react";
import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";

const DonationCard = ({ donation, onViewQR, children }) => {
  const trackingCode = donation.trackingCode || `FR-${donation._id?.slice(-6).toUpperCase()}`;

  return (
    <div className="card-premium overflow-hidden flex flex-col">
      {donation.photoUrl ? (
        <img src={donation.photoUrl} alt={donation.foodType} className="h-40 w-full object-cover" />
      ) : (
        <div className="h-40 w-full bg-brand-50 flex items-center justify-center text-4xl">🍛</div>
      )}
      <div className="p-4 flex-1 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold text-gray-900 leading-tight">{donation.foodType}</h3>
            <span className="font-mono text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded mt-0.5 inline-block">
              {trackingCode}
            </span>
          </div>
          <StatusBadge status={donation.status} />
        </div>

        <p className="text-sm font-medium text-brand-700">{donation.quantity}</p>
        {donation.description && <p className="text-xs text-gray-600 line-clamp-2">{donation.description}</p>}
        {donation.location?.address && (
          <p className="text-xs text-gray-400 truncate">📍 {donation.location.address}</p>
        )}

        <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Link to={`/track/${donation._id}`} className="text-xs text-brand-700 font-semibold hover:underline">
              View details →
            </Link>
            {onViewQR && (
              <button
                type="button"
                onClick={() => onViewQR(donation)}
                className="text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-md font-medium transition-colors flex items-center gap-1"
                title="View & Download QR Code"
              >
                <span>📱</span> QR
              </button>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

export default DonationCard;
