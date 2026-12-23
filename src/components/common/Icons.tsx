/** One DreamCoin, small enough to sit beside a line of text. It carries the same moon as the rendered coins. */
export const CoinMark = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
    <circle cx="10" cy="10" r="9.5" fill="#b96a00" />
    <circle cx="10" cy="10" r="8" fill="#ffc02e" />
    <path d="M12.900 13.300A4.900 4.900 0 1 1 9.300 5.100a4 4 0 0 0 3.600 8.200Z" fill="#8a4b00" />
  </svg>
);
