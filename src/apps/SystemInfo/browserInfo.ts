export interface BrowserRuntimeInfo {
  browserName: string;
  browserVersion: string;
  platform: string;
  cpuCores: string;
  deviceMemory: string;
  language: string;
  timezone: string;
}

interface NavigatorWithExtras extends Navigator {
  deviceMemory?: number;
  userAgentData?: {
    platform?: string;
    brands?: Array<{ brand: string; version: string }>;
  };
}

export function getBrowserRuntimeInfo(): BrowserRuntimeInfo {
  if (typeof navigator === 'undefined') {
    return {
      browserName: 'Not Available',
      browserVersion: 'Not Available',
      platform: 'Not Available',
      cpuCores: 'Not Available',
      deviceMemory: 'Unsupported',
      language: 'Not Available',
      timezone: 'Not Available',
    };
  }

  const nav = navigator as NavigatorWithExtras;
  const ua = nav.userAgent || '';

  let browserName = 'Unknown';
  let browserVersion = 'Not Available';

  const edgeMatch = ua.match(/Edg\/([\d.]+)/);
  const chromeMatch = ua.match(/Chrome\/([\d.]+)/);
  const firefoxMatch = ua.match(/Firefox\/([\d.]+)/);
  const safariMatch = ua.match(/Version\/([\d.]+).*Safari\//);

  if (edgeMatch) {
    browserName = 'Microsoft Edge';
    browserVersion = edgeMatch[1] ?? 'Not Available';
  } else if (chromeMatch && !ua.includes('OPR/')) {
    browserName = ua.includes('HeadlessChrome') ? 'Chromium (Headless)' : 'Google Chrome / Chromium';
    browserVersion = chromeMatch[1] ?? 'Not Available';
  } else if (firefoxMatch) {
    browserName = 'Mozilla Firefox';
    browserVersion = firefoxMatch[1] ?? 'Not Available';
  } else if (safariMatch) {
    browserName = 'Apple Safari';
    browserVersion = safariMatch[1] ?? 'Not Available';
  }

  const platform =
    nav.userAgentData?.platform ||
    nav.platform ||
    'Not Available';

  const cpuCores =
    typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0
      ? `${nav.hardwareConcurrency} logical cores`
      : 'Not Available';

  const deviceMemory =
    typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0
      ? `~${nav.deviceMemory} GB (Browser API)`
      : 'Unsupported';

  let timezone = 'Not Available';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Not Available';
  } catch {
    timezone = 'Not Available';
  }

  return {
    browserName,
    browserVersion,
    platform,
    cpuCores,
    deviceMemory,
    language: nav.language || 'Not Available',
    timezone,
  };
}
