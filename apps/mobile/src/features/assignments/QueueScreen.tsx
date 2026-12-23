import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { incidentsApi } from '../../shared/api/endpoints';
import { OfflineQueueScreen } from '../offline-sync/OfflineQueueScreen';
import {
  AppButton,
  AppText,
  Card,
  EmptyState,
  ErrorState,
  IncidentStatusBadge,
  LoadingState,
  NetworkStatusBadge,
  ScreenContainer,
} from '../../shared/components';
import { colors, spacing } from '../../shared/theme/tokens';
import type { IncidentSummary, TechnicianWorkloadItem } from '../../shared/types/domain';
import { formatDateTime } from '../../shared/hooks/formatters';

/**
 * Tab Queue adaptif per role (3 role Proposal Skripsi Tabel 3.1):
 * - Teknisi -> Offline Draft & Sync Queue
 * - Supervisor -> Verifikasi (`pending_verification`), Recheck PRTG (`awaiting_recovery`),
 *                 Antrean Penugasan (`unassigned`), dan beban aktif tim teknisi
 */
export function QueueScreen() {
  const { capabilities } = useAuth();

  if (capabilities.canUseOfflineDrafts) {
    return <OfflineQueueScreen />;
  }

  return <SupervisorOperationsQueue />;
}

function SupervisorOperationsQueue() {
  const router = useRouter();
  const { capabilities } = useAuth();

  const [pendingVerif, setPendingVerif] = useState<IncidentSummary[]>([]);
  const [awaitingRecovery, setAwaitingRecovery] = useState<IncidentSummary[]>([]);
  const [unassignedItems, setUnassignedItems] = useState<IncidentSummary[]>([]);
  const [techs, setTechs] = useState<TechnicianWorkloadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadQueue = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const [verifRes, recRes, unassignedRes, techRes] = await Promise.all([
          incidentsApi.list({ status: 'pending_verification', per_page: 50 }),
          incidentsApi.list({ status: 'awaiting_recovery', per_page: 50 }),
          capabilities.canManageAssignment
            ? incidentsApi.list({ status: 'unassigned', per_page: 50 })
            : Promise.resolve({ items: [] as IncidentSummary[] }),
          capabilities.canManageAssignment
            ? incidentsApi.listTechnicians()
            : Promise.resolve({ items: [] as TechnicianWorkloadItem[] }),
        ]);
        setPendingVerif(verifRes.items);
        setAwaitingRecovery(recRes.items);
        setUnassignedItems(unassignedRes.items);
        setTechs(techRes.items);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat antrean operasional.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [capabilities.canManageAssignment],
  );

  useEffect(() => {
    loadQueue(false);
  }, [loadQueue]);

  if (loading && pendingVerif.length === 0 && unassignedItems.length === 0 && techs.length === 0) {
    return <LoadingState message="Memuat antrean verifikasi & penugasan..." />;
  }
  if (errorMsg && pendingVerif.length === 0 && unassignedItems.length === 0 && techs.length === 0) {
    return <ErrorState message={errorMsg} onRetry={() => loadQueue(false)} />;
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => loadQueue(true)}>
      <AppText variant="h2">Menunggu Verifikasi ({pendingVerif.length})</AppText>
      {pendingVerif.length === 0 ? (
        <EmptyState
          icon="shield-checkmark-outline"
          title="Antrean verifikasi kosong"
          subtitle="Semua laporan penyelesaian teknisi telah ditinjau."
        />
      ) : (
        pendingVerif.map((inc) => (
          <Card
            key={inc.id}
            onPress={() => router.push(`/incidents/${inc.id}`)}
            style={styles.card}
          >
            <AppText variant="bodyBold">{inc.school.name}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {inc.school.region.name} • Diajukan: {formatDateTime(inc.submitted_at)}
            </AppText>
            <View style={styles.badgeRow}>
              <NetworkStatusBadge status={inc.network_status} />
              <IncidentStatusBadge status={inc.incident_status} />
            </View>
          </Card>
        ))
      )}

      <AppText variant="h2" style={styles.sectionTop}>
        Menunggu Recheck PRTG ({awaitingRecovery.length})
      </AppText>
      {awaitingRecovery.length === 0 ? (
        <AppText variant="caption" color={colors.textMuted}>
          Tidak ada incident dalam tahap awaiting_recovery.
        </AppText>
      ) : (
        awaitingRecovery.map((inc) => (
          <Card
            key={inc.id}
            onPress={() => router.push(`/incidents/${inc.id}`)}
            style={styles.card}
          >
            <AppText variant="bodyBold">{inc.school.name}</AppText>
            <AppText variant="caption" color={colors.warningText}>
              Streak stabil saat ini: {inc.recovery_stable_streak}
            </AppText>
            <View style={styles.badgeRow}>
              <NetworkStatusBadge status={inc.network_status} />
              <IncidentStatusBadge status={inc.incident_status} />
            </View>
          </Card>
        ))
      )}

      <AppText variant="h2" style={styles.sectionTop}>
        Belum Ditugaskan ({unassignedItems.length})
      </AppText>
      {unassignedItems.length === 0 ? (
        <AppText variant="caption" color={colors.textMuted}>
          Seluruh gangguan di wilayah Anda sudah memiliki teknisi.
        </AppText>
      ) : (
        unassignedItems.map((inc) => (
          <Card key={inc.id} style={styles.card}>
            <AppText variant="bodyBold">{inc.school.name}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {inc.school.region.name} • Terdeteksi: {formatDateTime(inc.detected_at)}
            </AppText>
            <View style={styles.badgeRow}>
              <NetworkStatusBadge status={inc.network_status} />
              <IncidentStatusBadge status={inc.incident_status} />
            </View>
            <AppButton
              label="Tugaskan Teknisi"
              icon="person-add"
              onPress={() =>
                router.push({
                  pathname: `/incidents/${inc.id}/assign` as never,
                  params: { regionId: String(inc.school.region.id) },
                })
              }
            />
          </Card>
        ))
      )}

      <AppText variant="h2" style={styles.sectionTop}>
        Beban Aktif Tim Teknisi ({techs.length})
      </AppText>
      {techs.length === 0 ? (
        <AppText variant="caption" color={colors.textMuted}>
          Belum ada teknisi terdaftar pada wilayah Anda.
        </AppText>
      ) : (
        techs.map((t) => (
          <Card key={t.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <AppText variant="bodyBold">{t.full_name}</AppText>
              <AppText
                variant="captionBold"
                color={t.is_on_duty ? colors.onlineText : colors.textMuted}
              >
                {t.is_on_duty ? 'ON DUTY' : 'OFF DUTY'}
              </AppText>
            </View>
            <AppText variant="caption" color={colors.textSecondary}>
              Incident aktif: {t.active_workload} • Wilayah:{' '}
              {t.regions.map((r) => r.name).join(', ')}
            </AppText>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    padding: spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 4,
  },
  sectionTop: {
    marginTop: spacing.sm,
  },
});
