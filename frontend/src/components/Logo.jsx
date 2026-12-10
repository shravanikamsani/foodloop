import React from "react";

/**
 * Food Loop Logo:
 * Dynamic loop / infinity bowl mark with vibrant emerald and warm orange gradient
 */
const Logo = ({ size = 36, showText = true, textClass = "" }) => (
  <div className="flex items-center gap-2.5 select-none">
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="foodloop-grad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16A34A" />
          <stop offset="55%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="foodloop-accent" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>

      {/* Outer infinity-style circular loop */}
      <circle cx="24" cy="24" r="20" stroke="url(#foodloop-grad)" strokeWidth="3" strokeDasharray="38 12" strokeLinecap="round" opacity="0.9" />

      {/* Sustainable food bowl in center */}
      <path
        d="M12 24C12 24 12 34 24 34C36 34 36 24 36 24H12Z"
        fill="url(#foodloop-grad)"
      />
      <rect x="10" y="21" width="28" height="3" rx="1.5" fill="url(#foodloop-grad)" />

      {/* Renewable leaf / loop circulation steam */}
      <path
        d="M24 8C20 12 21 16 24 18C27 16 28 12 24 8Z"
        fill="url(#foodloop-accent)"
      />
      {/* Dynamic loop motion dot */}
      <circle cx="39" cy="16" r="2.5" fill="#EA580C" />
    </svg>

    {showText && (
      <div className="flex flex-col leading-none">
        <span className={`font-black tracking-tight text-gray-900 ${textClass || "text-xl"}`}>
          Food<span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-600 to-orange-500">Loop</span>
        </span>
        <span className="text-[9px] uppercase tracking-wider font-semibold text-gray-400 mt-0.5">
          Surplus to Sustenance
        </span>
      </div>
    )}
  </div>
);

export default Logo;
