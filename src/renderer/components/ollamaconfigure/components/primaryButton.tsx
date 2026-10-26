import type { LucideIcon } from "lucide-react";

function PrimaryButton({
  children,
  onClick,
  disabled,
  icon: Icon,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-8 w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#6342ED] text-[11px] font-medium text-white transition hover:bg-[#5635DF] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
      {Icon && <Icon size={12} strokeWidth={2.4} />}
    </button>
  );
}

export default PrimaryButton;
