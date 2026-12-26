import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Volume2,
  Zap,
  Camera,
  DoorOpen,
} from 'lucide-react';
import { WorldHudTelemetry } from '../types/game';

interface TouchControlsProps {
  visible: boolean;
  hud: WorldHudTelemetry;
  onJoystick: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onSprint: (active: boolean) => void;
  onJump: () => void;
  onInteract: () => void;
  onHeadlights: () => void;
  onLeftInd: () => void;
  onRightInd: () => void;
  onHorn: (active: boolean) => void;
  onCycleCamera: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  hud,
  onJoystick,
  onCameraDrag,
  onSprint,
  onJump,
  onInteract,
  onHeadlights,
  onLeftInd,
  onRightInd,
  onHorn,
  onCycleCamera,
}) => {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const activeJoyPointer = useRef<number | null>(null);
  const camPointer = useRef<{ id: number; x: number; y: number } | null>(null);

  if (!visible) return null;

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const resetJoystick = () => {
    activeJoyPointer.current = null;
    setKnobPos({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  return (
    <>
      {/* Full-viewport touch/pointer camera look surface (behind HUD & buttons) */}
      <div
        className="fixed inset-0 z-10 pointer-events-auto touch-none"
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (camPointer.current !== null) return;
          camPointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          if (!camPointer.current || e.pointerId !== camPointer.current.id) return;
          const dx = e.clientX - camPointer.current.x;
          const dy = e.clientY - camPointer.current.y;
          camPointer.current.x = e.clientX;
          camPointer.current.y = e.clientY;
          const scale = e.pointerType === 'touch' ? 1.45 : 1.0;
          onCameraDrag(dx * scale, dy * scale);
        }}
        onPointerUp={(e) => {
          if (camPointer.current?.id === e.pointerId) {
            camPointer.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (camPointer.current?.id === e.pointerId) {
            camPointer.current = null;
          }
        }}
      />

      {/* Left Virtual Analog Joystick */}
      <div className="fixed bottom-16 sm:bottom-20 left-3 sm:left-6 z-20 pointer-events-auto">
        <div
          ref={joyRef}
          className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-neutral-950/75 border border-white/25 flex items-center justify-center touch-none"
          onPointerDown={(e) => {
            e.stopPropagation();
            activeJoyPointer.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activeJoyPointer.current === e.pointerId) {
              updateJoystick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            if (activeJoyPointer.current === e.pointerId) resetJoystick();
          }}
          onPointerCancel={(e) => {
            if (activeJoyPointer.current === e.pointerId) resetJoystick();
          }}
        >
          <div
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/90 shadow-md pointer-events-none"
            style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
          />
        </div>
      </div>

      {/* Right Action Buttons */}
      <div className="fixed bottom-16 sm:bottom-20 right-3 sm:right-6 z-20 pointer-events-auto flex flex-col items-end gap-2">
        {hud.inVehicle && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onLeftInd}
              aria-label="Left indicator"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center cursor-pointer ${
                hud.leftIndicator
                  ? 'bg-amber-500 border-amber-400 text-black'
                  : 'bg-neutral-950/85 border-neutral-700 text-white'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onHeadlights}
              aria-label="Headlights"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center cursor-pointer ${
                hud.headlightsOn
                  ? 'bg-sky-400 border-sky-300 text-black'
                  : 'bg-neutral-950/85 border-neutral-700 text-white'
              }`}
            >
              <Lightbulb className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onRightInd}
              aria-label="Right indicator"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-lg border flex items-center justify-center cursor-pointer ${
                hud.rightIndicator
                  ? 'bg-amber-500 border-amber-400 text-black'
                  : 'bg-neutral-950/85 border-neutral-700 text-white'
              }`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onHorn(true);
              }}
              onPointerUp={() => onHorn(false)}
              onPointerLeave={() => onHorn(false)}
              onPointerCancel={() => onHorn(false)}
              aria-label="Horn"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-neutral-950/85 border border-neutral-700 text-white flex items-center justify-center active:bg-amber-500 active:text-black cursor-pointer"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onCycleCamera}
            aria-label="Camera angle"
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-neutral-950/85 border border-neutral-700 text-white flex items-center justify-center cursor-pointer"
          >
            <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSprint(true);
            }}
            onPointerUp={() => onSprint(false)}
            onPointerLeave={() => onSprint(false)}
            onPointerCancel={() => onSprint(false)}
            aria-label={hud.inVehicle ? 'Boost' : 'Run'}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-neutral-950/85 border border-neutral-700 text-amber-400 flex items-center justify-center active:bg-amber-500 active:text-black cursor-pointer"
          >
            <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={onJump}
            aria-label={hud.inVehicle ? 'Brake' : 'Jump'}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-neutral-950/85 border border-neutral-700 text-white flex items-center justify-center active:bg-white active:text-black cursor-pointer"
          >
            <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={onInteract}
            aria-label="Interact"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white text-black font-semibold flex items-center justify-center shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            {hud.inVehicle ? <DoorOpen className="w-5 h-5 sm:w-6 sm:h-6" /> : <CarFront className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
        </div>
      </div>
    </>
  );
};
