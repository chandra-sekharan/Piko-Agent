import { tool } from '@langchain/core/tools';
import { z } from 'zod';

export const screenshotTool = tool(
  async () => {
    const filePath = await window.piko.screenshot.capture();
    const fileName = filePath.split(/[\\/]/).pop();
    return `Took a screenshot and saved it as ${fileName} in the Piko folder in Pictures.`;
  },
  {
    name: 'take_screenshot',
    description: "Take a screenshot of the user's screen and save it.",
    schema: z.object({}),
  }
);
