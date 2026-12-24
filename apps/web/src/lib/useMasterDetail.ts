'use client';

// Master–detail gate (v1.3 density): the preview rail shows at ≥ 1280 px *and* when the list area
// is wide enough for the table next to the rail (lots list lesson, 09a). Returns a ref for the list
// area and whether the rail fits.
import { useEffect, useRef, useState } from 'react';

import { useMinWidth } from './useMinWidth';

export function useMasterDetail(minListWidth: number) {
  const viewportWide = useMinWidth(1280);
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setW(el.getBoundingClientRect().width);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  });
  return { ref, wide: viewportWide && w >= minListWidth };
}
