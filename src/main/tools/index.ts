import { z } from 'zod';
import { browserTools } from './browser';
import { chromeTools } from './chrome';
import { desktopTools } from './desktop';
import { fileTools } from './files';

/** What a tool gives back: text, or for see_screen a description plus a PNG picture (data URL). */
export type ToolResult = string | { text: string; image: string };

// Every agent tool, by category. Each one has what the model is told, the input it takes, and its function.
const TOOLS: Record<string, { description: string; schema: z.ZodObject; run: (args: never) => Promise<ToolResult> }> = {
  ...desktopTools,
  ...fileTools,
  ...browserTools,
  ...chromeTools,
};

/** The tools for the model: name, description and input as JSON schema (the renderer can't use zod objects from here). */
export function listTools() {
  return Object.entries(TOOLS).map(([name, { description, schema }]) => ({ name, description, schema: z.toJSONSchema(schema) }));
}

/** Runs one agent tool for the renderer: only known tools, only with input that matches their schema. */
export async function runTool(name: unknown, input: unknown): Promise<ToolResult> {
  if (typeof name !== 'string' || !Object.hasOwn(TOOLS, name)) throw new Error(`There's no tool called "${name}".`);

  const parsed = TOOLS[name].schema.safeParse(input ?? {});
  if (!parsed.success) throw new Error(`Wrong input for ${name}: ${parsed.error.issues[0]?.message}.`);

  try {
    return await TOOLS[name].run(parsed.data as never);
  } catch (error) {
    // Playwright and command errors are long; the first line says what went wrong.
    throw new Error(String(error instanceof Error ? error.message : error).split('\n')[0]);
  }
}
