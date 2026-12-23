import { Info } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import type { CloudProvider, CloudResourceMetricsResponse } from '../../types/domain';

interface OnboardingCloudStepProps {
  cloudProvider: CloudProvider;
  resourceId: string;
  metricsLoading: boolean;
  metricsError: string;
  metrics: CloudResourceMetricsResponse | undefined;
  configurationError: string;
  submitError: string;
  draftNotice: string;
  isCreating: boolean;
  isResourceIdValid: boolean;
  onCloudProviderChange: (provider: CloudProvider) => void;
  onResourceIdChange: (value: string) => void;
  onFetchMetrics: () => void;
  onPrevious: () => void;
  onCancel: () => void;
}

function metricValue(value: number | null, unit: string) {
  return value == null
    ? 'Not reported'
    : `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit}`;
}

export function OnboardingCloudStep({
  cloudProvider,
  resourceId,
  metricsLoading,
  metricsError,
  metrics,
  configurationError,
  submitError,
  draftNotice,
  isCreating,
  isResourceIdValid,
  onCloudProviderChange,
  onResourceIdChange,
  onFetchMetrics,
  onPrevious,
  onCancel,
}: OnboardingCloudStepProps) {
  const isAws = cloudProvider === 'aws';
  const isAzure = cloudProvider === 'azure';
  return (
    <>
      <header className="onboarding-v2-step-intro">
        <h2 id="onboarding-step-heading" tabIndex={-1}>Cloud configuration</h2>
        <p>Cloud metrics are optional. Choose a provider only if you want to monitor its infrastructure.</p>
      </header>
      <div className="onboarding-v2-info" role="note">
        <Info aria-hidden="true" size={18} />
        <div>
          <strong>Cloud credentials are never collected here.</strong>
          <p>For metrics, configure provider credentials on the API server and enter only the resource identifier.</p>
        </div>
      </div>
      <div className="onboarding-v2-fields">
        <label className="onboarding-v2-field" htmlFor="cloud-provider">
          <span>Cloud provider</span>
          <select
            id="cloud-provider"
            value={cloudProvider}
            onChange={(event) => {
              const provider = event.target.value;
              onCloudProviderChange(provider === 'aws' || provider === 'azure' ? provider : 'none');
            }}
          >
            <option value="none">Not configured</option>
            <option value="aws">AWS</option>
            <option value="azure">Azure</option>
          </select>
        </label>
        {isAws ? (
          <Input
            label="EC2 instance ID *"
            required
            autoComplete="off"
            placeholder="i-0123456789abcdef0"
            value={resourceId}
            onChange={(event) => onResourceIdChange(event.target.value)}
            hint="Used to request metrics from CloudWatch."
          />
        ) : isAzure ? (
          <Input
            label="Azure virtual machine resource ID *"
            required
            autoComplete="off"
            placeholder="/subscriptions/.../resourceGroups/.../providers/Microsoft.Compute/virtualMachines/..."
            value={resourceId}
            onChange={(event) => onResourceIdChange(event.target.value)}
            hint="Copy the VM's Resource ID from Azure portal. The API identity needs Reader and Monitoring Reader access."
          />
        ) : (
          <p className="onboarding-v2-cloud-optional">
            You can add AWS or Azure metrics later from the application configuration page.
          </p>
        )}
      </div>
      {cloudProvider !== 'none' && (
        <div className="onboarding-v2-cloud-action">
          <Button type="button" variant="secondary" onClick={onFetchMetrics} disabled={metricsLoading}>
            {metricsLoading ? 'Fetching metrics...' : 'Fetch metrics'}
          </Button>
        </div>
      )}
      {metricsLoading && (
        <div className="onboarding-v2-metric-loading" role="status" aria-label="Fetching cloud metrics">
          {Array.from({ length: 5 }, (_, index) => <Skeleton variant="block" key={index} />)}
        </div>
      )}
      {configurationError && <p className="onboarding-v2-error" role="alert">{configurationError}</p>}
      {metricsError && <p className="onboarding-v2-error" role="alert">{metricsError}</p>}
      {metrics && (
        <section className="onboarding-v2-metrics" aria-label={`${isAws ? 'AWS' : 'Azure'} metrics preview`} aria-live="polite">
          <header>
            <div>
              <h3>Metrics for {metrics.application.name ?? metrics.application.resourceId}</h3>
              <p>{metrics.application.region} · State: {metrics.application.state} · {metrics.application.resourceType}</p>
            </div>
            <Badge variant="info">{isAws ? 'CloudWatch' : 'Azure Monitor'}</Badge>
          </header>
          <dl>
            <div><dt>CPU</dt><dd>{metricValue(metrics.metrics.cpu, '%')}</dd></div>
            <div><dt>Memory</dt><dd>{metricValue(metrics.metrics.memory, '%')}</dd></div>
            <div><dt>Disk</dt><dd>{metricValue(metrics.metrics.disk, '%')}</dd></div>
            <div><dt>Network in</dt><dd>{metricValue(metrics.metrics.networkIn, ' bytes')}</dd></div>
            <div><dt>Network out</dt><dd>{metricValue(metrics.metrics.networkOut, ' bytes')}</dd></div>
          </dl>
          <p>{isAws
            ? 'Memory and disk metrics require the CloudWatch Agent on the EC2 instance.'
            : 'Azure platform metrics are shown. Memory and disk metrics require guest-level monitoring and are not included yet.'}</p>
        </section>
      )}
      {submitError && <p className="onboarding-v2-error" role="alert">{submitError}</p>}
      {draftNotice && <p className="onboarding-v2-notice" role="status">{draftNotice}</p>}
      <footer className="onboarding-v2-actions">
        <Button type="button" variant="secondary" onClick={onPrevious}>Previous</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" loading={isCreating} disabled={!isResourceIdValid}>
          Create application
        </Button>
      </footer>
    </>
  );
}
