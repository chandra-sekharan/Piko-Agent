function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#292531]">{title}</h1>
      <p className="mt-1 text-[11px] text-[#686375]">{description}</p>
    </div>
  );
}

export default PageHeader;
