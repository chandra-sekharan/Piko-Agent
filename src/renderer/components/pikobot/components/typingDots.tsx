function TypingDots() {
  return (
    <span className="flex h-[17px] items-center gap-1" aria-label="Piko is typing">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#9B96A3]"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

export default TypingDots;
