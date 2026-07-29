export interface LabelEntry {
  id: string;
  text: string;
  x: number;
  y: number;
  opacity: number;
  kind: 'city' | 'event';
  emphasis: boolean;
}

interface Channel {
  entries: LabelEntry[];
  touched: number;
}

/**
 * Labels are projected in the render loop but drawn as plain DOM. Passing them
 * through React state (or a Drei `Html` per label) would re-render the tree every
 * frame; a shared mutable buffer read by one rAF-driven overlay keeps text crisp
 * and costs nothing.
 *
 * Channels are keyed by layer *and* split side so compare mode can label both
 * hemispheres independently. A channel that stops publishing — because compare
 * was switched off — ages out on its own rather than needing teardown wiring.
 */
class LabelBus {
  private channels = new Map<string, Channel>();

  publish(key: string, entries: LabelEntry[]): void {
    this.channels.set(key, { entries, touched: performance.now() });
  }

  all(): LabelEntry[] {
    const now = performance.now();
    const out: LabelEntry[] = [];
    for (const [key, channel] of this.channels) {
      if (now - channel.touched > 500) {
        this.channels.delete(key);
        continue;
      }
      out.push(...channel.entries);
    }
    // Events before cities: a selected event label should never lose its slot.
    return out.sort((a, b) => Number(b.emphasis) - Number(a.emphasis));
  }

  clear(): void {
    this.channels.clear();
  }
}

export const labelBus = new LabelBus();
