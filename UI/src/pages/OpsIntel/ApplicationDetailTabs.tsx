import type { KeyboardEvent } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { getErrorMessage, useGetCloudResourceMetricsQuery } from '../../api/opsApi';
import type { ApplicationDetail } from '../../types/domain';
import { dateTimeLabel } from './overviewFormatters';
import { applicationDetailTabs } from './applicationDetailTabTypes';
import type { ApplicationDetailTab } from './applicationDetailTabTypes';

interface ApplicationDetailTabsProps {
  application: ApplicationDetail;
  activeTab: ApplicationDetailTab;
  cloudMetrics: ReturnType<typeof useGetCloudResourceMetricsQuery>;
  onActiveTabChange: (tab: ApplicationDetailTab) => void;
  onConfigureCloud: () => void;
}

export function ApplicationDetailTabs({
  application,
  activeTab,
  cloudMetrics,
  onActiveTabChange,
  onConfigureCloud,
}: ApplicationDetailTabsProps) {
  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = applicationDetailTabs.indexOf(activeTab);
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? applicationDetailTabs.length - 1
        : event.key === 'ArrowRight'
          ? (currentIndex + 1) % applicationDetailTabs.length
          : event.key === 'ArrowLeft'
            ? (currentIndex - 1 + applicationDetailTabs.length) % applicationDetailTabs.length
            : -1;
    if (nextIndex < 0) return;
    event.preventDefault();
    const nextTab = applicationDetailTabs[nextIndex];
    if (!nextTab) return;
    onActiveTabChange(nextTab);
    document.getElementById(`detail-tab-${nextTab.replaceAll(' ', '-')}`)?.focus();
  }

  return (
    <>
      <div className="detail-v2-tabs" role="tablist" aria-label="Application detail views" onKeyDown={handleTabKeyDown}>
        {applicationDetailTabs.map((tab) => (
          <button
            key={tab}
            id={`detail-tab-${tab.replaceAll(' ', '-')}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls="detail-tab-panel"
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => onActiveTabChange(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
      <section
        id="detail-tab-panel"
        className="detail-v2-tab-panel"
        role="tabpanel"
        aria-labelledby={`detail-tab-${activeTab.replaceAll(' ', '-')}`}
      >
        {activeTab === 'Metrics' ? (
          <>
            <header className="detail-v2-panel-heading">
              <div>
                <h2>Cloud metrics</h2>
                <p>
                  {application.cloudProvider === 'none'
                    ? 'Optional metrics from AWS CloudWatch or Azure Monitor.'
                    : `Latest available ${application.cloudProvider === 'aws' ? 'CloudWatch' : 'Azure Monitor'} values · refreshed every minute`}
                </p>
              </div>
            </header>
            {!(application.cloudProvider === 'azure'
              ? application.azureResourceId
              : application.cloudProvider === 'aws'
                ? application.awsInstanceId
                : null) ? (
              <EmptyState
                title={application.cloudProvider === 'none'
                  ? 'Cloud metrics are not configured'
                  : `${application.cloudProvider === 'aws' ? 'AWS instance' : 'Azure VM'} not configured`}
                description={application.cloudProvider === 'none'
                  ? 'Cloud metrics are optional. Configure AWS or Azure if you want to view infrastructure metrics.'
                  : `Add a ${application.cloudProvider === 'aws' ? 'valid EC2 instance ID' : 'valid Azure VM resource ID'} to display cloud metrics.`}
                action={
                  <button
                    type="button"
                    className="detail-v2-config-link"
                    onClick={onConfigureCloud}
                  >
                    {application.cloudProvider === 'none'
                      ? 'Configure cloud metrics'
                      : `Configure ${application.cloudProvider === 'aws' ? 'AWS instance' : 'Azure VM'}`}
                  </button>
                }
              />
            ) : cloudMetrics.isLoading ? (
              <div className="detail-v2-metric-loading" role="status" aria-label="Loading cloud metrics">
                {Array.from({ length: 5 }, (_, index) => <Skeleton variant="block" key={index} />)}
              </div>
            ) : cloudMetrics.isError ? (
              <ErrorState
                title="Cloud metrics unavailable"
                description={getErrorMessage(cloudMetrics.error)}
                retryLabel="Retry"
                onRetry={() => void cloudMetrics.refetch()}
              />
            ) : cloudMetrics.data ? (
              <div className="detail-v2-metrics-layout">
                <div>
                  <p className="detail-v2-cloud-context">
                    {cloudMetrics.data.application.resourceType} {cloudMetrics.data.application.name ?? application.name} · {cloudMetrics.data.application.region} · {cloudMetrics.data.application.state}
                  </p>
                  <div className="detail-v2-metric-grid">
                    {([
                      { label: 'CPU utilization', value: cloudMetrics.data.metrics.cpu, unit: '%' },
                      { label: 'Memory used', value: cloudMetrics.data.metrics.memory, unit: '%' },
                      { label: 'Disk used', value: cloudMetrics.data.metrics.disk, unit: '%' },
                      { label: 'Network in', value: cloudMetrics.data.metrics.networkIn, unit: 'bytes' },
                      { label: 'Network out', value: cloudMetrics.data.metrics.networkOut, unit: 'bytes' },
                    ]).map(({ label, value, unit }) => (
                      <article className="detail-v2-metric" key={label}>
                        <h3>{label}</h3>
                        <strong>{value == null ? 'Not reported' : value.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
                        {value != null && <span>{unit}</span>}
                      </article>
                    ))}
                  </div>
                  <p className="detail-v2-metric-note">
                    {application.cloudProvider === 'aws'
                      ? 'These are the latest CloudWatch values. Memory and disk metrics require the CloudWatch Agent.'
                      : 'These are the latest Azure Monitor platform values. Memory and disk metrics require guest-level monitoring.'}
                  </p>
                </div>
                <aside className="detail-v2-instance" aria-label="Cloud resource information">
                  <header><h3>{application.cloudProvider === 'aws' ? 'EC2 instance' : 'Azure virtual machine'}</h3><p>Live cloud resource details</p></header>
                  <dl>
                    <div><dt>Resource ID</dt><dd>{cloudMetrics.data.application.resourceId}</dd></div>
                    <div><dt>State</dt><dd>{cloudMetrics.data.application.state}</dd></div>
                    <div><dt>Type</dt><dd>{cloudMetrics.data.application.instanceType ?? 'Not reported'}</dd></div>
                    <div><dt>Region</dt><dd>{cloudMetrics.data.application.region}</dd></div>
                  </dl>
                  <p>Required cloud-provider permissions are managed on the API server.</p>
                </aside>
              </div>
            ) : (
              <EmptyState
                title="No cloud metrics available"
                description="No recent platform metric values were returned for this resource."
              />
            )}
          </>
        ) : activeTab === 'Configuration' ? (
          <section className="detail-v2-data-section">
            <header className="detail-v2-panel-heading">
              <div><h2>Configuration</h2><p>Live application settings from the API</p></div>
            </header>
            <dl className="detail-v2-configuration">
              <div><dt>Application ID</dt><dd className="font-mono">{application.id}</dd></div>
              <div><dt>Cloud provider</dt><dd>{application.cloudProvider === 'none' ? 'Not configured' : application.cloudProvider === 'aws' ? 'AWS' : 'Azure'}</dd></div>
              <div>
                <dt>{application.cloudProvider === 'none'
                  ? 'Cloud resource'
                  : application.cloudProvider === 'aws' ? 'EC2 instance ID' : 'Azure VM resource ID'}</dt>
                <dd>{application.cloudProvider === 'aws'
                  ? application.awsInstanceId ?? 'Not configured'
                  : application.cloudProvider === 'azure'
                    ? application.azureResourceId ?? 'Not configured'
                    : 'Not configured'}</dd>
              </div>
              <div><dt>Health-check URL</dt><dd><a href={application.url} target="_blank" rel="noreferrer">{application.url}</a></dd></div>
              <div><dt>Owner email</dt><dd><a href={`mailto:${application.email}`}>{application.email}</a></dd></div>
              <div><dt>Domain</dt><dd>{application.domainName}</dd></div>
              <div><dt>Workflow link</dt><dd><a href={application.teamslink} target="_blank" rel="noreferrer">Open workflow link</a></dd></div>
              <div><dt>Description</dt><dd>{application.description || 'No description provided.'}</dd></div>
              <div><dt>Last health check</dt><dd>{application.lastUpdated ? dateTimeLabel(application.lastUpdated) : 'No check recorded'}</dd></div>
            </dl>
          </section>
        ) : null}
      </section>
    </>
  );
}
