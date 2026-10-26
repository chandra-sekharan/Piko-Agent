import type { LucideIcon } from 'lucide-react';
import Card from '../components/card';
import PageHeader from '../components/pageHeader';

function ComingSoonPage({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div>
      <PageHeader title={title} description={description} />

      <Card className="flex h-[260px] flex-col items-center justify-center text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#E9E5F5]">
          <Icon size={20} strokeWidth={2} className="text-[#6342ED]" />
        </div>
        <p className="text-[12px] font-semibold text-[#302C39]">Coming soon</p>
        <p className="mt-1 text-[10px] text-[#716C79]">{title} isn't ready yet.</p>
      </Card>
    </div>
  );
}

export default ComingSoonPage;
