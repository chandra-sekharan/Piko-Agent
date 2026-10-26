function StepHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-[14px] font-semibold text-[#302C39]">{title}</h2>
      <p className="mt-1 text-[10px] leading-[1.5] text-[#716C79]">{description}</p>
    </div>
  );
}

export default StepHeading;
