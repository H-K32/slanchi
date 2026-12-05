import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import App from '../App.jsx';
import Home from '../screens/Home.jsx';
import PeriodTracker from '../screens/PeriodTracker.jsx';
import SendStep from '../screens/report/SendStep.jsx';
import SuggestionsStep from '../screens/report/SuggestionsStep.jsx';
import CheckStatus from '../screens/CheckStatus.jsx';
import Ask from '../screens/Ask.jsx';
import ProviderDashboard from '../screens/ProviderDashboard.jsx';
import TypesStep from '../screens/report/TypesStep.jsx';
import Directory from '../screens/Directory.jsx';
import { recommend } from '../recommend.js';

const BASE_FORM = {
  types: ['physical'], needs: ['legal'], when: '', where: '',
  details: '', region: 'other', under_18: false, within_72h: false,
};

beforeEach(() => {
  window.localStorage.clear();
});

async function setUnlockCode(code) {
  await userEvent.click(screen.getByRole('button', { name: /set unlock code|change unlock code/i }));
  await userEvent.type(screen.getByLabelText('New code'), code);
  await userEvent.type(screen.getByLabelText('Confirm code'), code);
  await userEvent.click(screen.getByRole('button', { name: /save code/i }));
  // updateOpenCode is async (PBKDF2); wait for the overlay to close.
  await waitFor(() => expect(screen.queryByRole('button', { name: /save code/i })).not.toBeInTheDocument());
}

async function unlockToHome(code = '2468') {
  await setUnlockCode(code);
  await userEvent.type(screen.getByLabelText('Water amount (ml)'), code);
  await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));
  // commitWater is async (PBKDF2 verify); wait for Safe Space to appear.
  await waitFor(() => expect(screen.getByText('Safe Space')).toBeInTheDocument());
}

describe('Period tracker unlock', () => {
  it('opens Safe Space with the user-selected code, including leading zeroes', async () => {
    render(<App />);
    await unlockToHome('0123');

    expect(screen.getByText('Report')).toBeInTheDocument();
  });

  it('treats a wrong code as a normal water log', async () => {
    render(<App />);
    await setUnlockCode('4321');
    await userEvent.type(screen.getByLabelText('Water amount (ml)'), '0124');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));

    await waitFor(() => expect(screen.getByText('+124 ml logged')).toBeInTheDocument());
    expect(screen.getByText('124 / 2000 ml')).toBeInTheDocument();
    expect(screen.queryByText('Report')).not.toBeInTheDocument();
  });
});

// ── Tracker features work on their own ────────────────────────────────────────

describe('Period tracker features', () => {
  const now = new Date();

  function dayIso(day) {
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${now.getFullYear()}-${m}-${d}`;
  }

  it('marks period days and predicts the next period', async () => {
    render(<PeriodTracker openCode="" onOpenCodeChange={() => {}} onUnlock={() => {}} />);

    const day1 = screen.getByRole('button', { name: dayIso(1) });
    await userEvent.click(day1);
    await userEvent.click(screen.getByRole('button', { name: dayIso(2) }));
    await userEvent.click(screen.getByRole('button', { name: dayIso(3) }));

    expect(day1).toHaveAttribute('aria-pressed', 'true');

    // Default cycle length 28 days from Dec 1: next period Dec 29.
    const next = new Date(now.getFullYear(), now.getMonth(), 29);
    const expected = next.toLocaleDateString('en', { month: 'short', day: 'numeric' });
    expect(screen.getByText(expected)).toBeInTheDocument();
    expect(screen.getAllByText('3 days', { exact: false }).length).toBeGreaterThan(0);
  });

  it('accumulates water across adds', async () => {
    render(<PeriodTracker openCode="" onOpenCodeChange={() => {}} onUnlock={() => {}} />);

    const input = screen.getByLabelText('Water amount (ml)');
    await userEvent.type(input, '500');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));
    await userEvent.type(input, '250');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));

    expect(screen.getByText('750 / 2000 ml')).toBeInTheDocument();
  });

  it('does not unlock without a saved code', async () => {
    render(<PeriodTracker openCode="" onOpenCodeChange={() => {}} onUnlock={() => {}} />);

    await userEvent.type(screen.getByLabelText('Water amount (ml)'), '2468');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));

    expect(screen.getByText('2468 / 2000 ml')).toBeInTheDocument();
  });

  it('keeps marking through month navigation', async () => {
    render(<PeriodTracker openCode="" onOpenCodeChange={() => {}} onUnlock={() => {}} />);

    const day1 = screen.getByRole('button', { name: dayIso(1) });
    await userEvent.click(day1);
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.queryByRole('button', { name: dayIso(1) })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('button', { name: dayIso(1) })).toHaveAttribute('aria-pressed', 'true');
  });
});

// ── Exit clears report progress and returns to the tracker ─────────────────

describe('Exit button', () => {
  it('returns to the tracker and clears report progress', async () => {
    render(<App />);
    await unlockToHome();
    // navigate into report
    fireEvent.click(screen.getByText('Report'));
    expect(screen.getByText(/are you in danger/i)).toBeInTheDocument();

    // exit mid-flow
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }));
    // back at the tracker with the chosen code retained in memory
    expect(screen.getByRole('button', { name: /change unlock code/i })).toBeInTheDocument();
    expect(screen.queryByText(/are you in danger/i)).not.toBeInTheDocument();
  });
});

// ── Emergency call button on Safe Space Home ──────────────────────────────

describe('Emergency call button on Safe Space Home', () => {
  it('renders a tel:991 link with the correct English label', () => {
    render(<Home lang="en" onNavigate={() => {}} />);
    const link = screen.getByRole('link', { name: /call 991/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', 'tel:991');
  });

  it('renders the Amharic label when lang is "am"', () => {
    render(<Home lang="am" onNavigate={() => {}} />);
    const link = screen.getByRole('link', { name: /991 ደውሉ/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', 'tel:991');
  });

  it('renders the call-history disclaimer note', () => {
    render(<Home lang="en" onNavigate={() => {}} />);
    expect(screen.getByText(/This call will appear in your call history/i)).toBeInTheDocument();
  });

  it('renders the Amharic disclaimer note when lang is "am"', () => {
    render(<Home lang="am" onNavigate={() => {}} />);
    expect(screen.getByText(/ይህ ጥሪ በጥሪ ታሪክዎ ውስጥ ይታያል/i)).toBeInTheDocument();
  });

  it('the emergency button appears before the intro card in the DOM', () => {
    const { container } = render(<Home lang="en" onNavigate={() => {}} />);
    const page = container.querySelector('.page');
    const link = page.querySelector('a[href="tel:991"]');
    const intro = page.querySelector('.home-intro');
    // compareDocumentPosition 4 means 'link comes before intro'
    expect(link.compareDocumentPosition(intro) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// ── Emergency button does NOT appear on the period tracker screen ───────────

describe('Period tracker has no emergency call button', () => {
  it('does not render a tel:991 link on the period tracker', () => {
    render(<PeriodTracker openCode="" onOpenCodeChange={() => {}} onUnlock={() => {}} />);
    expect(screen.queryByRole('link', { name: /call 991/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });
});

// ── Consent blocks send ───────────────────────────────────────────────────────

describe('SendStep consent', () => {
  it('send button is disabled without consent', () => {
    render(<SendStep form={BASE_FORM} inDanger={false} receiver="crisis_center" onSuccess={() => {}} onBack={() => {}} />);
    expect(screen.getByRole('button', { name: /send report/i })).toBeDisabled();
  });

  it('send button is enabled after consent is ticked', async () => {
    render(<SendStep form={BASE_FORM} inDanger={false} receiver="crisis_center" onSuccess={() => {}} onBack={() => {}} />);
    await userEvent.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: /send report/i })).toBeEnabled();
  });
});

// ── Anonymous: contact field visibility and payload ───────────────────────────

describe('SendStep anonymous', () => {
  it('contact field is hidden when anonymous is on', () => {
    render(<SendStep form={BASE_FORM} inDanger={false} receiver="crisis_center" onSuccess={() => {}} onBack={() => {}} />);
    expect(screen.queryByPlaceholderText(/phone or contact/i)).not.toBeInTheDocument();
  });

  it('contact field appears when anonymous is turned off', async () => {
    render(<SendStep form={BASE_FORM} inDanger={false} receiver="crisis_center" onSuccess={() => {}} onBack={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /send anonymously/i }));
    expect(screen.getByPlaceholderText(/phone or contact/i)).toBeInTheDocument();
  });

  it('does not include contact in request when anonymous', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 201,
      json: async () => ({ case_code: 'BE-TST-001' }),
    });

    render(<SendStep form={BASE_FORM} inDanger={false} receiver="crisis_center" onSuccess={() => {}} onBack={() => {}} />);
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /send report/i }));

    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.contact).toBeNull();
    expect(body.anonymous).toBe(true);
    vi.restoreAllMocks();
  });
});

// ── Suggestions preselect receiver ───────────────────────────────────────────

describe('SuggestionsStep', () => {
  const FORM = { types: ['sexual'], needs: ['health'], region: 'addis_ababa', under_18: false, within_72h: false };

  afterEach(() => vi.restoreAllMocks());

  it('preselects suggested_receiver from API', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ suggested_receiver: 'health_clinic', messages: [], contacts: [] }),
    });

    const onReceiverChange = vi.fn();
    render(
      <SuggestionsStep form={FORM} inDanger={false} receiver="" onReceiverChange={onReceiverChange} onNext={() => {}} onBack={() => {}} />
    );
    await waitFor(() => expect(onReceiverChange).toHaveBeenCalledWith('health_clinic'));
  });

  it('does not override an already-chosen receiver', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ suggested_receiver: 'health_clinic', messages: [], contacts: [] }),
    });

    const onReceiverChange = vi.fn();
    render(
      <SuggestionsStep form={FORM} inDanger={false} receiver="legal_aid" onReceiverChange={onReceiverChange} onNext={() => {}} onBack={() => {}} />
    );
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    expect(onReceiverChange).not.toHaveBeenCalled();
  });
});

// ── Errors keep input ─────────────────────────────────────────────────────────

describe('SendStep error keeps input', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows error and keeps form on 400', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false, status: 400,
      json: async () => ({ types: ['types must be a non-empty list.'] }),
    });

    render(<SendStep form={BASE_FORM} inDanger={false} receiver="crisis_center" onSuccess={() => {}} onBack={() => {}} />);
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /send report/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });
});

describe('CheckStatus error keeps input', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows 404 message and keeps the input', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false, status: 404,
      json: async () => ({ case_code: 'BE-XXX-XXX', status: null, reply: null }),
    });

    render(<CheckStatus />);
    await userEvent.type(screen.getByRole('textbox'), 'BE-XXX-XXX');
    await userEvent.click(screen.getByRole('button', { name: /check status/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByRole('textbox')).toHaveValue('BE-XXX-XXX');
  });

  it('shows 429 message', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false, status: 429,
      json: async () => ({}),
    });

    render(<CheckStatus />);
    await userEvent.type(screen.getByRole('textbox'), 'BE-ABC-DEF');
    await userEvent.click(screen.getByRole('button', { name: /check status/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/too many/i));
  });
});

// ── Nothing written to storage ────────────────────────────────────────────────

describe('Storage safety', () => {
  afterEach(() => vi.restoreAllMocks());

  it('localStorage is never written navigating into the report flow', async () => {
    render(<App />);
    await unlockToHome();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    fireEvent.click(screen.getByText('Report'));
    fireEvent.click(screen.getByText('No'));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(setItem).not.toHaveBeenCalled();
  });

  it('sessionStorage is never written on home screen', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<App />);
    expect(setItem).not.toHaveBeenCalled();
  });
});

// ── Ask in Amharic ────────────────────────────────────────────────────────────

describe('Ask screen', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows danger hotlines first and vetted answer on match', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        matched: true,
        card_id: 'legal-free',
        answer: 'Call 7711 for free legal help.',
        danger: true,
        hotlines: [
          { id: 'hotline-police', name: 'Police Emergency', phone: '991' },
          { id: 'hotline-redcross', name: 'Ethiopian Red Cross Ambulance', phone: '907' },
        ],
      }),
    });

    render(<Ask />);
    await userEvent.type(screen.getByLabelText('Question'), 'አሁን ይገድለኛል ጠበቃ እፈልጋለሁ');
    await userEvent.click(screen.getByRole('button', { name: 'ጠይቅ' }));

    await waitFor(() => expect(screen.getByRole('region', { name: /emergency hotlines/i })).toBeInTheDocument());
    expect(screen.getByText(/991/)).toBeInTheDocument();
    expect(screen.getByText(/Call 7711 for free legal help\./)).toBeInTheDocument();
  });

  it('shows error banner and keeps typed question on failure', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('network down'));

    render(<Ask />);
    await userEvent.type(screen.getByLabelText('Question'), 'ነፃ የህግ ድጋፍ');
    await userEvent.click(screen.getByRole('button', { name: 'ጠይቅ' }));

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByLabelText('Question')).toHaveValue('ነፃ የህግ ድጋፍ');
  });
});

// ── Provider Dashboard ────────────────────────────────────────────────────────

describe('ProviderDashboard', () => {
  afterEach(() => vi.restoreAllMocks());

  it('loads reports with valid key and saves a reply', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ receiver: 'legal_aid', label: 'Legal Aid' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ([{
          case_code: 'BE-7KQ-2XP',
          types: ['physical'],
          needs: ['legal'],
          when: 'last night',
          where: null,
          details: 'Needs legal aid',
          region: 'Addis Ababa',
          under_18: false,
          receiver: 'legal_aid',
          created_at: '2026-12-05T08:00:00Z',
          status: 'received',
          reply: null,
          has_evidence: false,
          contact: null,
        }]),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          case_code: 'BE-7KQ-2XP',
          types: ['physical'],
          needs: ['legal'],
          when: 'last night',
          where: null,
          details: 'Needs legal aid',
          region: 'Addis Ababa',
          under_18: false,
          receiver: 'legal_aid',
          created_at: '2026-12-05T08:00:00Z',
          status: 'replied',
          reply: 'Please call 7711.',
          has_evidence: false,
          contact: null,
        }),
      });

    render(<ProviderDashboard />);
    await userEvent.type(screen.getByLabelText('Access key'), 'change-me');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(screen.getByText('BE-7KQ-2XP')).toBeInTheDocument());
    expect(screen.getByText(/Contact: Anonymous/)).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Update status'), 'replied');
    await userEvent.type(screen.getByLabelText('Reply for survivor'), 'Please call 7711.');
    await userEvent.click(screen.getByRole('button', { name: /save update/i }));

    await waitFor(() => expect(screen.getByText('Saved.')).toBeInTheDocument());
  });

  it('shows 403 error on invalid provider key', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ detail: 'Invalid access key.' }),
    });

    render(<ProviderDashboard />);
    await userEvent.type(screen.getByLabelText('Access key'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/invalid access key/i));
  });
});

// ── AI Report Draft ───────────────────────────────────────────────────────────

describe('TypesStep AI draft', () => {
  afterEach(() => vi.restoreAllMocks());

  it('applies drafted fields and lists missing fields', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        transcript: 'He hit me last night',
        draft: {
          types: ['physical'],
          when: 'last night',
          where: null,
          needs: [],
          details: 'He hit me last night',
        },
        missing: ['where', 'needs'],
      }),
    });

    const onApplyDraft = vi.fn();
    render(
      <TypesStep
        types={[]}
        details=""
        onChange={() => {}}
        onApplyDraft={onApplyDraft}
        onNext={() => {}}
        onBack={() => {}}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /draft with ai/i }));
    await userEvent.type(screen.getByLabelText('AI draft text'), 'He hit me last night');
    await userEvent.click(screen.getByRole('button', { name: /draft report/i }));

    await waitFor(() => expect(onApplyDraft).toHaveBeenCalledWith(expect.objectContaining({
      types: ['physical'],
      when: 'last night',
    })));
    expect(screen.getByText(/Still missing: where, needs\./)).toBeInTheDocument();
  });
});

// ── Unlock persistence & TopBar language switch ───────────────────────────────

describe('Unlock code persistence and AMH/ENG switch', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('remembers unlock code across page reload', async () => {
    const { unmount } = render(<App />);
    await unlockToHome('5678');
    expect(screen.getByText('Safe Space')).toBeInTheDocument();
    unmount();

    // Simulate page reload with a fresh App mount
    render(<App />);
    // migrateIfPlainText runs in useEffect; wait for the code to load.
    await waitFor(() => expect(screen.getByRole('button', { name: /change unlock code/i })).toBeInTheDocument());
    await userEvent.type(screen.getByLabelText('Water amount (ml)'), '5678');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));
    await waitFor(() => expect(screen.getByText('Safe Space')).toBeInTheDocument());
  });

  it('switches Safe Space UI between ENG and AMH from the top bar', async () => {
    render(<App />);
    await unlockToHome('2468');

    expect(screen.getByText('Report')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'AMH' }));

    expect(screen.getByText('ሪፖርት ላክ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ውጣ' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'ENG' }));
    expect(screen.getByText('Report')).toBeInTheDocument();
  });

  it('translates the Report flow into Amharic when AMH is active', async () => {
    render(<App />);
    await unlockToHome('2468');
    await userEvent.click(screen.getByRole('button', { name: 'AMH' }));
    await userEvent.click(screen.getByText('ሪፖርት ላክ'));

    expect(screen.getByText('አሁን አደጋ ውስጥ ነዎት?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'አይ' }));
    await userEvent.click(screen.getByRole('button', { name: 'ቀጥል' }));

    expect(screen.getByText(/ምን ተፈጠረ\?/)).toBeInTheDocument();
  });
});

// ── Directory redesign ────────────────────────────────────────────────────────

describe('Directory redesign', () => {
  afterEach(() => vi.restoreAllMocks());

  const SAMPLE_DIR = [
    { id: 'hotline-police', name: 'Police Emergency', kind: 'hotline', region: 'National', phone: '991', checked_online: true, verified_by_call: false, verified_at: null, tags: ['danger', 'abuse'], notes: 'Addis Ababa police line' },
    { id: 'hotline-redcross', name: 'Ethiopian Red Cross Ambulance', kind: 'hotline', region: 'National', phone: '907', checked_online: true, verified_by_call: false, verified_at: null, tags: ['medical'] },
    { id: 'hotline-ewla', name: 'Ethiopian Women Lawyers Association (national GBV hotline)', kind: 'hotline', region: 'National', phone: '7711', checked_online: true, verified_by_call: true, verified_at: '2026-12-04', tags: ['legal', 'abuse'], notes: 'Toll-free.' },
    { id: 'osc-gandhi', name: 'Gandhi Memorial Hospital One Stop Centre', kind: 'one_stop_centre', region: 'Addis Ababa', phone: '+251 11 551 8185', checked_online: true, verified_by_call: false, verified_at: null, tags: ['medical', 'abuse'] },
    { id: 'osc-dilla', name: 'Dilla University Referral Hospital One Stop Center', kind: 'one_stop_centre', region: 'Dilla', phone: null, checked_online: true, verified_by_call: false, verified_at: null, tags: ['medical', 'abuse', 'legal'] },
  ];

  it('builds dynamic region chips, keeps national entries, filters by search, and recommends first call', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => SAMPLE_DIR,
    });

    render(<Directory />);

    await waitFor(() => expect(screen.getByText('Gandhi Memorial Hospital One Stop Centre')).toBeInTheDocument());
    expect(screen.getByText('Phone number not listed yet')).toBeInTheDocument();
    expect(screen.getByText('Verified by call on 2026-12-04')).toBeInTheDocument();
    expect(screen.getByText('Toll-free.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Addis Ababa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dilla' })).toBeInTheDocument();
    expect(screen.getByText('Call now (works from anywhere)')).toBeInTheDocument();

    // Clicking map pin for Dilla sets region filter while keeping National entries
    await userEvent.click(screen.getByRole('button', { name: /filter by dilla/i }));
    expect(screen.getByText('Dilla University Referral Hospital One Stop Center')).toBeInTheDocument();
    expect(screen.getByText('Police Emergency')).toBeInTheDocument();
    expect(screen.queryByText('Gandhi Memorial Hospital One Stop Centre')).not.toBeInTheDocument();

    // Search by city
    await userEvent.type(screen.getByLabelText('Search directory'), 'Dilla');
    expect(screen.getByText('Dilla University Referral Hospital One Stop Center')).toBeInTheDocument();

    // Clear search and select legal recommendation
    await userEvent.clear(screen.getByLabelText('Search directory'));
    await userEvent.selectOptions(screen.getByLabelText('What do you need right now?'), 'legal');
    expect(screen.getByRole('status')).toHaveTextContent('Ethiopian Women Lawyers Association');
  });

  it('supports clicking city without services, zoom controls, and Find a city search', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => SAMPLE_DIR,
    });

    render(<Directory />);
    await waitFor(() => expect(screen.getByText('Gandhi Memorial Hospital One Stop Centre')).toBeInTheDocument());

    // Click a non-service city dot (Hawassa)
    await userEvent.click(screen.getByRole('button', { name: 'Select Hawassa' }));
    expect(screen.getByText(/No confirmed local service listed/i)).toBeInTheDocument();
    expect(screen.getAllByText('Police Emergency').length).toBeGreaterThan(0);

    // Zoom in and reset via controls
    const svg = screen.getByRole('img', { name: 'Ethiopia service regions map' });
    const initialVb = svg.getAttribute('viewBox');
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(svg.getAttribute('viewBox')).not.toBe(initialVb);
    await userEvent.click(screen.getByRole('button', { name: 'Reset map' }));
    expect(svg.getAttribute('viewBox')).toBe(initialVb);

    // Find a city search
    await userEvent.type(screen.getByLabelText('Find a city'), 'Dilla');
    await userEvent.click(screen.getByRole('button', { name: 'Dilla (1)' }));
    expect(screen.getByText('Dilla University Referral Hospital One Stop Center')).toBeInTheDocument();
    expect(svg.getAttribute('viewBox')).not.toBe(initialVb);
  });

  it('recommends nearest cities for Chiro, handles English/Amharic urgent text, empty fallback, and never says safe', () => {
    const chiro = recommend('medical', SAMPLE_DIR, 'Chiro');
    expect(chiro.nearest.length).toBeGreaterThan(0);
    expect(chiro.nearest[0].name).toBe('Addis Ababa');

    const enUrgent = recommend('he beat me', SAMPLE_DIR, '');
    expect(enUrgent.urgent).toBe(true);
    expect(enUrgent.picks[0].entry.phone).toBe('991');

    const amUrgent = recommend('ድብደባ', SAMPLE_DIR, '');
    expect(amUrgent.urgent).toBe(true);
    expect(amUrgent.picks[0].entry.phone).toBe('991');

    const emptyRes = recommend('', SAMPLE_DIR, '');
    expect(emptyRes.fallbackMessage).toBe("I couldn't tell what you need. Here are the main numbers");
    expect(emptyRes.picks.map(p => p.entry.phone)).toEqual(['991', '907']);

    for (const r of [chiro, enUrgent, amUrgent, emptyRes]) {
      expect(JSON.stringify(r).toLowerCase()).not.toContain('safe');
    }
  });

  it('uses the bundled directory when the API fails, shows a stale-data note, and all features work', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('network down'));

    render(<Directory />);

    // Stale-data note must appear
    await waitFor(() =>
      expect(screen.getByRole('note')).toHaveTextContent(/saved information/i)
    );

    // Bundled data has all entries — One Stop Centres and national hotlines
    expect(screen.getByText('Gandhi Memorial Hospital One Stop Centre')).toBeInTheDocument();
    expect(screen.getByText('Police Emergency')).toBeInTheDocument();
    expect(screen.getByText('Call now (works from anywhere)')).toBeInTheDocument();

    // Region filter chips are built from bundled data
    expect(screen.getByRole('button', { name: 'Addis Ababa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dilla' })).toBeInTheDocument();

    // Search works on bundled data
    await userEvent.type(screen.getByLabelText('Search directory'), 'Menelik');
    expect(screen.getByText('Menelik II Hospital One Stop Centre')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Search directory'));

    // "Find who to call first" works on bundled data
    await userEvent.selectOptions(screen.getByLabelText('What do you need right now?'), 'legal');
    expect(screen.getByRole('status')).toHaveTextContent('Ethiopian Women Lawyers Association');
  });
});

// ── Security hardening ────────────────────────────────────────────────────────

describe('Security hardening (PBKDF2, migration, lockout, auto-lock, draft danger)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('stores salted PBKDF2 hash in localStorage with no plaintext code', async () => {
    render(<App />);
    await setUnlockCode('2468');

    const stored = window.localStorage.getItem('calc_pref_v1');
    expect(stored).not.toBeNull();
    expect(stored).not.toContain('2468');
    const parsed = JSON.parse(stored);
    expect(parsed.v).toBe(1);
    expect(parsed.iter).toBeGreaterThanOrEqual(150000);
    expect(typeof parsed.salt).toBe('string');
    expect(typeof parsed.hash).toBe('string');
  });

  it('migrates legacy plaintext unlock code on load and deletes plaintext', async () => {
    window.localStorage.setItem('calc_pref_v1', '3579');
    render(<App />);

    await waitFor(() => {
      const val = window.localStorage.getItem('calc_pref_v1');
      expect(val).not.toBe('3579');
      expect(val).not.toContain('3579');
      expect(JSON.parse(val).v).toBe(1);
    });

    await userEvent.type(screen.getByLabelText('Water amount (ml)'), '3579');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));
    await waitFor(() => expect(screen.getByText('Safe Space')).toBeInTheDocument());
  });

  it('locks out for 30s after 5 wrong attempts and blocks correct code during lockout', async () => {
    render(<App />);
    await setUnlockCode('2468');

    const input = screen.getByLabelText('Water amount (ml)');
    const addBtn = screen.getByRole('button', { name: 'Add', exact: true });

    for (let i = 0; i < 5; i++) {
      await userEvent.type(input, '1111');
      await userEvent.click(addBtn);
      await waitFor(() => expect(input).toHaveValue(''));
    }

    await waitFor(() => expect(screen.getByText(/Too many attempts\. Try again in 30s\./)).toBeInTheDocument());

    // 6th attempt with the CORRECT code should still be blocked during lockout
    await userEvent.type(input, '2468');
    await userEvent.click(addBtn);
    expect(screen.queryByText('Safe Space')).not.toBeInTheDocument();
  });

  it('quick-exits on double Escape and auto-locks when tab is hidden', async () => {
    render(<App />);
    await unlockToHome('2468');
    expect(screen.getByText('Safe Space')).toBeInTheDocument();

    // Double Escape returns to PeriodTracker
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('Safe Space')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Water amount (ml)')).toBeInTheDocument();

    // Unlock again and hide tab -> auto-locks
    await userEvent.type(screen.getByLabelText('Water amount (ml)'), '2468');
    await userEvent.click(screen.getByRole('button', { name: 'Add', exact: true }));
    await waitFor(() => expect(screen.getByText('Safe Space')).toBeInTheDocument());

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    fireEvent(document, new Event('visibilitychange'));
    expect(screen.queryByText('Safe Space')).not.toBeInTheDocument();
  });

  it('shows 991/907 danger banner first when AI draft detects danger', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        transcript: 'He will kill me',
        draft: { types: ['physical'], when: null, where: null, needs: [], details: 'He will kill me' },
        missing: ['when', 'where', 'needs'],
        danger: true,
        hotlines: [
          { id: 'hotline-police', name: 'Police Emergency', phone: '991' },
          { id: 'hotline-redcross', name: 'Ethiopian Red Cross Ambulance', phone: '907' },
        ],
      }),
    });

    render(
      <TypesStep
        types={[]}
        details=""
        onChange={() => {}}
        onApplyDraft={() => {}}
        onNext={() => {}}
        onBack={() => {}}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /draft with ai/i }));
    await userEvent.type(screen.getByLabelText('AI draft text'), 'He will kill me');
    await userEvent.click(screen.getByRole('button', { name: /draft report/i }));

    await waitFor(() => expect(screen.getByRole('region', { name: 'Draft emergency hotlines' })).toBeInTheDocument());
    expect(screen.getByText(/991/)).toBeInTheDocument();
    expect(screen.getByText(/907/)).toBeInTheDocument();
  });
});
