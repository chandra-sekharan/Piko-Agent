import { useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import type { ModelOption } from "../../../piko";
import { chatWithPiko } from "../../../lib/ollama-chat";
import type { Turn } from "../../pikobot/components/pikoChat";
import Notice from "./notice";

const STARTER_PROMPTS = ["Say hello!", "Tell me a fun fact", "What can you help with?"];

/** A small chat box. Calls `onReply(true)` once the model answers, `onReply(false)` if it fails. */
function ChatPlayground({
  model,
  onReply,
}: {
  model: ModelOption;
  onReply: (ok: boolean) => void;
}) {
  const [messages, setMessages] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [replying, setReplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const sendMessage = (text: string) => {
    const content = text.trim();
    if (!content || replying) return;

    const history: Turn[] = [...messages, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setReplying(true);
    setError(null);

    // Append each streamed piece of the reply to the last (assistant) message.
    const appendChunk = (chunk: string) => {
      setMessages((current) => {
        const last = current[current.length - 1];
        if (!last || last.role !== "assistant") return current;
        return [...current.slice(0, -1), { ...last, content: last.content + chunk }];
      });
    };

    // The model isn't saved until "Finish Setup", so name it here.
    chatWithPiko(content, { onText: appendChunk }, { provider: "ollama", model: model.name })
      .then((reply) => {
        if (reply.trim()) onReply(true);
      })
      .catch((err: unknown) => {
        // Drop the empty assistant bubble and show what went wrong instead.
        setMessages(history);
        setError(err instanceof Error ? err.message : "The model did not respond");
        onReply(false);
      })
      .finally(() => setReplying(false));
  };

  return (
    <>
      <div className="mt-3 overflow-hidden rounded-md border border-[#E4E0EA] bg-[#F8F7FB]">
        <div className="h-[170px] space-y-2 overflow-y-auto px-3 py-2.5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2">
              <p className="text-[9px] text-[#9B96A3]">Try one of these, or type your own</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-full border border-[#DED9E5] bg-white px-2.5 py-1 text-[9px] text-[#45414E] transition hover:border-[#6342ED] hover:text-[#6342ED]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-2.5 py-1.5 text-[10px] leading-[1.5] ${
                    message.role === "user"
                      ? "bg-[#6342ED] text-white"
                      : "border border-[#E4E0EA] bg-white text-[#38333F]"
                  }`}
                >
                  {message.content || (
                    <Loader2 size={11} strokeWidth={2.4} className="animate-spin text-[#9B96A3]" />
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-1.5 border-t border-[#E4E0EA] bg-white px-2 py-1.5"
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={`Message ${model.label}...`}
            disabled={replying}
            className="h-7 flex-1 bg-transparent px-1 text-[10px] text-[#38333F] outline-none placeholder:text-[#9B96A3] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={replying || !input.trim()}
            aria-label="Send message"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] bg-[#6342ED] text-white transition hover:bg-[#5635DF] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {replying ? (
              <Loader2 size={11} strokeWidth={2.4} className="animate-spin" />
            ) : (
              <Send size={11} strokeWidth={2.4} />
            )}
          </button>
        </form>
      </div>

      {error && (
        <div className="mt-2">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </>
  );
}

export default ChatPlayground;
