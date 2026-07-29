import { useMemo } from 'react';
import { atlas, eventById } from '../../data/atlas';
import { useAtlasStore } from '../../state/atlasStore';
import { MODE_HEX, ROUTE_COLORS } from '../../systems/globe/markerStyle';
import { formatYearRange } from '../../systems/time/formatYear';
import { useCoarseYear } from '../../hooks/useYear';
import { visibleRoutes } from '../../systems/selectors';
import { activeEntities } from '../../systems/territory/TerritoryPainter';
import type { Selection } from '../../types/history';

interface Row {
  selection: Selection;
  title: string;
  note: string;
  color: string;
}

/**
 * Everything the globe is currently drawing, as a real list.
 *
 * This is the keyboard and screen-reader path to selection — picking a glowing
 * dot on a 3D sphere is not something every user can do — and it doubles as the
 * discovery aid for anyone who would rather read than hunt. Formations and
 * networks appear alongside events so quiet centuries still have something to
 * explore.
 */
export function SignalList() {
  const visibleEventIds = useAtlasStore((state) => state.visibleEventIds);
  const selection = useAtlasStore((state) => state.selection);
  const select = useAtlasStore((state) => state.select);
  const setHovered = useAtlasStore((state) => state.setHovered);
  const markInteracted = useAtlasStore((state) => state.markInteracted);
  const guidedStatus = useAtlasStore((state) => state.guided.status);
  const mode = useAtlasStore((state) => state.mode);
  const year = useCoarseYear(400);

  const groups = useMemo(() => {
    const events: Row[] = visibleEventIds
      .map((id) => eventById.get(id))
      .filter((event): event is NonNullable<typeof event> => Boolean(event))
      .sort((a, b) => a.year - b.year)
      .map((event) => ({
        selection: { kind: 'event' as const, id: event.id },
        title: event.title,
        note: formatYearRange(event.year, event.endYear),
        color: MODE_HEX[event.category],
      }));

    const formations: Row[] = activeEntities(atlas.entities, year, mode)
      .slice(0, 5)
      .map(({ entity }) => ({
        selection: { kind: 'entity' as const, id: entity.id },
        title: entity.name,
        note: entity.region,
        color: entity.palette[0] ?? '#9aa7b4',
      }));

    const networks: Row[] = visibleRoutes(atlas.routes, year, mode, 4).map(({ item }) => ({
      selection: { kind: 'route' as const, id: item.id },
      title: item.name,
      note: formatYearRange(item.startYear, item.endYear),
      color: `#${ROUTE_COLORS[item.category].getHexString()}`,
    }));

    return [
      { label: 'Events', rows: events },
      { label: 'Formations', rows: formations },
      { label: 'Networks', rows: networks },
    ].filter((group) => group.rows.length > 0);
  }, [visibleEventIds, year, mode]);

  if (guidedStatus === 'running' || groups.length === 0) return null;

  return (
    <nav className="signals" aria-label="In view at this date" data-testid="signal-list">
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="eyebrow signals__head">
            {group.label} · {group.rows.length}
          </h2>
          <ul>
            {group.rows.map((row) => {
              const active =
                selection?.kind === row.selection.kind && selection.id === row.selection.id;
              return (
                <li key={`${row.selection.kind}-${row.selection.id}`}>
                  <button
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    data-testid={`signal-${row.selection.id}`}
                    onClick={() => {
                      markInteracted();
                      select(row.selection);
                    }}
                    onMouseEnter={() => setHovered(row.selection)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(row.selection)}
                    onBlur={() => setHovered(null)}
                  >
                    <span
                      className="signals__dot"
                      style={{ background: row.color }}
                      aria-hidden="true"
                    />
                    <span className="signals__title">{row.title}</span>
                    <span className="signals__year">{row.note}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}
