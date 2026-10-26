import { useEffect, useRef, useState } from 'react';
import { ALL_ANIMATIONS, ANIMATION_ORIGIN, type PikoAnimation } from '../animations';
import { useAnimationPlayer } from '../useAnimationPlayer';

const DRAG_THRESHOLD_PX = 4;

// Load every GIF up front so switching never waits on a download and shows a blank frame.
for (const { src } of ALL_ANIMATIONS) {
  const image = new Image();
  image.src = src;
}

function PikoCharacter({
  animation,
  onClick,
  onMenu,
}: {
  animation: PikoAnimation;
  onClick: () => void;
  onMenu: () => void;
}) {
  const showing = useAnimationPlayer(animation);

  // Crossfade: the old animation fades out while the new one fades in, then the old one is removed.
  const [layers, setLayers] = useState([showing]);
  useEffect(() => {
    setLayers((current) => {
      const top = current[current.length - 1];
      return top === showing ? current : [top, showing];
    });
  }, [showing]);

  const press = useRef<{
    pointerX: number;
    pointerY: number;
    windowX: number;
    windowY: number;
    dragging: boolean;
  } | null>(null);

  return (
    <div
      className="relative h-[210px] w-[210px] shrink-0 cursor-pointer"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press.current = {
          pointerX: event.screenX,
          pointerY: event.screenY,
          windowX: window.screenX,
          windowY: window.screenY,
          dragging: false,
        };
      }}
      onPointerMove={(event) => {
        const start = press.current;
        if (!start) return;

        const dx = event.screenX - start.pointerX;
        const dy = event.screenY - start.pointerY;
        if (!start.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

        start.dragging = true;
        window.piko.piko.moveTo(start.windowX + dx, start.windowY + dy);
      }}
      onPointerUp={() => {
        const wasDrag = press.current?.dragging;
        press.current = null;
        if (!wasDrag) onClick();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu();
      }}
    >
      {layers.map((layer) => (
        <img
          key={layer.src}
          src={layer.src}
          alt={layer === showing ? 'Piko' : ''}
          draggable={false}
          onAnimationEnd={() => {
            if (layer === showing) setLayers([layer]);
          }}
          style={{ transform: layer.transform, transformOrigin: ANIMATION_ORIGIN }}
          className={`${layer === showing ? 'piko-fade-in' : 'piko-fade-out'} absolute inset-0 h-full w-full object-contain`}
        />
      ))}
    </div>
  );
}

export default PikoCharacter;
