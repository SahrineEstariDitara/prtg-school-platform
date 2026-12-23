import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { useSync } from '../offline-sync/SyncContext';
import { incidentsApi, monitoringApi } from '../../shared/api/endpoints';
import { getCacheEntry, setCacheEntry } from '../../shared/storage/localDb';
import { useAppForeground } from '../../shared/hooks/useAppForeground';
import { computeOnlinePercentage } from '../monitoring/helpers';
import {
  AppButton,
  AppText,
  Card,
  EmptyState,
  ErrorState,
  FreshnessBanner,
  IncidentStatusBadge,
  LoadingState,
  NetworkStatusBadge,
  OfflineBanner,
  ScreenContainer,
} from '../../shared/components';
import { colors, radius, spacing } from '../../shared/theme/tokens';
import type { IncidentSummary, MonitoringRegionSummary, NetworkStatus } from '../../shared/types/domain';
import { formatDateTime } from '../../shared/hooks/formatters';

const CACHE_KEY_DASHBOARD = 'dashboard_summary_v1';
const CACHE_KEY_PRIORITY_INCIDENTS = 'dashboard_priority_incidents_v1';

const NETWORK_PRIORITY_RANK: Record<NetworkStatus, number> = {
  offline: 0,
  warning: 1,
  unknown: 2,
  online: 3,
};

function accentBorderForStatus(status: NetworkStatus): string {
  switch (status) {
    case 'offline':
      return colors.offlineDot;
    case 'warning':
      return colors.warningDot;
    case 'online':
      return colors.onlineDot;
    default:
      return colors.borderStrong;
  }
}

export function DashboardScreen() {
  const router = useRouter();
  const { user, capabilities } = useAuth();
  const { isOnline, pendingCount, conflictCount } = useSync();

  const [summary, setSummary] = useState<MonitoringRegionSummary | null>(null);
  const [priorityIncidents, setPriorityIncidents] = useState<IncidentSummary[]>([]);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const incidentQuery =
          capabilities.roleCode === 'teknisi'
            ? { assigned_to_me: true, per_page: 50 }
            : capabilities.canVerifyIncident
              ? { status: 'pending_verification', per_page: 25 }
              : { per_page: 50 };

        const [sumRes, incRes] = await Promise.all([
          monitoringApi.summaryByRegion(),
          incidentsApi.list(incidentQuery),
        ]);
        setSummary(sumRes);
        setPriorityIncidents(incRes.items);
        setCachedAt(null);

        await Promise.all([
          setCacheEntry(CACHE_KEY_DASHBOARD, sumRes),
          setCacheEntry(CACHE_KEY_PRIORITY_INCIDENTS, incRes.items),
        ]);
      } catch (err) {
        const [cachedSum, cachedInc] = await Promise.all([
          getCacheEntry<MonitoringRegionSummary>(CACHE_KEY_DASHBOARD),
          getCacheEntry<IncidentSummary[]>(CACHE_KEY_PRIORITY_INCIDENTS),
        ]);
        if (cachedSum) {
          setSummary(cachedSum.data);
          setPriorityIncidents(cachedInc?.data ?? []);
          setCachedAt(cachedSum.updatedAt);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat ringkasan monitoring.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [capabilities.roleCode, capabilities.canVerifyIncident],
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  useAppForeground(() => {
    if (isOnline) {
      loadData(true);
    }
  });

  if (loading && !summary) {
    return <LoadingState message="Memuat dashboard monitoring..." />;
  }

  if (errorMsg && !summary) {
    return <ErrorState message={errorMsg} onRetry={() => loadData(false)} />;
  }

  const onlinePct = summary ? computeOnlinePercentage(summary.counts, summary.total_schools) : 0;
  const priorityTitle =
    capabilities.roleCode === 'teknisi'
      ? 'Tugas Aktif Saya'
      : capabilities.canVerifyIncident
        ? 'Antrean Verifikasi Supervisor'
        : 'Incident Terbaru di Scope';

  const activeSortedIncidents = [...priorityIncidents]
    .filter((inc) => inc.incident_status !== 'resolved')
    .sort((a, b) => {
      const rankDiff =
        (NETWORK_PRIORITY_RANK[a.network_status] ?? 9) -
        (NETWORK_PRIORITY_RANK[b.network_status] ?? 9);
      return rankDiff !== 0 ? rankDiff : b.id - a.id;
    });

  const isQueueRole = capabilities.canVerifyIncident;
  const offlineOnlyIncidents = activeSortedIncidents.filter(
    (inc) => inc.network_status === 'offline',
  );
  const warningOnlyIncidents = activeSortedIncidents.filter(
    (inc) => inc.network_status === 'warning',
  );

  const displayedIncidents = isQueueRole
    ? activeSortedIncidents.slice(0, 10)
    : offlineOnlyIncidents.length > 0
      ? offlineOnlyIncidents.slice(0, 10)
      : warningOnlyIncidents.slice(0, 10);

  const otherActiveCount = Math.max(activeSortedIncidents.length - displayedIncidents.length, 0);
  const prioritySubtitle = isQueueRole
    ? `${activeSortedIncidents.length} antrean aktif`
    : offlineOnlyIncidents.length > 0
      ? `${offlineOnlyIncidents.length} sekolah sedang offline${
          otherActiveCount > 0 ? ` • ${otherActiveCount} lainnya di Semua` : ''
        }`
      : warningOnlyIncidents.length > 0
        ? `Tidak ada sekolah offline • ${warningOnlyIncidents.length} sekolah berstatus warning`
        : 'Seluruh sekolah pada tugas Anda saat ini sudah normal';

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => loadData(true)}>
      <OfflineBanner isOnline={isOnline} pendingCount={pendingCount} />

      <View style={styles.heroCard}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <View style={styles.heroBrandRow}>
              <View style={styles.heroLiveDot} />
              <AppText variant="badge" color={colors.navyMutedText} style={styles.heroBrandLabel}>
                NETWORK MONITORING SEKOLAH
              </AppText>
            </View>
            <AppText variant="h2" color={colors.textInverse}>
              Halo, {user?.full_name ?? 'Pengguna'}
            </AppText>
            <AppText variant="caption" color={colors.navyMutedText}>
              {capabilities.displayName} • Scope:{' '}
              {capabilities.isGlobalScope
                ? 'Semua Wilayah DIY'
                : (user?.regions ?? []).map((r) => r.name).join(', ') || 'Regional'}
            </AppText>
          </View>
          <AppButton
            label="Inbox"
            variant="secondary"
            icon="notifications-outline"
            onPress={() => router.push('/notifications')}
            style={styles.inboxBtn}
          />
        </View>
      </View>

      {cachedAt ? (
        <AppText variant="caption" color={colors.amber}>
          Menampilkan snapshot cache lokal ({formatDateTime(cachedAt)})
        </AppText>
      ) : null}

      {summary ? (
        <>
          <FreshnessBanner
            lastCheckedAt={summary.last_checked_at}
            isStale={summary.stale_schools > 0}
          />

          <View style={styles.kpiGrid}>
            <Card style={styles.kpiCard}>
              <View style={styles.kpiTopRow}>
                <AppText variant="captionBold" color={colors.textPrimary} style={styles.flexOne}>
                  Jaringan Offline
                </AppText>
                <View style={[styles.kpiDotHalo, { backgroundColor: colors.offlineBg }]}>
                  <View style={[styles.kpiDotCore, { backgroundColor: colors.offlineDot }]} />
                </View>
              </View>
              <AppText variant="h1" color={colors.offlineDot}>
                {summary.counts.offline}
              </AppText>
              <View style={styles.kpiDivider} />
              <AppText variant="caption" color={colors.textMuted}>
                Dari {summary.total_schools} sekolah
              </AppText>
            </Card>

            <Card style={styles.kpiCard}>
              <View style={styles.kpiTopRow}>
                <AppText variant="captionBold" color={colors.textPrimary} style={styles.flexOne}>
                  Incident Aktif
                </AppText>
                <View style={[styles.kpiDotHalo, { backgroundColor: colors.purpleBg }]}>
                  <View style={[styles.kpiDotCore, { backgroundColor: colors.purpleDot }]} />
                </View>
              </View>
              <AppText variant="h1" color={colors.purpleText}>
                {summary.active_incidents}
              </AppText>
              <View style={styles.kpiDivider} />
              <AppText variant="caption" color={colors.textMuted}>
                Terpisah dari status PRTG
              </AppText>
            </Card>

            <Card style={styles.kpiCard}>
              <View style={styles.kpiTopRow}>
                <AppText variant="captionBold" color={colors.textPrimary} style={styles.flexOne}>
                  Jaringan Online
                </AppText>
                <View style={[styles.kpiDotHalo, { backgroundColor: colors.onlineBg }]}>
                  <View style={[styles.kpiDotCore, { backgroundColor: colors.onlineDot }]} />
                </View>
              </View>
              <AppText variant="h1" color={colors.onlineDot}>
                {summary.counts.online}
              </AppText>
              <View style={styles.kpiDivider} />
              <AppText variant="caption" color={colors.textMuted}>
                {onlinePct}% normal
              </AppText>
            </Card>

            <Card style={styles.kpiCard}>
              <View style={styles.kpiTopRow}>
                <AppText variant="captionBold" color={colors.textPrimary} style={styles.flexOne}>
                  Warning / Unknown
                </AppText>
                <View style={[styles.kpiDotHalo, { backgroundColor: colors.warningBg }]}>
                  <View style={[styles.kpiDotCore, { backgroundColor: colors.warningDot }]} />
                </View>
              </View>
              <AppText variant="h1" color={colors.amber}>
                {summary.counts.warning} / {summary.counts.unknown}
              </AppText>
              <View style={styles.kpiDivider} />
              <AppText variant="caption" color={colors.textMuted}>
                Stale: {summary.stale_schools}
              </AppText>
            </Card>
          </View>
        </>
      ) : null}

      {conflictCount > 0 ? (
        <Card
          style={styles.conflictCard}
          onPress={() => router.push('/offline-queue')}
        >
          <AppText variant="bodyBold" color={colors.offlineText}>
            {conflictCount} Draft Offline Mengalami Konflik
          </AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            Ketuk untuk meninjau & rekonsiliasi tanpa kehilangan catatan lapangan.
          </AppText>
        </Card>
      ) : null}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <AppText variant="h3">{priorityTitle}</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {prioritySubtitle}
          </AppText>
        </View>
        <AppButton
          label="Semua"
          variant="ghost"
          onPress={() => router.push('/(tabs)/incidents')}
        />
      </View>

      {displayedIncidents.length === 0 ? (
        <EmptyState
          icon="checkmark-circle-outline"
          title="Tidak ada sekolah offline saat ini"
          subtitle={
            otherActiveCount > 0
              ? `Masih ada ${otherActiveCount} incident lama yang jaringannya sudah pulih di menu Semua.`
              : 'Tarik ke bawah untuk memperbarui data terbaru dari server.'
          }
        />
      ) : (
        <View style={styles.listStack}>
          {displayedIncidents.map((inc) => (
            <Card
              key={inc.id}
              onPress={() => router.push(`/incidents/${inc.id}`)}
              style={[
                styles.itemCard,
                { borderLeftWidth: 4, borderLeftColor: accentBorderForStatus(inc.network_status) },
              ]}
            >
              <View style={styles.itemTop}>
                <AppText variant="bodyBold" style={styles.flexOne}>
                  {inc.school.name}
                </AppText>
                <AppText variant="captionBold" color={colors.textMuted}>
                  #{inc.id}
                </AppText>
              </View>
              <AppText variant="caption" color={colors.textSecondary}>
                {inc.school.region.name} • {inc.affected_sensor_count} sensor terdampak
              </AppText>
              <View style={styles.badgeRow}>
                <NetworkStatusBadge status={inc.network_status} />
                <IncidentStatusBadge status={inc.incident_status} />
              </View>
            </Card>
          ))}
        </View>
      )}

      {summary && summary.by_region.length > 1 ? (
        <View style={styles.regionSection}>
          <AppText variant="h3">Ringkasan per Wilayah</AppText>
          {summary.by_region.map((bucket) => (
            <Card key={bucket.region.id} style={styles.regionCard}>
              <View style={styles.itemTop}>
                <AppText variant="bodyBold">{bucket.region.name}</AppText>
                <AppText variant="captionBold" color={colors.textSecondary}>
                  {bucket.total_schools} sekolah
                </AppText>
              </View>
              <View style={styles.regionStats}>
                <AppText variant="captionBold" color={colors.onlineText}>
                  Online: {bucket.counts.online}
                </AppText>
                <AppText variant="captionBold" color={colors.offlineText}>
                  Offline: {bucket.counts.offline}
                </AppText>
                <AppText variant="captionBold" color={colors.warningText}>
                  Warn: {bucket.counts.warning}
                </AppText>
                <AppText variant="captionBold" color={colors.purpleText}>
                  Incident: {bucket.active_incidents}
                </AppText>
              </View>
            </Card>
          ))}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.navyDeep,
  },
  heroBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  heroLiveDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.accentGreen,
  },
  heroBrandLabel: {
    letterSpacing: 0.8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  inboxBtn: {
    borderRadius: radius.pill,
    borderColor: 'transparent',
    paddingHorizontal: spacing.md,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  kpiCard: {
    width: '48.5%',
    gap: 6,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  kpiDotHalo: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiDotCore: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
  },
  kpiDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  conflictCard: {
    borderColor: colors.offlineBorder,
    backgroundColor: colors.offlineBg,
    gap: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  sectionTitleWrap: {
    flex: 1,
    gap: 2,
  },
  listStack: {
    gap: spacing.sm,
  },
  itemCard: {
    gap: spacing.xs,
    padding: spacing.md,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 4,
  },
  regionSection: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  regionCard: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  regionStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
});
