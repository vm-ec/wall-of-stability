import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import store from '../../redux/store';
import { clearOnboardingDraft } from '../../features/onboarding/onboardingSlice';
import OnboardingPage from './OnboardingPage';

const queryMocks = vi.hoisted(() => ({
  useGetDomainsQuery: vi.fn(),
  createApplication: vi.fn(),
  fetchCloudMetrics: vi.fn(),
}));

vi.mock('../../api/opsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/opsApi')>();
  return {
    ...actual,
    getErrorMessage: () => 'Request failed',
    useCreateApplicationMutation: () => [queryMocks.createApplication, { isLoading: false }],
    useGetDomainsQuery: queryMocks.useGetDomainsQuery,
    useLazyGetCloudResourceMetricsQuery: () => [queryMocks.fetchCloudMetrics, { isFetching: false }],
  };
});

function CurrentPath() {
  const location = useLocation();
  return <output aria-label="Current path">{location.pathname}</output>;
}

function renderOnboarding() {
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <OnboardingPage />
        <CurrentPath />
      </MemoryRouter>
    </Provider>,
  );
}

describe('onboarding wizard', () => {
  beforeEach(() => {
    window.sessionStorage.getItem = vi.fn(() => null);
    store.dispatch(clearOnboardingDraft());
    queryMocks.createApplication.mockClear();
    queryMocks.fetchCloudMetrics.mockClear();
    queryMocks.createApplication.mockReturnValue({
      unwrap: () => Promise.resolve({ id: 'application-1' }),
    });
    queryMocks.useGetDomainsQuery.mockReturnValue({
      data: [{ id: 'domain-1', domainName: 'Platform' }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('keeps the user on the details step until required fields are valid', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.click(screen.getByRole('button', { name: 'Continue to cloud setup' }));

    expect(await screen.findByText('Enter an application name with at least 2 characters.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Application details' })).toBeInTheDocument();
    expect(screen.getByText('No cloud integration')).toBeInTheDocument();
  });

  it('requires a valid cloud resource ID before allowing application creation', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.type(screen.getByLabelText(/Application name/i), 'Checkout API');
    await user.type(screen.getByLabelText(/Health URL/i), 'https://checkout.example.com/health');
    await user.click(screen.getByRole('button', { name: 'Domain' }));
    await user.click(screen.getByRole('option', { name: 'Platform' }));
    await user.type(screen.getByLabelText(/Owner email/i), 'owner@example.com');
    await user.type(screen.getByLabelText(/Alert Group\/Channel/i), 'https://example.com/workflow');
    await user.click(screen.getByRole('button', { name: 'Continue to cloud setup' }));

    expect(await screen.findByRole('heading', { name: 'Cloud configuration' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cloud configuration' })).toHaveFocus();
    await user.selectOptions(screen.getByLabelText(/Cloud provider/), 'aws');
    const createButton = screen.getByRole('button', { name: 'Create application' });
    expect(createButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/EC2 instance ID/i), { target: { value: 'i-0123456789abcdef0' } });
    expect(createButton).toBeEnabled();
  });

  it('creates the application with the selected AWS resource', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.type(screen.getByLabelText(/Application name/i), 'Checkout API');
    await user.type(screen.getByLabelText(/Health URL/i), 'https://checkout.example.com/health');
    await user.click(screen.getByRole('button', { name: 'Domain' }));
    await user.click(screen.getByRole('option', { name: 'Platform' }));
    await user.type(screen.getByLabelText(/Owner email/i), 'owner@example.com');
    await user.type(screen.getByLabelText(/Alert Group\/Channel/i), 'https://example.com/workflow');
    await user.click(screen.getByRole('button', { name: 'Continue to cloud setup' }));
    await screen.findByRole('heading', { name: 'Cloud configuration' });
    await user.selectOptions(screen.getByLabelText(/Cloud provider/), 'aws');
    await user.type(screen.getByLabelText(/EC2 instance ID/i), 'i-0123456789abcdef0');
    await user.click(screen.getByRole('button', { name: 'Create application' }));

    expect(queryMocks.createApplication).toHaveBeenCalledWith({
      name: 'Checkout API',
      url: 'https://checkout.example.com/health',
      domainId: 'domain-1',
      description: '',
      email: 'owner@example.com',
      teamslink: 'https://example.com/workflow',
      failureThreshold: 2,
      cloudProvider: 'aws',
      awsInstanceId: 'i-0123456789abcdef0',
      azureResourceId: null,
    });
    expect(await screen.findByLabelText('Current path')).toHaveTextContent('/applications/application-1');
  });

  it('creates an application without cloud configuration', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.type(screen.getByLabelText(/Application name/i), 'Checkout API');
    await user.type(screen.getByLabelText(/Health URL/i), 'https://checkout.example.com/health');
    await user.click(screen.getByRole('button', { name: 'Domain' }));
    await user.click(screen.getByRole('option', { name: 'Platform' }));
    await user.type(screen.getByLabelText(/Owner email/i), 'owner@example.com');
    await user.type(screen.getByLabelText(/Alert Group\/Channel/i), 'https://example.com/workflow');
    await user.click(screen.getByRole('button', { name: 'Continue to cloud setup' }));

    expect(await screen.findByRole('heading', { name: 'Cloud configuration' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create application' })).toBeEnabled();
    expect(queryMocks.fetchCloudMetrics).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Create application' }));

    expect(queryMocks.createApplication).toHaveBeenCalledWith(expect.objectContaining({
      cloudProvider: 'none',
      awsInstanceId: null,
      azureResourceId: null,
    }));
    expect(await screen.findByLabelText('Current path')).toHaveTextContent('/applications/application-1');
  });

  it('lets the admin select Azure and save a virtual machine resource ID', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.type(screen.getByLabelText(/Application name/i), 'Checkout API');
    await user.type(screen.getByLabelText(/Health URL/i), 'https://checkout.example.com/health');
    await user.click(screen.getByRole('button', { name: 'Domain' }));
    await user.click(screen.getByRole('option', { name: 'Platform' }));
    await user.type(screen.getByLabelText(/Owner email/i), 'owner@example.com');
    await user.type(screen.getByLabelText(/Alert Group\/Channel/i), 'https://example.com/workflow');
    await user.click(screen.getByRole('button', { name: 'Continue to cloud setup' }));
    await user.selectOptions(await screen.findByLabelText(/Cloud provider/), 'azure');
    const createButton = screen.getByRole('button', { name: 'Create application' });
    expect(createButton).toBeDisabled();
    await user.type(
      screen.getByLabelText(/Azure virtual machine resource ID/i),
      '/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/platform/providers/Microsoft.Compute/virtualMachines/checkout-api',
    );
    expect(createButton).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Fetch metrics' }));
    expect(queryMocks.fetchCloudMetrics).toHaveBeenCalledWith({
      provider: 'azure',
      resourceId: '/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/platform/providers/Microsoft.Compute/virtualMachines/checkout-api',
    });
    await user.click(createButton);

    expect(queryMocks.createApplication).toHaveBeenCalledWith(expect.objectContaining({
      cloudProvider: 'azure',
      awsInstanceId: null,
      azureResourceId: '/subscriptions/00000000-0000-0000-0000-000000000001/resourceGroups/platform/providers/Microsoft.Compute/virtualMachines/checkout-api',
    }));
  }, 10000);

  it('shows a skeleton while domains load and offers a retry on failure', async () => {
    queryMocks.useGetDomainsQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    });
    const { rerender } = renderOnboarding();
    expect(screen.getByRole('status', { name: 'Loading domains' })).toBeInTheDocument();

    const refetch = vi.fn();
    queryMocks.useGetDomainsQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch,
    });
    rerender(
      <Provider store={store}>
        <MemoryRouter>
          <OnboardingPage />
          <CurrentPath />
        </MemoryRouter>
      </Provider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent('Domains could not be loaded.');
  });
});
