import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountMenu } from './AccountMenu';

const msalMocks = vi.hoisted(() => ({
  account: {
    homeAccountId: 'home-account',
    localAccountId: 'local-account',
    username: 'ada@example.com',
    name: 'Ada Lovelace',
    tenantId: 'tenant',
    environment: 'login.microsoftonline.com',
    idTokenClaims: { roles: ['Administrator'] },
  },
  getActiveAccount: vi.fn(),
  getAllAccounts: vi.fn(),
  logoutRedirect: vi.fn(),
}));

vi.mock('@azure/msal-react', () => ({
  useMsal: () => ({
    instance: {
      getActiveAccount: msalMocks.getActiveAccount,
      getAllAccounts: msalMocks.getAllAccounts,
      logoutRedirect: msalMocks.logoutRedirect,
    },
  }),
}));

describe('AccountMenu', () => {
  beforeEach(() => {
    msalMocks.getActiveAccount.mockReset().mockReturnValue(msalMocks.account);
    msalMocks.getAllAccounts.mockReset().mockReturnValue([msalMocks.account]);
    msalMocks.logoutRedirect.mockReset().mockResolvedValue(undefined);
  });

  it('shows the signed-in name and role on hover and logs out through MSAL', async () => {
    const user = userEvent.setup();
    render(<AccountMenu />);

    await user.hover(screen.getByRole('button', { name: 'Account: Ada Lovelace' }));

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('Administrator')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(msalMocks.logoutRedirect).toHaveBeenCalledWith({
      account: msalMocks.account,
      postLogoutRedirectUri: window.location.origin,
    });
  });

  it('keeps the profile available to keyboard users and reports logout errors', async () => {
    const user = userEvent.setup();
    msalMocks.logoutRedirect.mockRejectedValueOnce(new Error('Sign-out unavailable'));
    render(<AccountMenu />);

    await user.tab();
    expect(screen.getByRole('button', { name: 'Account: Ada Lovelace' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-out unavailable');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Account: Ada Lovelace' })).toHaveFocus();
    expect(screen.queryByRole('region', { name: 'Signed-in account' })).not.toBeInTheDocument();
  });
});
