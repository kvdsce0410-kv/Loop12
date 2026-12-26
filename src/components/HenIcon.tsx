import React from 'react';

interface HenIconProps {
  className?: string;
}

export const HenIcon: React.FC<HenIconProps> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Hen body, tail, upright neck & head */}
    <path
      d="M12.2 7.2C12.5 5.6 15.5 5.4 16.5 6.9C17.1 7.8 17.0 9.0 16.7 9.9C18.2 11.1 18.5 13.3 17.4 15.2C16.2 17.1 13.9 18.1 11.3 18.1C7.9 18.1 5.1 16.0 4.1 12.6C3.4 10.6 3.2 8.9 4.2 7.6C5.4 7.8 6.1 10.0 8.8 10.4C10.9 10.3 11.9 9.0 12.2 7.2Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Comb on top of head */}
    <path
      d="M12.8 6.1C12.6 4.7 13.6 4.2 14.3 5.1C14.6 3.7 15.8 3.9 15.8 5.2C16.5 4.7 17.1 5.4 16.4 6.5"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Beak */}
    <path
      d="M16.9 7.3L19.8 8.3L16.9 9.4"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Eye */}
    <circle cx="15.0" cy="7.9" r="0.85" fill="currentColor" />
    {/* Wing */}
    <path
      d="M8.7 13.0C9.7 15.3 12.5 15.7 14.0 14.0C14.5 13.3 14.5 12.5 14.0 11.9"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Legs & feet */}
    <path
      d="M10.4 18.1V20.8M9.0 20.8H11.5M13.6 18.1V20.8M12.3 20.8H14.9"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);
