import type { LucideIcon } from "lucide-react";

interface CardHeaderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  decoration?: React.ReactNode;
}

function CardHeader({ icon: Icon, title, description, decoration }: CardHeaderProps) {
  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <Icon
          size={14}
          strokeWidth={2.3}
          className="text-[#6342ED]"
        />

        <h2 className="text-[13px] font-semibold leading-none text-[#302C39]">
          {title}
        </h2>
      </div>

      <p className="mt-3 max-w-[235px] text-[9px] leading-[1.45] text-[#716C79]">
        {description}
      </p>

      <div className="pointer-events-none absolute right-0 top-0 text-[#D4D0DA]">
        {decoration}
      </div>
    </div>
  );
}

export default CardHeader;  