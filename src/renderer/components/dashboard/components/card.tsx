function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-lg border border-[#E4E0EA] bg-white p-4 shadow-[0_1px_3px_rgba(45,38,70,0.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export default Card;
