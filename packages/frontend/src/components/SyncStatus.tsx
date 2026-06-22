import React from 'react';
import { Card, CardBody, Button, Progress, Spinner } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSync, faCheck, faExclamationCircle } from '@fortawesome/free-solid-svg-icons';
import { useOffline } from '../context/OfflineContext';

/**
 * Show sync progress: last sync time, pending count, and manual sync button.
 * Intended for use in the dashboard or settings pages.
 */
export default function SyncStatus() {
  const { t } = useTranslation();
  const { isOnline, pendingSyncCount, lastSyncAt, isSyncing, offlineEnabled, triggerSync } = useOffline();

  if (!offlineEnabled) {
    return null;
  }

  const formatLastSync = (iso: string | null): string => {
    if (!iso) return '--';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <Card className="mb-3">
      <CardBody>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h6 className="mb-0">{t('offline.offlineMode')}</h6>
          <Button
            color="primary"
            size="sm"
            disabled={!isOnline || isSyncing}
            onClick={() => triggerSync()}
          >
            {isSyncing ? (
              <>
                <Spinner size="sm" className="me-1" />
                {t('offline.syncing')}
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faSync} className="me-1" />
                Sync Now
              </>
            )}
          </Button>
        </div>

        {isSyncing && (
          <Progress animated color="primary" value={100} className="mb-2" style={{ height: 4 }} />
        )}

        <div className="d-flex flex-wrap gap-3 small text-muted">
          <div>
            <FontAwesomeIcon
              icon={isOnline ? faCheck : faExclamationCircle}
              className={isOnline ? 'text-success me-1' : 'text-danger me-1'}
            />
            {isOnline ? t('offline.online') : t('offline.offline')}
          </div>
          <div>
            Last sync: {formatLastSync(lastSyncAt)}
          </div>
          {pendingSyncCount > 0 && (
            <div className="text-warning">
              {t('offline.pendingSync', { count: pendingSyncCount })}
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
