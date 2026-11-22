type CardBackProps = {
  className?: string;
};

// A face-down hand-sized card (72×104). Decorative: put aria-hidden on its container.
export function CardBack({ className = '' }: CardBackProps) {
  return (
    <span
      className={`block h-[104px] w-[72px] rounded-xl border-3 border-surface bg-table-back ${className}`}
    />
  );
}
