import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, afterEach } from 'vitest';
import App from '../App.jsx';
import SendStep from '../screens/report/SendStep.jsx';
import SuggestionsStep from '../screens/report/SuggestionsStep.jsx';
import CheckStatus from '../screens/CheckStatus.jsx';

const BASE_FORM = {
  types: ['physical'], needs: ['legal'], when: '', where: '',
  details: '', region: 'other', under_18: false, within_72h: false,
};

async function unlockToHome(code = '2468') {
  await userEvent.click(screen.getByRole('button', { name: /set unlock code/i }));
  await userEvent.type(screen.getByLabelText('New code'), code);
  await userEvent.type(screen.getByLabelText('Confirm code'), code);
  await userEvent.click(screen.getByRole('button', { name: /save code/i }));
  for (const digit of code) {
    await userEvent.click(screen.getByRole('button', { name: digit, exact: true }));
  }
  await userEvent.click(screen.getByRole('button', { name: '=', exact: true }));
}

describe('Calculator unlock', () => {
  it('opens Safe Space with the user-selected code, including leading zeroes', async () => {
    render(<App />);
    await unlockToHome('0123');

    expect(screen.getByText('Report')).toBeInTheDocument();
  });

  it('treats a wrong code as a calculator expression', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /set unlock code/i }));
    await userEvent.type(screen.getByLabelText('New code'), '4321');
    await userEvent.type(screen.getByLabelText('Confirm code'), '4321');
    await userEvent.click(screen.getByRole('button', { name: /save code/i }));
    for (const digit of '0124') {
      await userEvent.click(screen.getByRole('button', { name: digit, exact: true }));
    }
    await userEvent.click(screen.getByRole('button', { name: '=', exact: true }));

    expect(screen.getByText('124')).toBeInTheDocument();
    expect(screen.queryByText('Report')).not.toBeInTheDocument();
  });
});

// ── Exit clears report progress and returns to the calculator ─────────────────

describe('Exit button', () => {
  it('returns to the calculator and clears report progress', async () => {
    render(<App />);
    await unlockToHome();
    // navigate into report
    fireEvent.click(screen.getByText('Report'));
    expect(screen.getByText(/are you in danger/i)).toBeInTheDocument();

    // exit mid-flow
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }));
    // back at the calculator with the chosen code retained in memory
    expect(screen.getByRole('button', { name: /change unlock code/i })).toBeInTheDocument();
    expect(screen.queryByText(/are you in danger/i)).not.toBeInTheDocument();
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
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    render(<App />);
    await unlockToHome();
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
