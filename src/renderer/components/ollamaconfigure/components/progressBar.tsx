function ProgressBar({ progress }: { progress?: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEEAF2]">
      <div
        className="h-full rounded-full bg-[#6342ED] transition-all duration-300"
        style={{ width: `${progress ?? 0}%` }}
      />
    </div>
  );
}

export default ProgressBar;
