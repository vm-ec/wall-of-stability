import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGate } from './AuthGate';

const { loginRedirect, mockMsal, mockIsAuthenticated } = vi.hoisted(() => ({
  loginRedirect: vi.fn(),
  mockMsal: vi.fn(),
  mockIsAuthenticated: vi.fn(),
}));

vi.mock('@azure/msal-react', () => ({
  useMsal: mockMsal,
  useIsAuthenticated: mockIsAuthenticated,
}));

describe('AuthGate', () => {
  beforeEach(() => {
    loginRedirect.mockReset().mockResolvedValue(undefined);
    mockMsal.mockReturnValue({
      instance: { loginRedirect },
      inProgress: 'none',
    });
    mockIsAuthenticated.mockReturnValue(false);
  });

  it('starts redirect sign-in and returns to the requested URL', async () => {
    window.history.replaceState({}, '', '/applications/42?tab=history');

    render(
      <AuthGate>
        <div>Private app</div>
      </AuthGate>,
    );

    await waitFor(() => expect(loginRedirect).toHaveBeenCalledOnce());
    expect(loginRedirect).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectStartPage: 'http://localhost:3000/applications/42?tab=history',
      }),
    );
    expect(screen.queryByText('Private app')).not.toBeInTheDocument();
  });

  it('renders the app only after authentication succeeds', () => {
    mockIsAuthenticated.mockReturnValue(true);

    render(
      <AuthGate>
        <div>Private app</div>
      </AuthGate>,
    );

    expect(screen.getByText('Private app')).toBeInTheDocument();
    expect(loginRedirect).not.toHaveBeenCalled();
  });

  it('waits for other MSAL interactions before starting sign-in', () => {
    mockMsal.mockReturnValue({
      instance: { loginRedirect },
      inProgress: 'handleRedirect',
    });

    render(
      <AuthGate>
        <div>Private app</div>
      </AuthGate>,
    );

    expect(loginRedirect).not.toHaveBeenCalled();
  });

  it('shows an error when MSAL cannot start the redirect', async () => {
    loginRedirect.mockRejectedValueOnce(new Error('identity provider unavailable'));

    render(
      <AuthGate>
        <div>Private app</div>
      </AuthGate>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to start Azure sign-in: identity provider unavailable',
    );
  });
});
