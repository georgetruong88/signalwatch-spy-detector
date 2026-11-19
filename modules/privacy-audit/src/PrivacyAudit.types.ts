export type SensitiveApp = {
  packageName: string;
  label: string;
  permissions: string[];
  sideloaded: boolean;
};

export type ServiceRef = {
  packageName: string;
  label: string;
};

export type PrivacyAuditResult = {
  sensitiveApps: SensitiveApp[];
  accessibilityServices: ServiceRef[];
  deviceAdmins: ServiceRef[];
  adbEnabled: boolean;
  developerOptionsEnabled: boolean;
  vpnActive: boolean;
  unknownSourceAppCount: number;
  scannedAppCount: number;
};
