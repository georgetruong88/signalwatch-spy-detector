import { NativeModule, requireNativeModule } from 'expo';

import type { PrivacyAuditResult } from './PrivacyAudit.types';

declare class PrivacyAuditModule extends NativeModule<{}> {
  getAudit(): Promise<PrivacyAuditResult>;
}

export default requireNativeModule<PrivacyAuditModule>('PrivacyAudit');
