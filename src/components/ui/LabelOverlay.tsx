import { useEffect, useRef } from 'react';
import { labelBus } from '../../systems/globe/labelBus';
import { useAtlasStore } from '../../state/atlasStore';

const POOL_SIZE = 14;

/**
 * A fixed pool of DOM nodes repositioned from the projection buffer each frame.
 * Nothing here goes through React, so labels stay crisp and free while the globe
 * spins.
 */
export function LabelOverlay() {
  const containerRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<HTMLDivElement[]>([]);
  const showLabels = useAtlasStore((state) => state.showLabels);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const nodes: HTMLDivElement[] = [];
    for (let i = 0; i < POOL_SIZE; i++) {
      const node = document.createElement('div');
      node.className = 'map-label';
      node.style.opacity = '0';
      container.appendChild(node);
      nodes.push(node);
    }
    nodesRef.current = nodes;

    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const entries = labelBus.all();
      for (let i = 0; i < POOL_SIZE; i++) {
        const node = nodes[i];
        const entry = entries[i];
        if (!entry) {
          if (node.style.opacity !== '0') node.style.opacity = '0';
          continue;
        }
        node.textContent = entry.text;
        node.style.transform = `translate3d(${Math.round(entry.x)}px, ${Math.round(entry.y)}px, 0)`;
        node.style.opacity = entry.opacity.toFixed(2);
        node.dataset.kind = entry.kind;
        node.dataset.emphasis = entry.emphasis ? 'true' : 'false';
      }
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      nodes.forEach((node) => node.remove());
      nodesRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (showLabels) return;
    labelBus.clear();
    nodesRef.current.forEach((node) => {
      node.style.opacity = '0';
    });
  }, [showLabels]);

  return <div ref={containerRef} className="label-overlay" aria-hidden="true" />;
}
