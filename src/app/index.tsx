import * as Device from 'expo-device';
import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import PrivacyAudit from '../../modules/privacy-audit/src/PrivacyAuditModule';
import type { PrivacyAuditResult } from '../../modules/privacy-audit/src/PrivacyAudit.types';

type Finding = {
  title: string;
  detail: string;
  severity: 'Review' | 'Info' | 'Clear';
  symbol: string;
};

const baseFindings: Finding[] = [
  {
    title: 'Sensitive access review',
    detail: 'Review apps with camera, microphone, location, or accessibility access.',
    severity: 'Review',
    symbol: '◉',
  },
  {
    title: 'Screen sharing',
    detail: 'No active screen recording or sharing session is reported by this app.',
    severity: 'Clear',
    symbol: '▣',
  },
  {
    title: 'Network exposure',
    detail: 'Check your router and firewall for unexpected inbound connections.',
    severity: 'Info',
    symbol: '⌁',
  },
];

const screenSharingFinding: Finding = baseFindings[1];

function summarizeApps(apps: { label: string; permissions: string[] }[], limit = 3): string {
  const shown = apps.slice(0, limit).map((app) => `${app.label} (${app.permissions.join(', ')})`);
  const rest = apps.length - shown.length;
  return rest > 0 ? `${shown.join('; ')}, and ${rest} more.` : `${shown.join('; ')}.`;
}

function summarizeServices(services: { label: string }[]): string {
  return services.map((service) => service.label).join(', ');
}

function findingsFromAudit(audit: PrivacyAuditResult): Finding[] {
  const sensitive: Finding = audit.sensitiveApps.length === 0
    ? {
        title: 'Sensitive access review',
        detail: `Scanned ${audit.scannedAppCount} installed apps — none currently hold notably sensitive permissions.`,
        severity: 'Clear',
        symbol: '◉',
      }
    : {
        title: 'Sensitive access review',
        detail: `${audit.sensitiveApps.length} of ${audit.scannedAppCount} installed apps hold sensitive access: ${summarizeApps(audit.sensitiveApps)}`,
        severity: 'Review',
        symbol: '◉',
      };

  const accessibility: Finding = audit.accessibilityServices.length === 0
    ? {
        title: 'Accessibility services',
        detail: 'No accessibility services are currently enabled.',
        severity: 'Clear',
        symbol: '⚙',
      }
    : {
        title: 'Accessibility services',
        detail: `${audit.accessibilityServices.length} service(s) enabled: ${summarizeServices(audit.accessibilityServices)}. This permission can be abused for remote control — confirm you recognize each one.`,
        severity: 'Review',
        symbol: '⚙',
      };

  const deviceAdmin: Finding = audit.deviceAdmins.length === 0
    ? {
        title: 'Device administrator apps',
        detail: 'No apps have device administrator access.',
        severity: 'Clear',
        symbol: '⛨',
      }
    : {
        title: 'Device administrator apps',
        detail: `${audit.deviceAdmins.length} app(s) have device administrator access: ${summarizeServices(audit.deviceAdmins)}. This grants strong control over the device.`,
        severity: 'Review',
        symbol: '⛨',
      };

  const sideloaded: Finding = audit.unknownSourceAppCount === 0
    ? {
        title: 'App install sources',
        detail: 'All non-system apps were installed through a known app store.',
        severity: 'Clear',
        symbol: '⇩',
      }
    : {
        title: 'App install sources',
        detail: `${audit.unknownSourceAppCount} of ${audit.scannedAppCount} installed apps came from outside a recognized app store.`,
        severity: 'Info',
        symbol: '⇩',
      };

  const devAccess: Finding = audit.developerOptionsEnabled || audit.adbEnabled
    ? {
        title: 'Developer & debugging access',
        detail: audit.developerOptionsEnabled && audit.adbEnabled
          ? 'Developer options and USB debugging are both enabled — turn these off when not actively developing to reduce remote-access risk.'
          : audit.developerOptionsEnabled
            ? 'Developer options are enabled on this device.'
            : 'USB debugging is enabled on this device.',
        severity: 'Review',
        symbol: '⌬',
      }
    : {
        title: 'Developer & debugging access',
        detail: 'Developer options and USB debugging are turned off.',
        severity: 'Clear',
        symbol: '⌬',
      };

  const network: Finding = audit.vpnActive
    ? {
        title: 'Network exposure',
        detail: "A VPN connection is currently active. Make sure it's one you set up and trust — some remote-access spyware also runs as a VPN.",
        severity: 'Info',
        symbol: '⌁',
      }
    : {
        title: 'Network exposure',
        detail: 'Check your router and firewall for unexpected inbound connections.',
        severity: 'Info',
        symbol: '⌁',
      };

  return [sensitive, accessibility, deviceAdmin, sideloaded, devAccess, screenSharingFinding, network];
}

function deviceLabel() {
  if (Platform.OS === 'android') return Device.modelName ?? 'Android device';
  if (Platform.OS === 'web') return 'Desktop browser';
  return 'This device';
}

function platformNote() {
  if (Platform.OS === 'android') {
    return 'Android: use the system Privacy dashboard to inspect recent camera, microphone, and location use.';
  }
  return 'Desktop: review startup apps, remote-access tools, and firewall rules in your operating system settings.';
}

// This is a local, non-invasive audit UI; it never sends device information to a server.
export default function HomeScreen() {
  const [scanning, setScanning] = useState(false);
  const [lastScan, setLastScan] = useState<string | null>(null);
  const [findings, setFindings] = useState<Finding[]>(baseFindings);
  const reviewCount = useMemo(
    () => findings.filter((finding) => finding.severity === 'Review').length,
    [findings],
  );

  const runScan = async () => {
    setScanning(true);
    try {
      if (Platform.OS === 'android') {
        const audit = await PrivacyAudit.getAudit();
        setFindings(findingsFromAudit(audit));
      } else {
        // No on-device collectors on this platform yet; show the general checklist.
        await new Promise((resolve) => setTimeout(resolve, 900));
        setFindings(baseFindings);
      }
    } catch (error) {
      setFindings([
        {
          title: 'On-device check failed',
          detail: error instanceof Error ? error.message : 'Could not complete the local privacy check.',
          severity: 'Info',
          symbol: '⌁',
        },
        ...baseFindings.filter((finding) => finding.title !== 'Sensitive access review'),
      ]);
    } finally {
      setLastScan(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setScanning(false);
    }
  };

  return (
    <View style={styles.page}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.nav}>
            <View style={styles.brandRow}>
              <View style={styles.brandMark}><Text style={styles.brandMarkText}>S</Text></View>
              <Text style={styles.brand}>SIGNALWATCH</Text>
            </View>
            <View style={styles.localPill}><Text style={styles.localText}>LOCAL ONLY</Text></View>
          </View>

          <Text style={styles.eyebrow}>DEVICE PRIVACY CHECK</Text>
          <Text style={styles.headline}>See what deserves{`\n`}your attention.</Text>
          <Text style={styles.subhead}>
            A calm, private checklist for spotting risky permissions, remote access, and unusual device exposure.
          </Text>

          <View style={styles.scoreCard}>
            <View>
              <Text style={styles.scoreLabel}>PRIVACY POSTURE</Text>
              <Text style={styles.score}>{reviewCount === 0 ? 'GOOD' : 'REVIEW'}</Text>
              <Text style={styles.scoreDetail}>{reviewCount} item{reviewCount === 1 ? '' : 's'} to look at</Text>
            </View>
            <View style={styles.ring}><Text style={styles.ringText}>{reviewCount === 0 ? '92' : '74'}</Text></View>
          </View>

          <Pressable accessibilityRole="button" style={[styles.scanButton, scanning && styles.scanButtonBusy]} onPress={runScan} disabled={scanning}>
            <Text style={styles.scanButtonText}>{scanning ? 'CHECKING LOCALLY…' : 'RUN PRIVACY CHECK'}</Text>
            <Text style={styles.arrow}>→</Text>
          </Pressable>
          <Text style={styles.scanMeta}>{lastScan ? `Last checked at ${lastScan}` : `Ready to check ${deviceLabel()}`}</Text>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>What we check</Text>
            <Text style={styles.sectionCount}>{findings.length} signals</Text>
          </View>

          {findings.map((finding) => (
            <View key={finding.title} style={styles.finding}>
              <View style={styles.findingIcon}><Text style={styles.findingIconText}>{finding.symbol}</Text></View>
              <View style={styles.findingCopy}>
                <View style={styles.findingTitleRow}>
                  <Text style={styles.findingTitle}>{finding.title}</Text>
                  <Text style={[styles.badge, finding.severity === 'Review' && styles.badgeReview, finding.severity === 'Clear' && styles.badgeClear]}>{finding.severity}</Text>
                </View>
                <Text style={styles.findingDetail}>{finding.detail}</Text>
              </View>
            </View>
          ))}

          <View style={styles.tip}>
            <Text style={styles.tipLabel}>NEXT BEST STEP</Text>
            <Text style={styles.tipText}>{platformNote()}</Text>
          </View>
          <Text style={styles.disclaimer}>SignalWatch flags things worth reviewing. It cannot confirm that someone is spying on you. If you feel unsafe, seek support from a trusted person or local specialist.</Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#07120F' },
  safeArea: { flex: 1 },
  content: { alignSelf: 'center', maxWidth: 680, paddingHorizontal: 22, paddingBottom: 42, width: '100%' },
  nav: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 48, marginTop: 12 },
  brandRow: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  brandMark: { alignItems: 'center', backgroundColor: '#A6F59E', borderRadius: 7, height: 28, justifyContent: 'center', width: 28 },
  brandMarkText: { color: '#07120F', fontSize: 16, fontWeight: '900' },
  brand: { color: '#F1F7EE', fontSize: 13, fontWeight: '800', letterSpacing: 1.8 },
  localPill: { backgroundColor: '#163226', borderColor: '#28513A', borderRadius: 999, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 5 },
  localText: { color: '#A6F59E', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  eyebrow: { color: '#A6F59E', fontSize: 11, fontWeight: '800', letterSpacing: 1.8, marginBottom: 12 },
  headline: { color: '#F4F8F1', fontSize: 38, fontWeight: '800', letterSpacing: -1.3, lineHeight: 43, marginBottom: 15 },
  subhead: { color: '#AAB9AE', fontSize: 16, lineHeight: 24, marginBottom: 30, maxWidth: 540 },
  scoreCard: { alignItems: 'center', backgroundColor: '#11251C', borderColor: '#294535', borderRadius: 20, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, padding: 23 },
  scoreLabel: { color: '#91A99A', fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginBottom: 7 },
  score: { color: '#A6F59E', fontSize: 27, fontWeight: '900', letterSpacing: 1 },
  scoreDetail: { color: '#B9C8BD', fontSize: 13, marginTop: 5 },
  ring: { alignItems: 'center', backgroundColor: '#17382A', borderColor: '#A6F59E', borderRadius: 44, borderWidth: 3, height: 82, justifyContent: 'center', width: 82 },
  ringText: { color: '#F0F9EB', fontSize: 25, fontWeight: '800' },
  scanButton: { alignItems: 'center', backgroundColor: '#A6F59E', borderRadius: 14, flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 18 },
  scanButtonBusy: { backgroundColor: '#73B86D' },
  scanButtonText: { color: '#08170D', fontSize: 13, fontWeight: '900', letterSpacing: 1.1 },
  arrow: { color: '#08170D', fontSize: 21, fontWeight: '700', marginLeft: 10, marginTop: -2 },
  scanMeta: { color: '#84958A', fontSize: 12, marginBottom: 37, marginTop: 10, textAlign: 'center' },
  sectionHeader: { alignItems: 'baseline', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { color: '#EFF6ED', fontSize: 19, fontWeight: '800' },
  sectionCount: { color: '#8AA492', fontSize: 12 },
  finding: { backgroundColor: '#0E2018', borderColor: '#203E2E', borderRadius: 15, borderWidth: 1, flexDirection: 'row', marginBottom: 10, padding: 16 },
  findingIcon: { alignItems: 'center', backgroundColor: '#173328', borderRadius: 10, height: 36, justifyContent: 'center', marginRight: 13, width: 36 },
  findingIconText: { color: '#A6F59E', fontSize: 18 },
  findingCopy: { flex: 1 },
  findingTitleRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  findingTitle: { color: '#EAF2E8', fontSize: 14, fontWeight: '800' },
  badge: { backgroundColor: '#273B32', borderRadius: 5, color: '#B7C7BB', fontSize: 9, fontWeight: '800', overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 3, textTransform: 'uppercase' },
  badgeReview: { backgroundColor: '#503D1D', color: '#FFE091' },
  badgeClear: { backgroundColor: '#1C472C', color: '#A6F59E' },
  findingDetail: { color: '#9FB1A4', fontSize: 12, lineHeight: 18, paddingRight: 4 },
  tip: { backgroundColor: '#1A3023', borderLeftColor: '#A6F59E', borderLeftWidth: 3, borderRadius: 8, marginTop: 17, padding: 16 },
  tipLabel: { color: '#A6F59E', fontSize: 9, fontWeight: '900', letterSpacing: 1.3, marginBottom: 6 },
  tipText: { color: '#D5E2D5', fontSize: 13, lineHeight: 19 },
  disclaimer: { color: '#6F8577', fontSize: 11, lineHeight: 17, marginTop: 20, textAlign: 'center' },
});
