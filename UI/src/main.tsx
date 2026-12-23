import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Provider } from "react-redux";
import store from "./redux/store";
import './index.css'
import App from './App.tsx'
import { MsalProvider } from '@azure/msal-react'

import { msalInstance } from "./msalInstance.ts";
import { msalConfig } from "./auth.config.ts";

const root = createRoot(document.getElementById('root')!)

function renderApp() {
  root.render(
    <StrictMode>
      <BrowserRouter>
        <Provider store={store}>
          <MsalProvider instance={msalInstance}>
            <App />
          </MsalProvider>
        </Provider>
      </BrowserRouter>
    </StrictMode>,
  )
}

if (!msalConfig.auth.clientId) {
  root.render(
    <div role="alert">
      Azure sign-in is not configured. Set VITE_AZURE_CLIENT_ID in the UI environment.
    </div>,
  )
} else {
  async function initializeMsal() {
    try {
      await msalInstance.initialize()

      const response = await msalInstance.handleRedirectPromise()

      if (response?.account) {
        msalInstance.setActiveAccount(response.account);
      } else {
        const account = msalInstance.getAllAccounts()[0];
        if (account) {
          msalInstance.setActiveAccount(account);
        }
      }

      renderApp()
    } catch (error) {
      console.error('Unable to initialize Azure sign-in:', error)
      const message = error instanceof Error ? error.message : String(error)
      root.render(
        <div role="alert">
          Unable to initialize Azure sign-in: {message}
        </div>,
      )
    }
  }

  void initializeMsal()
}
