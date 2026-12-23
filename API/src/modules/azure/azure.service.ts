import { DefaultAzureCredential } from "@azure/identity";

const credential = new DefaultAzureCredential();
const managementScope = "https://management.azure.com/.default";
const vmResourceIdPattern =
  /^\/subscriptions\/[0-9a-f-]{36}\/resourceGroups\/[^/]+\/providers\/Microsoft\.Compute\/virtualMachines\/[^/]+$/i;

interface AzureMetricPoint {
  timeStamp?: string;
  average?: number;
  total?: number;
}

interface AzureMetric {
  name?: { value?: string };
  timeseries?: Array<{ data?: AzureMetricPoint[] }>;
}

interface AzureVmResource {
  name?: string;
  location?: string;
  properties?: {
    provisioningState?: string;
    hardwareProfile?: { vmSize?: string };
    instanceView?: { statuses?: Array<{ code?: string; displayStatus?: string }> };
  };
}

export interface AzureVmMetricsResponse {
  application: {
    provider: "azure";
    resourceId: string;
    name: string;
    state: string;
    resourceType: "Virtual machine";
    region: string;
    instanceType: string | null;
  };
  metrics: {
    cpu: number | null;
    memory: null;
    disk: null;
    networkIn: number | null;
    networkOut: number | null;
  };
}

export class AzureIntegrationError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "AzureIntegrationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function getAccessToken(): Promise<string> {
  try {
    const token = await credential.getToken(managementScope);
    if (!token?.token) {
      throw new AzureIntegrationError("Azure credentials are not configured on the API server.", 503);
    }
    return token.token;
  } catch (error) {
    if (error instanceof AzureIntegrationError) throw error;
    throw new AzureIntegrationError(
      "Azure authentication failed. Configure a managed identity or service principal on the API server.",
      503,
      { cause: error },
    );
  }
}

async function azureGet<T>(url: string, token: string, operation: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
  } catch (error) {
    throw new AzureIntegrationError(`Azure ${operation} request failed.`, 503, { cause: error });
  }

  if (!response.ok) {
    const statusCode = response.status === 404
      ? 404
      : response.status === 429 || response.status >= 500
        ? 503
        : 502;
    const message = response.status === 404
      ? "Azure virtual machine was not found."
      : response.status === 401 || response.status === 403
        ? "Azure API credentials do not have permission to read this virtual machine and its metrics."
        : response.status === 429 || response.status >= 500
          ? `Azure ${operation} is temporarily unavailable.`
          : `Azure ${operation} request failed with status ${response.status}.`;
    throw new AzureIntegrationError(message, statusCode);
  }

  try {
    return await response.json() as T;
  } catch (error) {
    throw new AzureIntegrationError(`Azure ${operation} returned an invalid response.`, 502, { cause: error });
  }
}

function latestMetricValue(metrics: AzureMetric[], metricName: string, field: "average" | "total"): number | null {
  const metric = metrics.find((item) => item.name?.value?.toLocaleLowerCase() === metricName.toLocaleLowerCase());
  const points = metric?.timeseries?.flatMap((series) => series.data ?? []) ?? [];
  const latest = points
    .filter((point) => point.timeStamp && typeof point[field] === "number")
    .sort((left, right) => (right.timeStamp ?? "").localeCompare(left.timeStamp ?? ""))[0];
  return latest?.[field] ?? null;
}

export async function getAzureVmMetrics(resourceId: string): Promise<AzureVmMetricsResponse> {
  if (!vmResourceIdPattern.test(resourceId)) {
    throw new AzureIntegrationError("A valid Azure virtual machine resource ID is required.", 400);
  }

  const token = await getAccessToken();
  const encodedResourceId = resourceId.split("/").map((part, index) => index === 0 ? "" : encodeURIComponent(part)).join("/");
  const vmUrl = new URL(`https://management.azure.com${encodedResourceId}`);
  vmUrl.searchParams.set("api-version", "2024-07-01");

  const endTime = new Date();
  const startTime = new Date(endTime.getTime() - 5 * 60 * 1000);
  const metricsUrl = new URL(
    `https://management.azure.com${encodedResourceId}/providers/microsoft.insights/metrics`,
  );
  const createMetricsUrl = (metricNames: string, aggregation: string) => {
    const url = new URL(metricsUrl);
    url.searchParams.set("api-version", "2018-01-01");
    url.searchParams.set("metricnames", metricNames);
    url.searchParams.set("timespan", `${startTime.toISOString()}/${endTime.toISOString()}`);
    url.searchParams.set("interval", "PT1M");
    url.searchParams.set("aggregation", aggregation);
    return url.toString();
  };
  vmUrl.searchParams.set("$expand", "instanceView");

  const [vmResult, cpuResult, networkResult] = await Promise.all([
    azureGet<AzureVmResource>(vmUrl.toString(), token, "virtual machine lookup"),
    azureGet<{ value?: AzureMetric[] }>(
      createMetricsUrl("Percentage CPU", "Average"),
      token,
      "CPU metric retrieval",
    ),
    azureGet<{ value?: AzureMetric[] }>(
      createMetricsUrl("Network In Total,Network Out Total", "Total"),
      token,
      "network metric retrieval",
    ),
  ]);
  if (!isRecord(vmResult) || !isRecord(cpuResult) || !isRecord(networkResult)) {
    throw new AzureIntegrationError("Azure returned an invalid virtual machine response.", 502);
  }

  const cpuMetrics = Array.isArray(cpuResult.value) ? cpuResult.value : [];
  const networkMetrics = Array.isArray(networkResult.value) ? networkResult.value : [];
  const vmProperties = isRecord(vmResult.properties) ? vmResult.properties : {};
  const hardwareProfile = isRecord(vmProperties.hardwareProfile) ? vmProperties.hardwareProfile : {};
  const instanceView = isRecord(vmProperties.instanceView) ? vmProperties.instanceView : {};
  const statuses = Array.isArray(instanceView.statuses) ? instanceView.statuses : [];
  const powerState = statuses.find((item) =>
    isRecord(item) && typeof item.code === "string" && item.code.startsWith("PowerState/"),
  );
  const provisioningState = typeof vmProperties.provisioningState === "string"
    ? vmProperties.provisioningState
    : null;
  const resourceName = typeof vmResult.name === "string" ? vmResult.name : resourceId.split("/").at(-1) ?? "";

  return {
    application: {
      provider: "azure",
      resourceId,
      name: resourceName,
      state: isRecord(powerState) && typeof powerState.displayStatus === "string"
        ? powerState.displayStatus
        : provisioningState ?? "Unknown",
      resourceType: "Virtual machine",
      region: typeof vmResult.location === "string" ? vmResult.location : "Unknown",
      instanceType: typeof hardwareProfile.vmSize === "string" ? hardwareProfile.vmSize : null,
    },
    metrics: {
      cpu: latestMetricValue(cpuMetrics, "Percentage CPU", "average"),
      memory: null,
      disk: null,
      networkIn: latestMetricValue(networkMetrics, "Network In Total", "total"),
      networkOut: latestMetricValue(networkMetrics, "Network Out Total", "total"),
    },
  };
}
