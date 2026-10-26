import React, { useEffect, useState } from "react";
import {Brain , Terminal, KeyRound, Cpu, LockKeyhole, Download, ChevronDown } from "lucide-react";
import type { HardwareStatus } from "../../piko";
import { chatWithPiko } from "../../lib/ollama-chat";
import StatusRow from "./components/statusRow";
import CardHeader from "./components/cardHeader";

interface OllamaCardProps {
  onSetupOllama: () => void;
}

function OllamaCard({ onSetupOllama }: OllamaCardProps) {
  const [ollamaInstalled, setOllamaInstalled] = useState<boolean | null>(null);
  const [hardware, setHardware] = useState<HardwareStatus | null>(null);

  useEffect(() => {
    let cancelled = false;

    window.piko.system
      .checkOllama()
      .then((installed) => {
        if (!cancelled) setOllamaInstalled(installed);
      })
      .catch(() => {
        if (!cancelled) setOllamaInstalled(false);
      });

    window.piko.system
      .getHardware()
      .then((status) => {
        if (!cancelled) setHardware(status);
      })
      .catch(() => {
        if (!cancelled) setHardware({ totalMemGB: 0, cpuCores: 0, meetsRequirements: false });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="flex min-h-[267px] flex-col rounded-lg border border-[#DDD9E6] bg-white p-[15px] shadow-[0_1px_3px_rgba(45,38,70,0.04)]">
      <CardHeader
        icon={Terminal}
        title="Run locally with Ollama"
        description="Private, offline and free. Your AI model runs directly on your computer."
      />

      <div className="mt-4 space-y-2">
        <StatusRow
          icon={Brain}
          label="Ollama Status"
          status={ollamaInstalled === null ? "checking" : ollamaInstalled ? "pass" : "fail"}
          statusLabel={ollamaInstalled === null ? undefined : ollamaInstalled ? "Installed" : undefined}
        />

        <StatusRow
          icon={Cpu}
          label="Hardware Check"
          status={hardware === null ? "checking" : hardware.meetsRequirements ? "pass" : "fail"}
          statusLabel={
            hardware === null
              ? undefined
              : hardware.meetsRequirements
                ? `${hardware.totalMemGB}GB RAM`
                : "Insufficient"
          }
        />
      </div>

      <div className="mt-auto pt-4">
        <div className="mb-4 h-px bg-[#EEEAF2]" />

        <button
          type="button"
          onClick={onSetupOllama}
          className="flex h-7 w-full items-center justify-center gap-1.5 rounded-[5px] bg-[#6342ED] text-[11px] font-medium text-white transition hover:bg-[#5635DF] disabled:cursor-not-allowed disabled:opacity-70"
        >
          <Download
            size={11}
            strokeWidth={2.4}
          />

          {ollamaInstalled ? "Configure" : "Install Ollama"}
        </button>
      </div>
    </section>
  );
}

// The cloud providers to pick from, with example key and model names for the inputs.
const API_PROVIDERS: Record<string, { label: string; keyHint: string; modelHint: string }> = {
  openai: { label: "OpenAI", keyHint: "sk-...", modelHint: "gpt-4.1-mini" },
  anthropic: { label: "Anthropic", keyHint: "sk-ant-...", modelHint: "claude-sonnet-5-5" },
  google: { label: "Google", keyHint: "AIza...", modelHint: "gemini-2.5-flash" },
  openrouter: { label: "OpenRouter", keyHint: "sk-or-...", modelHint: "openai/gpt-4o-mini" },
};

interface ApiCardProps {
  onConnected: (model: string, provider: string) => void;
}

function ApiCard({ onConnected }: ApiCardProps) {
  const [provider, setProvider] = useState("openrouter");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Saves the key, then sends one message to check the key and model work before finishing setup.
  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      await window.piko.settings.saveApiKey(provider, apiKey.trim());
      await chatWithPiko("Say hello in five words.", { onText: () => undefined }, { provider, model: model.trim() });
      onConnected(model.trim(), provider);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught);
      setError(message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ""));
    } finally {
      setConnecting(false);
    }
  };

  return (
    <section className="flex min-h-[267px] flex-col rounded-lg border border-[#DDD9E6] bg-white p-[15px] shadow-[0_1px_3px_rgba(45,38,70,0.04)]">
      <CardHeader
        icon={KeyRound}
        title="Use an API key"
        description="Connect your own AI provider and model."
      />

      <div className="mt-3">
        <label className="block">
          <span className="mb-1 block font-mono text-[9px] text-[#595361]">
            Provider
          </span>

          <div className="relative">
            <select
              value={provider}
              onChange={(event) =>
                setProvider(event.target.value)
              }
              className="h-[24px] w-full appearance-none rounded-[4px] border border-[#DED9E5] bg-[#FAF9FC] px-2 pr-7 text-[9px] text-[#38333F] outline-none transition focus:border-[#6342ED] focus:ring-1 focus:ring-[#6342ED]/10"
            >
              {Object.entries(API_PROVIDERS).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <ChevronDown
              size={11}
              strokeWidth={2}
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#595361]"
            />
          </div>
        </label>

        <label className="mt-3 block">
          <span className="mb-1 block font-mono text-[9px] text-[#595361]">
            API Key
          </span>

          <div className="flex h-[22px] items-center rounded-[4px] border border-[#DED9E5] bg-[#FAF9FC] px-2 transition focus-within:border-[#6342ED] focus-within:ring-1 focus-within:ring-[#6342ED]/10">
            <KeyRound
              size={9}
              strokeWidth={2}
              className="mr-1.5 shrink-0 text-[#716C79]"
            />

            <input
              type="password"
              value={apiKey}
              onChange={(event) =>
                setApiKey(event.target.value)
              }
              placeholder={API_PROVIDERS[provider].keyHint}
              className="min-w-0 flex-1 bg-transparent font-mono text-[9px] text-[#38333F] outline-none placeholder:text-[#9B96A3]"
            />
          </div>
        </label>

        <label className="mt-3 block">
          <span className="mb-1 block font-mono text-[9px] text-[#595361]">
            Model
          </span>

          <input
            value={model}
            onChange={(event) =>
              setModel(event.target.value)
            }
            placeholder={API_PROVIDERS[provider].modelHint}
            className="h-[22px] w-full rounded-[4px] border border-[#DED9E5] bg-[#FAF9FC] px-2 font-mono text-[9px] text-[#38333F] outline-none transition placeholder:text-[#9B96A3] focus:border-[#6342ED] focus:ring-1 focus:ring-[#6342ED]/10"
          />
        </label>

        <div className="mt-3 flex h-[24px] items-center gap-1.5 rounded-[3px] border border-[#DED9E5] bg-[#F8F7FB] px-2">
          <LockKeyhole
            size={9}
            strokeWidth={2}
            className="shrink-0 text-[#696371]"
          />

          <span className="font-mono text-[8px] leading-none text-[#625D6B]">
            Your API key is stored securely on this device.
          </span>
        </div>
      </div>

      <div className="mt-auto pt-4">
        <div className="mb-4 h-px bg-[#EEEAF2]" />

        {error && <p className="mb-2 line-clamp-3 text-[9px] text-red-600">{error}</p>}

        <button
          type="button"
          onClick={handleConnect}
          disabled={connecting || !apiKey.trim() || !model.trim()}
          className="flex h-7 w-full items-center justify-center rounded-[5px] border border-[#DED9E5] bg-white text-[11px] font-medium text-[#393440] transition hover:bg-[#F8F6FB] hover:border-[#CFC9DA] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {connecting ? "Checking the model..." : "Connect"}
        </button>
      </div>
    </section>
  );
}

interface SetupChoiceProps {
  /** Opens the Ollama setup wizard. Triggered by either the "Install Ollama" or "Configure" button. */
  onSetupOllama: () => void;
  /** The API key and model worked; finish setup with them. */
  onApiConnected: (model: string, provider: string) => void;
}

const SetupChoice = ({ onSetupOllama, onApiConnected }: SetupChoiceProps) => {
  return (
    <div className="piko-background flex min-h-screen w-full flex-col text-[#252331]">
      <main className="flex flex-1 flex-col">
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="flex w-full max-w-[670px] flex-col items-center">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-[#D9D4E5] bg-[#E9E5F5]">
              <Brain 
                size={23}
                strokeWidth={2.2}
                className="text-[#575160]"
              />
            </div>

            <h1 className="text-center text-[21px] font-semibold leading-tight tracking-[-0.02em] text-[#292531]">
              Meet your desktop companion.
            </h1>

            <p className="mt-1 text-center text-[11px] text-[#686375]">
              Choose how Piko should think. You can change this later.
            </p>

            <div className="mt-7 grid w-full grid-cols-1 gap-[14px] sm:grid-cols-2">
              <OllamaCard onSetupOllama={onSetupOllama} />
              <ApiCard onConnected={onApiConnected} />
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}

export default SetupChoice;