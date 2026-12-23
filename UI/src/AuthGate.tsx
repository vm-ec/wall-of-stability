import { useEffect, useRef, useState, type ReactNode } from 'react';
import { InteractionStatus } from '@azure/msal-browser';
import { useIsAuthenticated, useMsal } from '@azure/msal-react';
import { loginRequest } from './auth.config';

interface AuthGateProps {
  children: ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const { instance, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const loginStarted = useRef(false);
  const [loginError, setLoginError] = useState<Error | null>(null);

  useEffect(() => {
    if (
      isAuthenticated ||
      inProgress !== InteractionStatus.None ||
      loginStarted.current ||
      loginError
    ) {
      return;
    }

    loginStarted.current = true;
    void instance.loginRedirect({
      ...loginRequest,
      redirectStartPage: window.location.href,
    }).catch((error: unknown) => {
      loginStarted.current = false;
      setLoginError(error instanceof Error ? error : new Error(String(error)));
    });
  }, [inProgress, instance, isAuthenticated, loginError]);

  if (loginError) {
    return (
      <div role="alert">
        Unable to start Azure sign-in: {loginError.message}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <div className="route-loading" role="status">Redirecting to Microsoft sign-in...</div>;
  }

  return children;
}
