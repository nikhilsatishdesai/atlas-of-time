import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AboutPanel } from './AboutPanel';
import { ComparePanel, CompareToggle } from './ComparePanel';
import { ContextPanel } from './ContextPanel';
import { DateReadout } from './DateReadout';
import { GuidedJourney } from './GuidedJourney';
import { ModeSelector } from './ModeSelector';
import { Onboarding } from './Onboarding';
import { SignalList } from './SignalList';
import { atlas } from '../../data/atlas';
import { useAtlasStore } from '../../state/atlasStore';
import { timeClock } from '../../systems/time/timeClock';
import { guidedRunner } from '../../systems/guided/guidedRunner';

const initialState = useAtlasStore.getState();

beforeEach(() => {
  useAtlasStore.setState({
    ...initialState,
    status: 'ready',
    mode: 'civilisations',
    selection: null,
    hovered: null,
    overlay: null,
    onboardingDismissed: false,
    hasInteracted: false,
    reducedMotion: true,
    visibleEventIds: [],
    guided: { ...initialState.guided, status: 'idle' },
    compare: { ...initialState.compare, active: false },
  });
  timeClock.scripted = false;
  timeClock.jumpToYear(1500);
});

describe('ModeSelector', () => {
  it('renders all five lenses with the active one pressed', () => {
    render(<ModeSelector />);
    const group = screen.getByTestId('mode-selector');
    expect(within(group).getAllByRole('button')).toHaveLength(5);
    expect(screen.getByTestId('mode-civilisations')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('mode-trade')).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches lens without touching the year or selection', async () => {
    const user = userEvent.setup();
    useAtlasStore.setState({ selection: { kind: 'event', id: 'roman-peak' } });
    render(<ModeSelector />);
    await user.click(screen.getByTestId('mode-trade'));
    expect(useAtlasStore.getState().mode).toBe('trade');
    expect(useAtlasStore.getState().selection).toEqual({ kind: 'event', id: 'roman-peak' });
    expect(Math.round(timeClock.year)).toBe(1500);
  });
});

describe('DateReadout', () => {
  it('formats the current year with its era', () => {
    render(<DateReadout />);
    expect(screen.getByTestId('current-year')).toHaveTextContent('1500');
    expect(screen.getByTestId('date-readout')).toHaveTextContent(/Oceanic connection/i);
  });
});

describe('ContextPanel', () => {
  it('stays closed with nothing selected', () => {
    render(<ContextPanel />);
    expect(screen.queryByTestId('context-panel')).not.toBeInTheDocument();
  });

  it('shows the selected event with its accuracy label and related links', async () => {
    useAtlasStore.setState({ selection: { kind: 'event', id: 'columbus-atlantic-crossing' } });
    render(<ContextPanel />);
    expect(await screen.findByTestId('context-panel')).toBeInTheDocument();
    // Motion panels start at zero opacity, so visibility is asserted once the
    // entrance has resolved rather than on the first synchronous frame.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Columbus reaches the Caribbean/i })).toBeVisible(),
    );
    expect(screen.getByTestId('panel-date')).toHaveTextContent('1492');
    expect(screen.getByText(/Why it matters/i)).toBeInTheDocument();
    expect(screen.getByTestId('accuracy-label')).toHaveTextContent(/curated|approximate|stylised/i);
  });

  it('announces the selection for screen readers', async () => {
    useAtlasStore.setState({ selection: { kind: 'event', id: 'roman-peak' } });
    render(<ContextPanel />);
    await screen.findByTestId('context-panel');
    expect(useAtlasStore.getState().announcement).toContain('Roman Empire near maximum extent');
  });

  it('can be dismissed', async () => {
    const user = userEvent.setup();
    useAtlasStore.setState({ selection: { kind: 'event', id: 'roman-peak' } });
    render(<ContextPanel />);
    await user.click(await screen.findByTestId('close-panel'));
    expect(useAtlasStore.getState().selection).toBeNull();
  });

  it('hides itself while the guided journey is running', () => {
    useAtlasStore.setState({
      selection: { kind: 'event', id: 'roman-peak' },
      guided: { ...initialState.guided, status: 'running' },
    });
    render(<ContextPanel />);
    expect(screen.queryByTestId('context-panel')).not.toBeInTheDocument();
  });
});

describe('SignalList', () => {
  it('lists what is on the globe and selects on click', async () => {
    const user = userEvent.setup();
    useAtlasStore.setState({ visibleEventIds: ['columbus-atlantic-crossing', 'zheng-he-voyages'] });
    render(<SignalList />);
    const list = screen.getByTestId('signal-list');
    expect(within(list).getByText(/Columbus reaches the Caribbean/i)).toBeVisible();
    expect(within(list).getByText(/Formations/i)).toBeVisible();
    await user.click(screen.getByTestId('signal-columbus-atlantic-crossing'));
    expect(useAtlasStore.getState().selection).toEqual({
      kind: 'event',
      id: 'columbus-atlantic-crossing',
    });
  });

  it('steps aside during the guided journey', () => {
    useAtlasStore.setState({
      visibleEventIds: ['roman-peak'],
      guided: { ...initialState.guided, status: 'running' },
    });
    render(<SignalList />);
    expect(screen.queryByTestId('signal-list')).not.toBeInTheDocument();
  });
});

describe('Onboarding', () => {
  it('offers exactly three instructions and disappears once dismissed', async () => {
    const user = userEvent.setup();
    render(<Onboarding />);
    const panel = screen.getByTestId('onboarding');
    expect(within(panel).getAllByRole('listitem')).toHaveLength(3);
    await user.click(within(panel).getByRole('button', { name: /begin/i }));
    expect(useAtlasStore.getState().onboardingDismissed).toBe(true);
  });

  it('never appears once the user has already interacted', () => {
    useAtlasStore.setState({ hasInteracted: true });
    render(<Onboarding />);
    expect(screen.queryByTestId('onboarding')).not.toBeInTheDocument();
  });
});

describe('AboutPanel', () => {
  it('carries the simplification disclaimer', async () => {
    useAtlasStore.setState({ overlay: 'about' });
    render(<AboutPanel />);
    expect(await screen.findByTestId('disclaimer')).toHaveTextContent(
      /curated visual interpretation/i,
    );
    expect(screen.getByTestId('about-panel')).toHaveAttribute('aria-modal', 'true');
  });

  it('exposes the accessibility settings', async () => {
    const user = userEvent.setup();
    useAtlasStore.setState({ overlay: 'help', reducedMotion: false });
    render(<AboutPanel />);
    const toggle = await screen.findByTestId('toggle-reduced-motion');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(useAtlasStore.getState().reducedMotion).toBe(true);

    await user.click(screen.getByTestId('quality-reduced'));
    expect(useAtlasStore.getState().quality).toBe('reduced');
  });
});

describe('GuidedJourney', () => {
  it('offers the journey when idle', () => {
    render(<GuidedJourney />);
    expect(screen.getByTestId('start-journey')).toHaveTextContent('The Story of the Human World');
    expect(screen.getByTestId('start-journey')).toHaveTextContent('10:0');
  });

  it('shows chapter narration and transport controls while running', async () => {
    useAtlasStore.setState({
      guided: { ...initialState.guided, status: 'running', chapterIndex: 6, totalMs: 600_000 },
    });
    render(<GuidedJourney />);
    expect(screen.getByTestId('journey-chapter-title')).toHaveTextContent(
      atlas.chapters[6].title,
    );
    expect(screen.getByTestId('journey-narration')).toHaveTextContent(atlas.chapters[6].narration);
    await waitFor(() => expect(screen.getByTestId('journey-pause')).toBeVisible());
    expect(screen.getByTestId('journey-next')).toBeInTheDocument();
    expect(screen.getByTestId('journey-exit')).toBeInTheDocument();
  });

  it('offers replay once complete and can be exited', async () => {
    const user = userEvent.setup();
    useAtlasStore.setState({
      guided: { ...initialState.guided, status: 'complete', chapterIndex: 11 },
    });
    render(<GuidedJourney />);
    await waitFor(() => expect(screen.getByTestId('journey-replay')).toBeVisible());
    await user.click(screen.getByTestId('journey-exit'));
    expect(useAtlasStore.getState().guided.status).toBe('idle');
    guidedRunner.exit();
  });
});

describe('ComparePanel', () => {
  // The toggle sits in the dock; the panel is mounted at shell level so the
  // dock's centring transform cannot become its containing block.
  const CompareUI = () => (
    <>
      <CompareToggle />
      <ComparePanel />
    </>
  );

  it('opens and closes compare mode', async () => {
    const user = userEvent.setup();
    render(<CompareUI />);
    await user.click(screen.getByTestId('compare-toggle'));
    expect(useAtlasStore.getState().compare.active).toBe(true);
    expect(await screen.findByTestId('compare-panel')).toBeInTheDocument();
    expect(screen.getByTestId('compare-caption-a')).toHaveTextContent(/Then/);
    expect(screen.getByTestId('compare-caption-b')).toHaveTextContent(/Now/);

    await user.click(screen.getByTestId('compare-toggle'));
    expect(useAtlasStore.getState().compare.active).toBe(false);
  });

  it('accepts two dates and picks which handle is being edited', async () => {
    const user = userEvent.setup();
    useAtlasStore.setState({ compare: { ...initialState.compare, active: true } });
    render(<CompareUI />);
    const inputA = await screen.findByTestId('compare-input-A');
    await user.clear(inputA);
    expect(inputA).toHaveValue(null);
    await user.type(inputA, '1200');
    expect(useAtlasStore.getState().compare.yearA).toBe(1200);

    await user.click(screen.getByTestId('compare-edit-B'));
    expect(useAtlasStore.getState().compare.editing).toBe('B');
  });
});

