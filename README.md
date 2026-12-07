<p align="center">
  <img src="src/renderer/assets/logo.png" alt="Piko" width="160" />
</p>

<h1 align="center">Piko</h1>

<p align="center">A little penguin that lives on your desktop and gets things done for you.</p>

---

Piko is a desktop AI agent. Chat with him or talk to him, and he works on your computer: opens apps and files, takes notes, sets reminders, looks at your screen and uses the web for you.

He runs on a **local model with Ollama** (private, no internet needed) or on a **cloud model** with your own API key.

## Demo

<p align="center">
  <a href="https://youtu.be/-ovi9TtLtUU">
    <img src="https://img.youtube.com/vi/-ovi9TtLtUU/maxresdefault.jpg" alt="Watch the Piko demo" width="720" />
  </a>
</p>

<p align="center"><a href="https://youtu.be/-ovi9TtLtUU">▶ Watch the demo on YouTube</a></p>

## What Piko can do

- **Chat and voice**: type or talk; Piko listens and talks back, all on your computer.
- **Notes**: create, edit and delete sticky notes.
- **Reminders**: one-time, daily or weekly, with snooze.
- **Desktop**: open apps, files and websites, find files, manage windows, type and click.
- **Files**: search, open, create, move and copy files and folders.
- **Screen**: see what's on screen and take screenshots.
- **Browser**: open websites, fill in forms, click buttons and send messages (like WhatsApp Web) in Chrome.

## Models

| Provider | Models |
|---|---|
| Ollama (local) | Qwen3.5, Gemma 4, Bonsai 2 and other Ollama models |
| Anthropic | Claude |
| OpenAI | GPT |
| Google | Gemini |
| OpenRouter | Any model on OpenRouter |

Pick one when you first open Piko. API keys are kept encrypted on your computer.

## Getting started

```sh
npm install
npm start
```

Build an installer:

```sh
npm run make
```

## Built with

Electron, React, TypeScript, Vite, LangChain / LangGraph, Playwright and sherpa-onnx.

## License

[MIT](LICENSE)
