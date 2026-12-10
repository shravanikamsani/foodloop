import React, { useState } from "react";

const DonationQRModal = ({ donation, isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !donation) return null;

  const trackingCode = donation.trackingCode || `FR-${donation._id?.slice(-6).toUpperCase()}`;

  const copyCode = () => {
    navigator.clipboard.writeText(trackingCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadQR = () => {
    if (!donation.qrCodeData) return;
    const a = document.createElement("a");
    a.href = donation.qrCodeData;
    a.download = `QR-Donation-${trackingCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const printQR = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Food Loop Donation QR - ${trackingCode}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; text-align: center; padding: 30px; }
            .card { border: 2px dashed #15803d; border-radius: 16px; padding: 24px; max-width: 360px; margin: 0 auto; }
            .title { font-size: 20px; font-weight: bold; color: #15803d; margin-bottom: 8px; }
            .code { font-family: monospace; font-size: 18px; font-weight: bold; background: #f0fdf4; padding: 6px 12px; border-radius: 8px; display: inline-block; margin-bottom: 16px; }
            img { width: 260px; height: 260px; }
            .details { font-size: 14px; color: #475569; margin-top: 12px; text-align: left; }
            .details p { margin: 4px 0; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="title">🍲 Food Loop Donation</div>
            <div class="code">${trackingCode}</div>
            <img src="${donation.qrCodeData}" alt="QR Code" />
            <div class="details">
              <p><strong>Food:</strong> ${donation.foodType}</p>
              <p><strong>Quantity:</strong> ${donation.quantity}</p>
              <p><strong>Category:</strong> ${donation.category} (${donation.foodCategory})</p>
              <p><strong>Date:</strong> ${new Date(donation.createdAt || Date.now()).toLocaleDateString()}</p>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-gray-100 overflow-hidden transform transition-all">
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-600 to-emerald-600 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">📱</span>
            <div>
              <h3 className="font-bold text-lg leading-tight">Donation QR Verification</h3>
              <p className="text-xs text-brand-100">Scan at pickup and delivery stages</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors text-lg"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 text-center">
          {/* Tracking Code Chip */}
          <div className="inline-flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-1.5 mb-4">
            <span className="text-xs text-gray-400 font-medium">Tracking ID:</span>
            <span className="font-mono font-bold text-brand-700 text-sm tracking-wide">{trackingCode}</span>
            <button
              onClick={copyCode}
              className="text-xs text-gray-500 hover:text-brand-600 font-medium ml-1 transition-colors"
              title="Copy code"
            >
              {copied ? "✓ Copied" : "📋"}
            </button>
          </div>

          {/* QR Code Image */}
          <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-brand-200 inline-block shadow-inner mb-4">
            {donation.qrCodeData ? (
              <img
                src={donation.qrCodeData}
                alt={`QR code for ${trackingCode}`}
                className="w-56 h-56 object-contain mx-auto"
              />
            ) : (
              <div className="w-56 h-56 flex flex-col items-center justify-center bg-gray-50 text-gray-400 text-sm">
                <span>Generating QR Code...</span>
              </div>
            )}
          </div>

          {/* Donation Summary */}
          <div className="bg-gray-50/80 rounded-2xl p-4 text-left text-xs text-gray-600 space-y-1.5 border border-gray-100 mb-5">
            <div className="flex justify-between">
              <span className="text-gray-400">Food Item:</span>
              <span className="font-semibold text-gray-800">{donation.foodType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Quantity:</span>
              <span className="font-semibold text-brand-700">{donation.quantity}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Category:</span>
              <span>{donation.category} ({donation.foodCategory})</span>
            </div>
            {donation.location?.address && (
              <div className="flex justify-between">
                <span className="text-gray-400">Location:</span>
                <span className="truncate max-w-[200px]">{donation.location.address}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 border-t border-gray-200/60">
              <span className="text-gray-400">Current Status:</span>
              <span className="font-semibold capitalize text-brand-600">
                {donation.status?.replace("_", " ")}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={downloadQR}
              className="btn-primary !py-2.5 flex items-center justify-center gap-1.5 text-sm"
            >
              <span>⬇️</span> Download QR
            </button>
            <button
              onClick={printQR}
              className="btn-secondary !py-2.5 flex items-center justify-center gap-1.5 text-sm"
            >
              <span>🖨️</span> Print Label
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DonationQRModal;

