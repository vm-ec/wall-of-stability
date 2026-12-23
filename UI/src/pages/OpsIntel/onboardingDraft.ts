import { onboardingSchema } from '../../features/onboarding/schemas';
import type { OnboardingValues } from '../../features/onboarding/schemas';
import type { CloudProvider } from '../../types/domain';

export const defaultOnboardingValues: OnboardingValues = {
  name: '',
  url: '',
  domainId: '',
  description: '',
  email: '',
  teamslink: '',
  failureThreshold: 2,
};

export interface CloudSetupValues {
  cloudProvider: CloudProvider;
  awsInstanceId: string;
  azureResourceId: string;
}

export const defaultCloudSetupValues: CloudSetupValues = {
  cloudProvider: 'none',
  awsInstanceId: '',
  azureResourceId: '',
};
export const awsInstanceIdPattern = /^i-[a-fA-F0-9]{8,17}$/;
export const azureResourceIdPattern =
  /^\/subscriptions\/[0-9a-f-]{36}\/resourceGroups\/[^/]+\/providers\/Microsoft\.Compute\/virtualMachines\/[^/]+$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export const applicationFields: Array<keyof OnboardingValues> = [
  'name',
  'url',
  'domainId',
  'description',
  'email',
  'teamslink',
  'failureThreshold',
];

export function readSessionDraft(): Partial<OnboardingValues> | null {
  try {
    const saved = window.sessionStorage.getItem('opsintel-onboarding-draft');
    if (!saved) return null;
    const parsed: unknown = JSON.parse(saved);
    const result = onboardingSchema.partial().safeParse(parsed);
    if (!result.success) return null;
    return {
      ...(result.data.name !== undefined ? { name: result.data.name } : {}),
      ...(result.data.url !== undefined ? { url: result.data.url } : {}),
      ...(result.data.domainId !== undefined ? { domainId: result.data.domainId } : {}),
      ...(result.data.description !== undefined ? { description: result.data.description } : {}),
      ...(result.data.email !== undefined ? { email: result.data.email } : {}),
      ...(result.data.teamslink !== undefined ? { teamslink: result.data.teamslink } : {}),
      ...(result.data.failureThreshold !== undefined ? { failureThreshold: result.data.failureThreshold } : {}),
    };
  } catch {
    return null;
  }
}

export function readCloudDraft(): CloudSetupValues {
  try {
    const saved = window.sessionStorage.getItem('opsintel-cloudwatch-draft');
    if (!saved) return defaultCloudSetupValues;
    const parsed: unknown = JSON.parse(saved);
    if (!isRecord(parsed)) return defaultCloudSetupValues;
    const data = parsed;
    const savedAwsId = typeof data.awsInstanceId === 'string'
      ? data.awsInstanceId
      : typeof data.instanceId === 'string'
        ? data.instanceId
        : '';
    return {
      cloudProvider: data.cloudProvider === 'azure'
        ? 'azure'
        : data.cloudProvider === 'aws' || savedAwsId
          ? 'aws'
          : 'none',
      awsInstanceId: savedAwsId,
      azureResourceId: typeof data.azureResourceId === 'string' ? data.azureResourceId : '',
    };
  } catch {
    return defaultCloudSetupValues;
  }
}
