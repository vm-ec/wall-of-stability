export const applicationDetailTabs = [
  'Metrics',
  'Configuration',
] as const;

export type ApplicationDetailTab = typeof applicationDetailTabs[number];

export function applicationDetailTabFromParam(value: string | null): ApplicationDetailTab {
  return applicationDetailTabs.find(
    (tab) => tab.toLowerCase().replaceAll(' ', '-') === value,
  ) ?? 'Metrics';
}
