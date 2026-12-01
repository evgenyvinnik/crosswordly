import { IconProps } from './IconTypes';

/** A trophy, for the Game Center menu item. */
const TrophyIcon = (props: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...props}
  >
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
    <path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.7M17 6h2.5a2.5 2.5 0 0 1-2.6 3.7" />
    <path d="M12 14v3M8.5 20h7M9.5 17h5v3h-5z" />
  </svg>
);

export default TrophyIcon;
