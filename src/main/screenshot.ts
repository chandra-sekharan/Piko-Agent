import { app, desktopCapturer, screen } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { hidePiko, showPiko } from './piko-window';

function screenshotsDir() {
  return path.join(app.getPath('pictures'), 'Piko');
}

export async function grabScreen() {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { width, height } = display.size;

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: Math.round(width * display.scaleFactor), height: Math.round(height * display.scaleFactor) },
  });
  const picture = (sources.find((source) => source.display_id === String(display.id)) ?? sources[0])?.thumbnail;
  if (!picture || picture.isEmpty()) throw new Error("Couldn't capture the screen.");
  return { picture, display };
}

// Saved screenshots leave Piko out; the model's see_screen keeps him in (no flicker).
export async function captureScreen() {
  await hidePiko();
  const { picture } = await grabScreen().finally(showPiko);

  const target = path.join(screenshotsDir(), `screenshot-${new Date().toISOString().replace(/[:.]/g, '-')}.png`);
  await fs.mkdir(screenshotsDir(), { recursive: true });
  await fs.writeFile(target, picture.toPNG());

  return target;
}
