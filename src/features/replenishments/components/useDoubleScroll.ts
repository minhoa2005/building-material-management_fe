import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Hook to synchronize a top horizontal scrollbar with a table container (bottom scrollbar).
 * Automatically detects whether horizontal overflow exists and measures content scrollWidth.
 */
export function useDoubleScroll<T extends HTMLElement = HTMLDivElement>() {
  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<T>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [hasOverflow, setHasOverflow] = useState(false);
  const isSyncing = useRef(false);

  const updateMeasurements = useCallback(() => {
    const tableEl = tableContainerRef.current;
    if (!tableEl) return;

    const scrollWidth = tableEl.scrollWidth;
    const clientWidth = tableEl.clientWidth;
    setContentWidth(scrollWidth);
    setHasOverflow(scrollWidth > clientWidth + 2);
  }, []);

  // Synchronize scroll events between top and bottom containers
  useEffect(() => {
    const topEl = topScrollRef.current;
    const tableEl = tableContainerRef.current;
    if (!topEl || !tableEl) return;

    const handleTopScroll = () => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      tableEl.scrollLeft = topEl.scrollLeft;
      requestAnimationFrame(() => {
        isSyncing.current = false;
      });
    };

    const handleTableScroll = () => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      topEl.scrollLeft = tableEl.scrollLeft;
      requestAnimationFrame(() => {
        isSyncing.current = false;
      });
    };

    topEl.addEventListener('scroll', handleTopScroll, { passive: true });
    tableEl.addEventListener('scroll', handleTableScroll, { passive: true });

    return () => {
      topEl.removeEventListener('scroll', handleTopScroll);
      tableEl.removeEventListener('scroll', handleTableScroll);
    };
  }, []);

  // Monitor resize of table container and children
  useEffect(() => {
    const tableEl = tableContainerRef.current;
    if (!tableEl) return;

    updateMeasurements();

    const resizeObserver = new ResizeObserver(() => {
      updateMeasurements();
    });

    resizeObserver.observe(tableEl);
    const tableInner = tableEl.firstElementChild;
    if (tableInner) {
      resizeObserver.observe(tableInner);
    }

    window.addEventListener('resize', updateMeasurements);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateMeasurements);
    };
  }, [updateMeasurements]);

  return {
    topScrollRef,
    tableContainerRef,
    contentWidth,
    hasOverflow,
    updateMeasurements,
  };
}
