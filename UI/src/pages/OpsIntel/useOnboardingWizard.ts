import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import {
  getErrorMessage,
  useCreateApplicationMutation,
  useGetDomainsQuery,
  useLazyGetCloudResourceMetricsQuery,
} from '../../api/opsApi';
import { clearOnboardingDraft, saveOnboardingDraft } from '../../features/onboarding/onboardingSlice';
import { onboardingSchema } from '../../features/onboarding/schemas';
import type { OnboardingValues } from '../../features/onboarding/schemas';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import {
  applicationFields,
  awsInstanceIdPattern,
  azureResourceIdPattern,
  defaultOnboardingValues,
  readCloudDraft,
  readSessionDraft,
} from './onboardingDraft';
import type { CloudProvider } from '../../types/domain';

export function useOnboardingWizard() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const reduxDraft = useAppSelector((state) => state.onboarding.draft);
  const [restoredDraft] = useState(() => reduxDraft ?? readSessionDraft());
  const {
    data: domains = [],
    isLoading: isLoadingDomains,
    isError: domainsFailed,
    refetch: retryDomains,
  } = useGetDomainsQuery();
  const [createApplication, { isLoading: isCreating }] = useCreateApplicationMutation();
  const [submitError, setSubmitError] = useState('');
  const [draftNotice, setDraftNotice] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const previousStep = useRef(step);
  const [cloudSetupValues, setCloudSetupValues] = useState(readCloudDraft);
  const [cloudSetupError, setCloudSetupError] = useState('');
  const [fetchCloudMetrics, cloudMetricsResult] = useLazyGetCloudResourceMetricsQuery();
  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { ...defaultOnboardingValues, ...restoredDraft },
  });
  const watchedValues = useWatch({ control: form.control });
  const values = watchedValues ?? defaultOnboardingValues;

  useEffect(() => {
    if (restoredDraft && !reduxDraft) dispatch(saveOnboardingDraft(restoredDraft));
  }, [dispatch, reduxDraft, restoredDraft]);

  useEffect(() => {
    if (!watchedValues) return;
    dispatch(saveOnboardingDraft(watchedValues));
    try {
      window.sessionStorage.setItem('opsintel-onboarding-draft', JSON.stringify(watchedValues));
    } catch (error) {
      console.warn('Unable to persist the application onboarding draft.', error);
    }
  }, [dispatch, watchedValues]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem('opsintel-cloudwatch-draft', JSON.stringify(cloudSetupValues));
    } catch (error) {
      console.warn('Unable to persist the cloud setup draft.', error);
    }
  }, [cloudSetupValues]);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    document.getElementById('onboarding-step-heading')?.focus();
  }, [step]);

  function saveDraft() {
    dispatch(saveOnboardingDraft(watchedValues));
    try {
      window.sessionStorage.setItem('opsintel-onboarding-draft', JSON.stringify(watchedValues));
      window.sessionStorage.setItem('opsintel-cloudwatch-draft', JSON.stringify(cloudSetupValues));
      setDraftNotice('Draft saved for this browser session.');
    } catch {
      setDraftNotice('Draft could not be stored in this browser session.');
    }
  }

  function cancelOnboarding() {
    dispatch(clearOnboardingDraft());
    window.sessionStorage.removeItem('opsintel-onboarding-draft');
    window.sessionStorage.removeItem('opsintel-cloudwatch-draft');
    navigate('/');
  }

  async function submitApplication(applicationValues: OnboardingValues) {
    setSubmitError('');
    try {
      const application = await createApplication({
        ...applicationValues,
        cloudProvider: cloudSetupValues.cloudProvider,
        awsInstanceId: cloudSetupValues.cloudProvider === 'aws'
          ? cloudSetupValues.awsInstanceId.trim()
          : null,
        azureResourceId: cloudSetupValues.cloudProvider === 'azure'
          ? cloudSetupValues.azureResourceId.trim()
          : null,
      }).unwrap();
      dispatch(clearOnboardingDraft());
      window.sessionStorage.removeItem('opsintel-onboarding-draft');
      window.sessionStorage.removeItem('opsintel-cloudwatch-draft');
      navigate(`/applications/${application.id}`);
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    }
  }

  async function continueToCloudSetup() {
    const isApplicationValid = await form.trigger(applicationFields);
    if (isApplicationValid) setStep(2);
  }

  function getCurrentResourceId() {
    if (cloudSetupValues.cloudProvider === 'aws') return cloudSetupValues.awsInstanceId.trim();
    if (cloudSetupValues.cloudProvider === 'azure') return cloudSetupValues.azureResourceId.trim();
    return '';
  }

  function isCurrentResourceIdValid() {
    if (cloudSetupValues.cloudProvider === 'none') return true;
    const resourceId = getCurrentResourceId();
    return cloudSetupValues.cloudProvider === 'aws'
      ? awsInstanceIdPattern.test(resourceId)
      : azureResourceIdPattern.test(resourceId);
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      void continueToCloudSetup();
      return;
    }
    if (!isCurrentResourceIdValid()) {
      setCloudSetupError(cloudSetupValues.cloudProvider === 'aws'
        ? 'Enter a valid EC2 instance ID, such as i-0123456789abcdef0.'
        : 'Enter a valid Azure virtual machine resource ID copied from Azure portal.');
      return;
    }
    void form.handleSubmit(submitApplication)();
  }

  function fetchMetrics() {
    if (cloudSetupValues.cloudProvider === 'none') return;
    const resourceId = getCurrentResourceId();
    if (!isCurrentResourceIdValid()) {
      setCloudSetupError(cloudSetupValues.cloudProvider === 'aws'
        ? 'Enter a valid EC2 instance ID, such as i-0123456789abcdef0.'
        : 'Enter a valid Azure virtual machine resource ID copied from Azure portal.');
      return;
    }
    setCloudSetupError('');
    void fetchCloudMetrics({ provider: cloudSetupValues.cloudProvider, resourceId });
  }

  function updateCloudProvider(cloudProvider: CloudProvider) {
    setCloudSetupValues((current) => ({ ...current, cloudProvider }));
    setCloudSetupError('');
  }

  function updateCloudResourceId(resourceId: string) {
    setCloudSetupValues((current) => current.cloudProvider === 'aws'
      ? { ...current, awsInstanceId: resourceId }
      : { ...current, azureResourceId: resourceId });
    setCloudSetupError('');
  }

  function returnToDetails() {
    setStep(1);
    setCloudSetupError('');
  }

  function discardSavedDraft() {
    dispatch(clearOnboardingDraft());
    window.sessionStorage.removeItem('opsintel-onboarding-draft');
    window.sessionStorage.removeItem('opsintel-cloudwatch-draft');
    window.location.reload();
  }

  const currentResourceId = getCurrentResourceId();
  const isCurrentMetricsResult = cloudMetricsResult.originalArgs?.provider === cloudSetupValues.cloudProvider
    && cloudMetricsResult.originalArgs?.resourceId === currentResourceId;

  return {
    form,
    values,
    domains,
    isLoadingDomains,
    domainsFailed,
    retryDomains,
    isCreating,
    submitError,
    draftNotice,
    step,
    restoredDraft,
    cloudProvider: cloudSetupValues.cloudProvider,
    resourceId: currentResourceId,
    isResourceIdValid: isCurrentResourceIdValid(),
    cloudSetupError,
    metricsLoading: cloudMetricsResult.isFetching,
    metrics: isCurrentMetricsResult ? cloudMetricsResult.currentData : undefined,
    metricsError: isCurrentMetricsResult && cloudMetricsResult.error
      ? getErrorMessage(cloudMetricsResult.error)
      : '',
    saveDraft,
    cancelOnboarding,
    continueToCloudSetup,
    handleFormSubmit,
    fetchMetrics,
    updateCloudProvider,
    updateCloudResourceId,
    returnToDetails,
    discardSavedDraft,
  };
}
