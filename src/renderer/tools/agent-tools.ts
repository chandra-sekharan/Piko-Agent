import { tool } from '@langchain/core/tools';

export async function loadAgentTools() {
  const definitions = await window.piko.tools.list();
  return definitions.map(({ name, description, schema }) =>
    tool(
      async (args) => {
        try {
          const result = await window.piko.tools.run(name, args as object);
          if (typeof result === 'string') return result;
          return [
            { type: 'text', text: result.text },
            { type: 'image_url', image_url: { url: result.image } },
          ];
        } catch (error) {
          throw new Error(String(error instanceof Error ? error.message : error).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
        }
      },
      { name, description, schema }
    )
  );
}
