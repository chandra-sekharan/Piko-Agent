import { useEffect, useRef, useState } from 'react';
import type { PikoAnimation } from './animations';

/**
 * Plays the requested animation, but lets the one on screen finish its `minMs` first.
 * Waiting animations with a `minMs` (like done) still get their turn, once each; others are skipped.
 */
export function useAnimationPlayer(requested: PikoAnimation) {
  // queue[0] is on screen; the rest are waiting.
  const [queue, setQueue] = useState([requested]);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    setQueue((current) => {
      const [showing, ...waiting] = current;
      const kept = waiting.filter((each, index) => each.minMs > 0 && each !== requested && waiting.indexOf(each) === index);
      return requested === showing && kept.length === 0 ? [showing] : [showing, ...kept, requested];
    });
  }, [requested]);

  const showing = queue[0];

  useEffect(() => {
    shownAt.current = Date.now();
  }, [showing]);

  useEffect(() => {
    if (queue.length < 2) return;
    const remaining = shownAt.current + showing.minMs - Date.now();
    const timer = window.setTimeout(() => setQueue((current) => current.slice(1)), Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [queue, showing]);

  return showing;
}
