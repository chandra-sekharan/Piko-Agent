const TONES = {
  error: "border-red-200 bg-red-50 text-red-600",
  info: "border-[#E4E0EA] bg-[#F8F7FB] text-[#716C79]",
};

function Notice({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <div className={`rounded-md border px-3 py-2 text-[9px] ${TONES[tone]}`}>{children}</div>
  );
}

export default Notice;
