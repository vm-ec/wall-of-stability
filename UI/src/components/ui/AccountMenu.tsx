import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, MouseEvent } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { useMsal } from '@azure/msal-react';

export function AccountMenu() {
  const { instance } = useMsal();
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressOpenOnFocusRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const account = instance.getActiveAccount() ?? instance.getAllAccounts()[0] ?? null;
  const fullName = account?.name?.trim() || account?.username || 'Signed-in user';
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? '')
    .join('');
  const roleClaim = account?.idTokenClaims?.roles;
  const role = Array.isArray(roleClaim) && roleClaim.every((item) => typeof item === 'string')
    ? roleClaim.join(', ') || 'User'
    : 'User';

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      if (document.activeElement !== triggerRef.current) {
        suppressOpenOnFocusRef.current = true;
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [isOpen]);

  function closeWhenLeaving(event: MouseEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      if (!menuRef.current?.contains(document.activeElement)) setIsOpen(false);
    }, 150);
  }

  function keepOpenWhileHovering() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setIsOpen(true);
  }

  function openWhenFocused() {
    if (suppressOpenOnFocusRef.current) {
      suppressOpenOnFocusRef.current = false;
      return;
    }
    keepOpenWhileHovering();
  }

  function closeWhenBlurred(event: FocusEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget;
    const focusRemainsInside = nextTarget instanceof Node && event.currentTarget.contains(nextTarget);
    if (!focusRemainsInside && !event.currentTarget.matches(':hover')) {
      setIsOpen(false);
    }
  }

  function logout() {
    setLogoutError('');
    void instance.logoutRedirect({
      account,
      postLogoutRedirectUri: window.location.origin,
    }).catch((error: unknown) => {
      setLogoutError(error instanceof Error ? error.message : 'Unable to log out. Please try again.');
    });
  }

  return (
    <div
      className="app-account-menu"
      ref={menuRef}
      onMouseEnter={keepOpenWhileHovering}
      onMouseLeave={closeWhenLeaving}
      onFocusCapture={openWhenFocused}
      onBlurCapture={closeWhenBlurred}
    >
      <button
        ref={triggerRef}
        type="button"
        className="app-account-trigger"
        aria-label={`Account: ${fullName}`}
        aria-expanded={isOpen}
        aria-controls="app-account-details"
        onClick={() => setIsOpen(true)}
      >
        <UserRound aria-hidden="true" size={18} />
      </button>
      {isOpen && (
        <section
          id="app-account-details"
          className="app-account-details"
          aria-label="Signed-in account"
        >
          <div className="app-account-summary">
            <span className="app-account-avatar" aria-hidden="true">{initials || <UserRound size={18} />}</span>
            <div className="app-account-identity">
              <strong className="app-account-name">{fullName}</strong>
              {account?.username && account.username !== fullName && (
                <span className="app-account-email">{account.username}</span>
              )}
              <span className="app-account-role">{role}</span>
            </div>
          </div>
          {logoutError && <p className="app-account-error" role="alert">{logoutError}</p>}
          <button type="button" className="app-account-logout" onClick={logout}>
            <LogOut aria-hidden="true" size={15} />
            <span>Log out</span>
          </button>
        </section>
      )}
    </div>
  );
}
