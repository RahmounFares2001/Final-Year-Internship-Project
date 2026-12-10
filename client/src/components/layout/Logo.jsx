export default function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="19" stroke="#0f67ad" strokeWidth="6" />
      <path
        d="M9 31 A17 17 0 0 0 39 31"
        stroke="#6aae2f"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
