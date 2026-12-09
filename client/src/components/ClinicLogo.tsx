import React from 'react';

interface ClinicLogoProps {
  size?: number;
  light?: boolean;
  showText?: boolean;
  subtitle?: string;
}

export const ClinicLogo: React.FC<ClinicLogoProps> = ({
  size = 40,
  light = false,
  showText = true,
  subtitle = 'Traditional Ayurveda, Holistic Healing.',
}) => {
  return (
    <div className="flex items-center gap-3 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="Sree Priya Clinic Emblem"
      >
        <circle
          cx="32"
          cy="32"
          r="30"
          fill={light ? '#F8F5EC' : '#164B36'}
          stroke="#C5A45B"
          strokeWidth="2.5"
        />
        {/* Outer lotus petals / aura */}
        <path
          d="M32 11C26 19 25 28 32 38C39 28 38 19 32 11Z"
          fill={light ? '#164B36' : '#A8B99B'}
          opacity="0.92"
        />
        {/* Left medicinal leaf */}
        <path
          d="M31 44C20 42 15 33 16 23C24 24 30 30 31 44Z"
          fill={light ? '#245B43' : '#F8F5EC'}
        />
        {/* Right medicinal leaf */}
        <path
          d="M33 44C44 42 49 33 48 23C40 24 34 30 33 44Z"
          fill={light ? '#245B43' : '#F8F5EC'}
        />
        {/* Ayurvedic Kalasha / stem */}
        <path
          d="M25 46C27 49 30 51 32 51C34 51 37 49 39 46H25Z"
          fill="#C5A45B"
        />
        <circle cx="32" cy="24" r="2.5" fill="#C5A45B" />
      </svg>

      {showText && (
        <div className="leading-tight">
          <div
            className={`font-display text-lg font-bold tracking-wide ${
              light ? 'text-white' : 'text-[#164B36]'
            }`}
          >
            SREE PRIYA CLINIC
          </div>
          {subtitle && (
            <div
              className={`text-[11px] font-medium ${
                light ? 'text-[#C5A45B]' : 'text-[#80664A]'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
