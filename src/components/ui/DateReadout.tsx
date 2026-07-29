import { useMemo } from 'react';
import { atlas } from '../../data/atlas';
import { useSmoothYear } from '../../hooks/useYear';
import { eraLabel, formatYear } from '../../systems/time/formatYear';

export function DateReadout() {
  const year = useSmoothYear(0.35);

  const snapshot = useMemo(() => {
    let closest = atlas.snapshots[0];
    let best = Infinity;
    for (const candidate of atlas.snapshots) {
      const distance = Math.abs(candidate.year - year);
      if (distance < best) {
        best = distance;
        closest = candidate;
      }
    }
    return closest;
  }, [year]);

  return (
    <div className="readout" data-testid="date-readout">
      <div className="readout__year" data-testid="current-year">
        {formatYear(year)}
      </div>
      <div className="readout__era">{eraLabel(year)}</div>
      {snapshot && <div className="readout__snapshot">{snapshot.label}</div>}
    </div>
  );
}
