import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { notificationsApi } from '../../shared/api/endpoints';
import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../shared/components';
import { colors, radius, spacing } from '../../shared/theme/tokens';
import type { NotificationItem } from '../../shared/types/domain';
import { formatDateTime } from '../../shared/hooks/formatters';

interface NotifPresentation {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
}

const NOTIF_EVENT_MAP: Record<string, NotifPresentation> = {
  'incident.assigned': {
    title: 'Tugas Gangguan Baru',
    description: 'Anda ditugaskan untuk menangani gangguan sekolah ini.',
    icon: 'construct-outline',
    iconBg: colors.infoBg,
    iconColor: colors.accentBlue,
  },
  'incident.auto_assigned': {
    title: 'Tugas Gangguan Baru',
    description: 'Sistem menugaskan Anda untuk menangani gangguan sekolah ini.',
    icon: 'construct-outline',
    iconBg: colors.infoBg,
    iconColor: colors.accentBlue,
  },
  'incident.manual_assign': {
    title: 'Penugasan Gangguan',
    description: 'Supervisor menugaskan Anda pada gangguan sekolah ini.',
    icon: 'person-add-outline',
    iconBg: colors.infoBg,
    iconColor: colors.accentBlue,
  },
  'incident.reassigned': {
    title: 'Pengalihan Tugas',
    description: 'Penanganan gangguan dialihkan kepada Anda.',
    icon: 'swap-horizontal-outline',
    iconBg: colors.infoBg,
    iconColor: colors.accentBlue,
  },
  'incident.manual_reassign': {
    title: 'Pengalihan Tugas',
    description: 'Penanganan gangguan dialihkan kepada Anda.',
    icon: 'swap-horizontal-outline',
    iconBg: colors.infoBg,
    iconColor: colors.accentBlue,
  },
  'incident.unassigned': {
    title: 'Perlu Penugasan Teknisi',
    description: 'Belum ada teknisi yang bertugas. Perlu penugasan manual.',
    icon: 'alert-circle-outline',
    iconBg: colors.warningBg,
    iconColor: colors.amber,
  },
  'incident.pending_verification': {
    title: 'Menunggu Verifikasi',
    description: 'Teknisi mengajukan laporan penyelesaian untuk ditinjau.',
    icon: 'shield-checkmark-outline',
    iconBg: colors.purpleBg,
    iconColor: colors.purpleText,
  },
  'incident.resolution_submitted': {
    title: 'Laporan Penyelesaian Masuk',
    description: 'Laporan perbaikan telah diajukan dan menunggu persetujuan.',
    icon: 'shield-checkmark-outline',
    iconBg: colors.purpleBg,
    iconColor: colors.purpleText,
  },
  'incident.verification_approved': {
    title: 'Laporan Disetujui',
    description: 'Verifikasi disetujui. Menunggu pengecekan stabilitas jaringan PRTG.',
    icon: 'checkmark-circle-outline',
    iconBg: colors.onlineBg,
    iconColor: colors.onlineDot,
  },
  'incident.verification_rejected': {
    title: 'Perlu Tindak Lanjut Ulang',
    description: 'Laporan penyelesaian ditolak supervisor. Silakan periksa catatan.',
    icon: 'close-circle-outline',
    iconBg: colors.offlineBg,
    iconColor: colors.offlineDot,
  },
  'incident.resolved': {
    title: 'Gangguan Selesai',
    description: 'Jaringan sekolah kembali normal dan kasus telah ditutup.',
    icon: 'checkmark-done-circle-outline',
    iconBg: colors.onlineBg,
    iconColor: colors.onlineDot,
  },
};

const DEFAULT_PRESENTATION: NotifPresentation = {
  title: 'Pemberitahuan Sistem',
  description: 'Ada pembaruan status pada laporan gangguan.',
  icon: 'notifications-outline',
  iconBg: colors.surfaceAlt,
  iconColor: colors.navy,
};

const INBOX_WINDOW_HOURS = 48;
const INBOX_WINDOW_MS = INBOX_WINDOW_HOURS * 60 * 60 * 1000;

function isWithinRecentWindow(iso: string | null): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= INBOX_WINDOW_MS;
}

function getNotifPresentation(eventType: string): NotifPresentation {
  return NOTIF_EVENT_MAP[eventType] ?? DEFAULT_PRESENTATION;
}

interface NotifRowProps {
  item: NotificationItem;
  onPress: (incidentId: number | null) => void;
}

const NotifRow = React.memo(function NotifRow({ item, onPress }: NotifRowProps) {
  const handlePress = useCallback(() => onPress(item.incident_id), [onPress, item.incident_id]);
  const meta = getNotifPresentation(item.event_type);

  const targetLabel = item.school_name
    ? item.region_name
      ? `${item.school_name} • ${item.region_name}`
      : item.school_name
    : item.incident_id
      ? `Laporan Gangguan #${item.incident_id}`
      : null;

  return (
    <Card onPress={item.incident_id ? handlePress : undefined} style={styles.card}>
      <View style={styles.rowLayout}>
        <View style={[styles.iconBox, { backgroundColor: meta.iconBg }]}>
          <Ionicons name={meta.icon} size={20} color={meta.iconColor} />
        </View>

        <View style={styles.contentWrap}>
          <View style={styles.titleRow}>
            <AppText variant="bodyBold" color={colors.textPrimary} style={styles.flexOne}>
              {meta.title}
            </AppText>
            {item.incident_id ? (
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            ) : null}
          </View>

          {targetLabel ? (
            <AppText variant="captionBold" color={colors.navy} numberOfLines={1}>
              {targetLabel}
            </AppText>
          ) : null}

          <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>
            {meta.description}
          </AppText>

          <View style={styles.footerRow}>
            <Ionicons name="time-outline" size={12} color={colors.textMuted} />
            <AppText variant="caption" color={colors.textMuted}>
              {formatDateTime(item.created_at)}
            </AppText>
            {item.incident_id ? (
              <AppText variant="caption" color={colors.textMuted}>
                • #{item.incident_id}
              </AppText>
            ) : null}
          </View>
        </View>
      </View>
    </Card>
  );
});

export function NotificationsInboxScreen() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadInbox = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const res = await notificationsApi.list(1, 50);
      setItems(res.items.filter((item) => isWithinRecentWindow(item.created_at)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat inbox notifikasi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInbox(false);
  }, [loadInbox]);

  const handleOpen = useCallback(
    (incidentId: number | null) => {
      if (incidentId) {
        router.push(`/incidents/${incidentId}`);
      }
    },
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: NotificationItem }) => <NotifRow item={item} onPress={handleOpen} />,
    [handleOpen],
  );

  const keyExtractor = useCallback((item: NotificationItem) => String(item.id), []);

  if (loading && items.length === 0) {
    return <LoadingState message="Memuat notifikasi..." />;
  }
  if (errorMsg && items.length === 0) {
    return <ErrorState message={errorMsg} onRetry={() => loadInbox(false)} />;
  }

  return (
    <View style={styles.root}>
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={() => loadInbox(true)}
        ListHeaderComponent={
          items.length > 0 ? (
            <View style={styles.windowHint}>
              <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
              <AppText variant="caption" color={colors.textSecondary}>
                Menampilkan notifikasi {INBOX_WINDOW_HOURS} jam terakhir
              </AppText>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title="Tidak ada notifikasi terbaru"
            subtitle={`Belum ada tugas atau pembaruan gangguan dalam ${INBOX_WINDOW_HOURS} jam terakhir.`}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  windowHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.sm,
    paddingHorizontal: 2,
  },
  card: {
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  rowLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  contentWrap: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  flexOne: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
});
