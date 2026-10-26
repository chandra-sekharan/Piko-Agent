import idleGif from '../../assets/animations/idle.gif';
import thinkingGif from '../../assets/animations/thinking.gif';
import workingGif from '../../assets/animations/working.gif';
import sleepingGif from '../../assets/animations/sleeping.gif';
import observingGif from '../../assets/animations/observing.gif';
import walkingGif from '../../assets/animations/walk.gif';
import doneGif from '../../assets/animations/done.gif';

/**
 * What Piko is doing while he handles a message; `null` when he's free.
 * - thinking:  the model is working out what to do
 * - observing: running tools that only look things up
 * - working:   running tools that change something
 * - done:      a task that used tools is finished and its answer is coming in
 * - replying:  the answer is coming in or being spoken
 */
export type Activity = 'thinking' | 'observing' | 'working' | 'done' | 'replying' | null;

export interface PikoAnimation {
  src: string;
  /** Moves and scales the GIF so Piko stands in the same spot in every animation. */
  transform: string;
  /** Shown at least this long, so steps that finish instantly (most tools take a few ms) are still seen. */
  minMs: number;
}

/*
 * The GIFs are all 640x640 but draw Piko at slightly different sizes and spots.
 * Each one is lined up so the centre of his head lands on ANCHOR.x and his feet on ANCHOR.y.
 */
const GIF_SIZE = 640;
const ANCHOR = { x: 300, y: 434 };
export const ANIMATION_ORIGIN = `${(ANCHOR.x / GIF_SIZE) * 100}% ${(ANCHOR.y / GIF_SIZE) * 100}%`;

const HOLD_MS = 1500;

function animation(src: string, headX: number, feetY: number, { scale = 1, minMs = 0 } = {}) {
  const percent = (px: number) => `${((scale * px) / GIF_SIZE) * 100}%`;
  return {
    src,
    transform: `translate(${percent(ANCHOR.x - headX)}, ${percent(ANCHOR.y - feetY)}) scale(${scale})`,
    minMs,
  };
}

// Head centre and feet, measured from each GIF.
const IDLE = animation(idleGif, 300, 452, { scale: 0.87 });
const THINKING = animation(thinkingGif, 320, 434);
const OBSERVING = animation(observingGif, 295, 431, { minMs: HOLD_MS });
const WORKING = animation(workingGif, 315, 459, { minMs: HOLD_MS });
const DONE = animation(doneGif, 285, 430, { minMs: HOLD_MS });
const SLEEPING = animation(sleepingGif, 317, 422);
const WALKING = animation(walkingGif, 295, 443);

export const ALL_ANIMATIONS = [IDLE, THINKING, OBSERVING, WORKING, DONE, SLEEPING, WALKING];

/** Tools that only look things up. Every other tool counts as working. */
const OBSERVING_TOOLS = new Set([
  'list_notes',
  'read_note',
  'list_reminders',
  'take_screenshot',
  'find',
  'list_windows',
  'see_screen',
  'browser_inspect',
  'browser_verify',
  'chrome_profiles',
  'find_profile_for',
]);

export function activityForTools(toolNames: string[]) {
  return toolNames.every((name) => OBSERVING_TOOLS.has(name)) ? 'observing' : 'working';
}

const ACTIVITY_ANIMATIONS: Record<NonNullable<Activity>, PikoAnimation> = {
  thinking: THINKING,
  observing: OBSERVING,
  working: WORKING,
  done: DONE,
  replying: IDLE,
};

/**
 * A ringing reminder comes first, then what he's doing for a message. When he's free:
 * sleeping if the mic is muted, walking if nothing has happened for a while, otherwise idle.
 */
export function pickAnimation({
  ringing,
  activity,
  muted,
  bored,
}: {
  ringing: boolean;
  activity: Activity;
  muted: boolean;
  bored: boolean;
}) {
  if (ringing) return DONE;
  if (activity) return ACTIVITY_ANIMATIONS[activity];
  if (muted) return SLEEPING;
  if (bored) return WALKING;
  return IDLE;
}
