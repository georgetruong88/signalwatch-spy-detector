import { registerWebModule, NativeModule } from 'expo';

import type { PrivacyAuditResult } from './PrivacyAudit.types';

// PrivacyAuditModule is not available on the web platform.
class PrivacyAuditModule extends NativeModule<{}> {
  async getAudit(): Promise<PrivacyAuditResult> {
    throw new Error('PrivacyAudit is only available on Android.');
  }
}

export default registerWebModule(PrivacyAuditModule, 'PrivacyAuditModule');
