import { useLayoutEffect } from 'react';

/** Grow a textarea with its content (up to max px), so typed sentences stay visible on phones. */
export function useAutoGrow(ref, value, max = 168) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }, [ref, value, max]);
}
