import * as appInsights from 'applicationinsights';

/**
 * Application Insights bootstrap (Azure, 5 GB/month free telemetry tier).
 *
 * Deliberately a no-op unless `APPINSIGHTS_CONNECTION_STRING` is set, so
 * local/dev runs ship no telemetry and never fail on missing credentials.
 * The cloud-role tag uses `SERVICE_NAME` so traces are attributed to the
 * correct microservice in Azure.
 */
export function setupApplicationInsights(): void {
  const key = process.env.APPINSIGHTS_CONNECTION_STRING;
  if (!key) return;

  appInsights.setup(key)
    .setAutoDependencyCorrelation(true)
    .setSendLiveMetrics(false);

  const client = appInsights.defaultClient;
  client.context.tags[client.context.keys.cloudRole] =
    process.env.SERVICE_NAME ?? 'nextroof';

  appInsights.start();
  // eslint-disable-next-line no-console
  console.log('[appinsights] Application Insights enabled');
}
