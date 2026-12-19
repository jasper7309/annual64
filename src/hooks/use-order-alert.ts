import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Loud repeating alarm plus a flashing banner for new orders. Browsers only allow sound after
 * the person has tapped the page, so `soundOn` is false until then.
 */
export function useOrderAlert() {
  const ctxRef = useRef<AudioContext | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [pending, setPending] = useState<number[]>([]);

  const enableSound = useCallback(async () => {
    try {
      ctxRef.current ??= new AudioContext();
      if (ctxRef.current.state !== "running") await ctxRef.current.resume();
      setSoundOn(ctxRef.current.state === "running");
    } catch {
      setSoundOn(false);
    }
  }, []);

  useEffect(() => {
    const onTap = () => void enableSound();
    window.addEventListener("pointerdown", onTap);
    window.addEventListener("keydown", onTap);
    return () => {
      window.removeEventListener("pointerdown", onTap);
      window.removeEventListener("keydown", onTap);
      void ctxRef.current?.close();
      ctxRef.current = null;
    };
  }, [enableSound]);

  const ring = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== "running") return;
    const start = ctx.currentTime;
    [880, 1175, 880, 1175, 1568].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = frequency;
      const t = start + i * 0.22;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.9, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);
    });
  }, []);

  const active = pending.length > 0;
  useEffect(() => {
    if (!active) return;
    ring();
    const timer = window.setInterval(ring, 2500);
    const title = document.title;
    let flip = false;
    const titleTimer = window.setInterval(() => {
      flip = !flip;
      document.title = flip ? "🔔 NEW ORDER" : title;
    }, 900);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(titleTimer);
      document.title = title;
    };
  }, [active, ring]);

  const notify = useCallback((orderNumber: number) => {
    setPending((list) => (list.includes(orderNumber) ? list : [...list, orderNumber]));
    if ("vibrate" in navigator) navigator.vibrate([300, 150, 300]);
  }, []);
  const acknowledge = useCallback(() => setPending([]), []);

  return { soundOn, enableSound, pending, notify, acknowledge, testRing: ring };
}
