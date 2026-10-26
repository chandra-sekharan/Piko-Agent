import { CheckCircle2, Loader2, XCircle, type LucideIcon } from 'lucide-react';
import Card from './card';

function StatCard({
  icon: Icon,
  label,
  value,
  status,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  /** Adds a status icon: true = good, false = problem, null = checking. */
  status?: boolean | null;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] font-medium text-[#716C79]">
          <Icon size={12} strokeWidth={2.2} />
          {label}
        </span>

        {status === null && <Loader2 size={12} strokeWidth={2.4} className="animate-spin text-[#9B96A3]" />}
        {status === true && <CheckCircle2 size={12} strokeWidth={2.4} className="text-emerald-500" />}
        {status === false && <XCircle size={12} strokeWidth={2.4} className="text-red-500" />}
      </div>

      <p className="mt-2 truncate text-[15px] font-semibold text-[#292531]">{value}</p>
    </Card>
  );
}

export default StatCard;
