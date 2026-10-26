import { ChatOllama } from '@langchain/ollama';
import { ChatOpenAI } from '@langchain/openai';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatGoogle } from '@langchain/google';
import { ChatOpenRouter } from '@langchain/openrouter';

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434';

export interface ModelChoice {
  provider: string;
  model: string;
}


export async function createChatModel({ provider, model }: ModelChoice) {
  if (provider === 'ollama') {
    return new ChatOllama({
      model,
      baseUrl: OLLAMA_BASE_URL,
      numCtx: 8192,
      numThread: 2,
      temperature: 0,
      think: false,
      keepAlive: '60m',
    });
  }

  const apiKey = await window.piko.settings.getApiKey(provider);
  if (!apiKey) throw new Error(`There's no ${provider} API key yet - run setup again to add it.`);

  const maxRetries = 1;

  switch (provider) {
    case 'openai':
      return new ChatOpenAI({ model, apiKey, temperature: 0, maxRetries, configuration: { dangerouslyAllowBrowser: true } });
    case 'anthropic':
      return new ChatAnthropic({ model, apiKey, maxRetries, clientOptions: { dangerouslyAllowBrowser: true } });
    case 'google':
      return new ChatGoogle(model, { apiKey, temperature: 0, maxRetries, thinkingLevel: 'minimal' });
    case 'openrouter':
      return new ChatOpenRouter(model, { apiKey, temperature: 0, maxRetries });
    default:
      throw new Error(`Unknown provider "${provider}".`);
  }
}
