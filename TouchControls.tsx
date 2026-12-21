// tslint:disable
/* eslint-disable */
import React, {useEffect, useRef, useState} from 'react';
import {mapPointToElementLocal, mapStageDelta} from './utils/stageRotation';

// ============================================================================
// TOUCH CONTROLS — Two-thumb floating analog stick (useTouchMode)
// ============================================================================

export interface TouchState {
  stickX: number; // raw -1..1
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  usingTouch: boolean;
  /** Pointer id owning the fixed joystick (priority over floating drag). */
  fixedPointerId: number | null;
  /** Pointer id owning the floating fallback drag. */
  floatingPointerId: number | null;
}

// Primary pointer only: never add maxTouchPoints, 'ontouchstart', or width checks.
const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

export const createTouchState = (
  usingTouch = isCoarsePointer(),
): TouchState => ({
  stickX: 0,
  stickY: 0,
  stickActive: false,
  held: {},
  taps: {},
  usingTouch,
  fixedPointerId: null,
  floatingPointerId: null,
});

// Follows latest input: shown on coarse pointers & touch/pen; hidden on mouse click & non-input keydown.
export function useTouchMode(
  touch: React.MutableRefObject<TouchState>,
): boolean {
  const [showTouchControls, setShowTouchControls] = useState(isCoarsePointer);
  useEffect(() => {
    touch.current.usingTouch = isCoarsePointer();
    let deferredTouch: boolean | null = null;
    let flushTimer = 0;
    const clearDeferred = () => {
      deferredTouch = null;
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flushTimer = 0;
      }
    };
    const clearActiveTouches = () => {
      Object.assign(touch.current, {
        stickX: 0,
        stickY: 0,
        stickActive: false,
        held: {},
        taps: {},
        fixedPointerId: null,
        floatingPointerId: null,
      });
    };
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      touch.current.usingTouch = isTouch;
      if (!isTouch) clearActiveTouches();
      const inModal = (e.target as Element | null)?.closest?.(
        '[data-playground-modal="true"], [data-overlay-container], dialog, [role="dialog"]',
      );
      if (inModal) {
        if (flushTimer) {
          window.clearTimeout(flushTimer);
          flushTimer = 0;
        }
        deferredTouch = isTouch;
        return;
      }
      clearDeferred();
      setShowTouchControls(isTouch);
    };
    const flushNow = () => {
      if (deferredTouch === null) return;
      const next = deferredTouch;
      clearDeferred();
      if (!next) clearActiveTouches();
      setShowTouchControls(next);
    };
    const scheduleFallbackFlush = () => {
      if (deferredTouch === null) return;
      if (flushTimer) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushNow, 120);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      if (
        e.key === 'Unidentified' ||
        e.key.startsWith('AudioVolume') ||
        e.key.startsWith('Media')
      ) {
        return;
      }
      clearDeferred();
      touch.current.usingTouch = false;
      clearActiveTouches();
      setShowTouchControls(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('click', flushNow, false);
    window.addEventListener('pointerup', scheduleFallbackFlush, true);
    window.addEventListener('pointercancel', scheduleFallbackFlush, true);
    window.addEventListener('blur', flushNow);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      clearDeferred();
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('click', flushNow, false);
      window.removeEventListener('pointerup', scheduleFallbackFlush, true);
      window.removeEventListener('pointercancel', scheduleFallbackFlush, true);
      window.removeEventListener('blur', flushNow);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [touch]);
  return showTouchControls;
}

export function FloatingStick({
  touch,
  radius = 56,
  axis = 'xy',
  className = '',
  style,
}: {
  touch: React.MutableRefObject<TouchState>;
  radius?: number;
  axis?: 'xy' | 'x';
  className?: string;
  style?: React.CSSProperties;
}) {
  const pointerId = useRef<number | null>(null);
  const origin = useRef({x: 0, y: 0});
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);

  const centerStick = () => {
    Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
  };

  useEffect(
    () => () => {
      Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    },
    [touch],
  );

  const release = (e: React.PointerEvent) => {
    if (e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    if (touch.current.floatingPointerId === e.pointerId) {
      touch.current.floatingPointerId = null;
    }
    // Fixed joystick owns the stick — don't zero its values on our release.
    if (touch.current.fixedPointerId !== null) return;
    centerStick();
    // Stick base is visible ONLY while dragging — idle screen stays clear.
    if (baseRef.current) {
      baseRef.current.style.opacity = '0';
      baseRef.current.dataset.stickVisible = '0';
    }
  };

  return (
    <div
      aria-label="Cần điều khiển lốc xoáy"
      data-testid="mobile-joystick"
      className={`absolute touch-none select-none pointer-events-auto ${className}`}
      style={{WebkitTouchCallout: 'none', ...style}}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.stopPropagation();
        // Fixed joystick has priority — never fight it for the stick.
        if (touch.current.fixedPointerId !== null) return;
        pointerId.current = e.pointerId;
        touch.current.floatingPointerId = e.pointerId;
        if (e.currentTarget.isConnected) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        origin.current = {x: e.clientX, y: e.clientY};
        const rect = e.currentTarget.getBoundingClientRect();
        const local = mapPointToElementLocal(e.clientX, e.clientY, rect);
        const half = 44;
        if (baseRef.current) {
          const cx = Math.max(
            half,
            Math.min(Math.max(half, local.width - half), local.x),
          );
          const cy = Math.max(
            half,
            Math.min(Math.max(half, local.height - half), local.y),
          );
          baseRef.current.style.left = `${cx}px`;
          baseRef.current.style.top = `${cy}px`;
          baseRef.current.style.opacity = '0.85';
          baseRef.current.dataset.stickVisible = '1';
        }
        centerStick();
        touch.current.stickActive = true;
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointerId.current) return;
        if (touch.current.fixedPointerId !== null) return;
        // Remap viewport deltas into stage space (landscape rotation support)
        const mapped = mapStageDelta(
          e.clientX - origin.current.x,
          e.clientY - origin.current.y,
        );
        const dx = mapped.dx;
        const dy = axis === 'x' ? 0 : mapped.dy;
        const len = Math.hypot(dx, dy);
        const k = len > radius ? radius / len : 1;
        touch.current.stickX = (dx * k) / radius;
        touch.current.stickY = (dy * k) / radius;
        if (knobRef.current) {
          knobRef.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        }
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}>
      <div
        ref={baseRef}
        data-testid="stick-base"
        data-stick-visible="0"
        className="absolute -translate-x-1/2 -translate-y-1/2 w-[88px] h-[88px] rounded-full border-2 border-white/70 bg-slate-900/35 shadow-lg backdrop-blur-[2px] transition-opacity duration-100 pointer-events-none"
        style={{left: '50%', top: '50%', opacity: 0}}>
        <div
          ref={knobRef}
          className="absolute left-1/2 top-1/2 -ml-5 -mt-5 w-10 h-10 rounded-full bg-white/85 border-2 border-amber-300 shadow-md"
        />
      </div>
    </div>
  );
}

/**
 * Fixed circular joystick (the original round steering pad): always visible
 * bottom-left, drag direction = movement direction (360°), tilt magnitude
 * scales speed. Knob springs back to center on release. Takes priority over
 * the floating fallback drag by pointer id.
 */
export function FixedJoystick({
  touch,
  label,
  diameter = 120,
  className = '',
  style,
}: {
  touch: React.MutableRefObject<TouchState>;
  label: string;
  diameter?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const pointerId = useRef<number | null>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const knobSize = 52;
  const travel = Math.max(24, diameter / 2 - knobSize / 2 + 8);

  const applyStick = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    // Stage-space local point: correct under the 90° landscape rotation, so
    // the knob follows the thumb visually in every orientation.
    const local = mapPointToElementLocal(clientX, clientY, rect);
    let dx = local.x - local.width / 2;
    let dy = local.y - local.height / 2;
    const len = Math.hypot(dx, dy);
    if (len > travel) {
      dx = (dx / len) * travel;
      dy = (dy / len) * travel;
    }
    touch.current.stickX = dx / travel;
    touch.current.stickY = dy / travel;
    touch.current.stickActive = true;
    base.dataset.stickX = touch.current.stickX.toFixed(3);
    base.dataset.stickY = touch.current.stickY.toFixed(3);
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  };

  const release = (e: React.PointerEvent) => {
    if (e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    if (touch.current.fixedPointerId === e.pointerId) {
      touch.current.fixedPointerId = null;
    }
    Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    if (baseRef.current) {
      baseRef.current.dataset.stickX = '0';
      baseRef.current.dataset.stickY = '0';
    }
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
    setActive(false);
  };

  useEffect(
    () => () => {
      if (touch.current.fixedPointerId === pointerId.current) {
        touch.current.fixedPointerId = null;
      }
      Object.assign(touch.current, {stickX: 0, stickY: 0, stickActive: false});
    },
    [touch],
  );

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label={label}
      aria-valuemin={-1}
      aria-valuemax={1}
      data-testid="joystick-base"
      data-active={active ? '1' : '0'}
      data-stick-x="0"
      data-stick-y="0"
      className={`relative rounded-full touch-none select-none pointer-events-auto ${className}`}
      style={{
        width: diameter,
        height: diameter,
        WebkitTouchCallout: 'none',
        background:
          'radial-gradient(circle at 50% 42%, rgba(186,230,253,0.28), rgba(14,116,233,0.20) 55%, rgba(2,6,23,0.55) 100%)',
        border: '3px solid rgba(186,230,253,0.75)',
        boxShadow:
          'inset 0 3px 8px rgba(255,255,255,0.35), inset 0 -10px 16px rgba(0,0,0,0.45), 0 12px 26px rgba(2,6,23,0.5)',
        backdropFilter: 'blur(2px)',
        ...style,
      }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        pointerId.current = e.pointerId;
        touch.current.fixedPointerId = e.pointerId;
        if (e.currentTarget.isConnected) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
        }
        setActive(true);
        applyStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointerId.current) return;
        applyStick(e.clientX, e.clientY);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}>
      {/* direction ticks */}
      <span className="absolute left-1/2 top-[7px] -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/60 pointer-events-none" />
      <span className="absolute left-1/2 bottom-[7px] -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/60 pointer-events-none" />
      <span className="absolute top-1/2 left-[7px] -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/60 pointer-events-none" />
      <span className="absolute top-1/2 right-[7px] -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/60 pointer-events-none" />
      <div
        ref={knobRef}
        data-testid="joystick-knob"
        className="absolute left-1/2 top-1/2 rounded-full pointer-events-none"
        style={{
          width: knobSize,
          height: knobSize,
          marginLeft: -knobSize / 2,
          marginTop: -knobSize / 2,
          background: active
            ? 'radial-gradient(circle at 35% 28%, #ffffff, #7dd3fc 55%, #0369a1 100%)'
            : 'radial-gradient(circle at 35% 28%, rgba(255,255,255,0.95), rgba(125,211,252,0.75) 55%, rgba(3,105,161,0.85) 100%)',
          border: '3px solid rgba(255,255,255,0.9)',
          boxShadow: active
            ? 'inset 0 2px 6px rgba(255,255,255,0.7), inset 0 -6px 10px rgba(0,0,0,0.35), 0 0 22px rgba(56,189,248,0.95)'
            : 'inset 0 2px 6px rgba(255,255,255,0.6), inset 0 -6px 10px rgba(0,0,0,0.35), 0 6px 14px rgba(2,6,23,0.5)',
          transition: active ? 'none' : 'transform 160ms ease-out',
        }}
      />
    </div>
  );
}

export function useTouchReset(
  touch: React.MutableRefObject<TouchState>,
  resetKey?: unknown,
  showTouchControls?: boolean,
  isGameMenuOpen?: boolean,
) {
  useEffect(() => {
    touch.current = createTouchState(touch.current.usingTouch);
  }, [touch, resetKey, isGameMenuOpen]);
  useEffect(() => {
    if (showTouchControls === false) {
      touch.current = createTouchState(touch.current.usingTouch);
    }
  }, [touch, showTouchControls]);
  useEffect(() => {
    const reset = () => {
      touch.current = createTouchState(touch.current.usingTouch);
    };
    const onVisibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [touch]);
}

export function shapeStick(x: number, y: number, deadZone = 0.14, expo = 1.5) {
  const r = Math.hypot(x, y);
  if (r <= deadZone) return {x: 0, y: 0};
  const k = Math.pow(Math.min(1, (r - deadZone) / (1 - deadZone)), expo) / r;
  return {x: x * k, y: y * k};
}

export function approach(
  current: number,
  target: number,
  rate: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
