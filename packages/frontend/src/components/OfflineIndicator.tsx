import React from 'react';
import { Badge } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWifi, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useOffline } from '../context/OfflineContext';

/**
 * Badge showing Online (green) / Offline (red) status.
 * Displays pending sync count when > 0.
 */
export default function OfflineIndicator() {
  const { t } = useTranslation();
  const { isOnline, pendingSyncCount, isSyncing } = useOffline();

  if (isSyncing) {
    return (
      <Badge color="warning" pill className="d-inline-flex align-items-center gap-1 px-2 py-1">
        <FontAwesomeIcon icon={faWifi} spin />
        <span className="small">{t('offline.syncing')}</span>
      </Badge>
    );
  }

  if (isOnline) {
    return (
      <span className="d-inline-flex align-items-center gap-1">
        <Badge color="success" pill className="d-inline-flex align-items-center gap-1 px-2 py-1">
          <FontAwesomeIcon icon={faWifi} />
          <span className="small">{t('offline.online')}</span>
        </Badge>
        {pendingSyncCount > 0 && (
          <Badge color="warning" pill className="px-2 py-1">
            <span className="small">{t('offline.pendingSync', { count: pendingSyncCount })}</span>
          </Badge>
        )}
      </span>
    );
  }

  return (
    <span className="d-inline-flex align-items-center gap-1">
      <Badge color="danger" pill className="d-inline-flex align-items-center gap-1 px-2 py-1">
        <FontAwesomeIcon icon={faExclamationTriangle} />
        <span className="small">{t('offline.offline')}</span>
      </Badge>
      {pendingSyncCount > 0 && (
        <Badge color="warning" pill className="px-2 py-1">
          <span className="small">{t('offline.pendingSync', { count: pendingSyncCount })}</span>
        </Badge>
      )}
    </span>
  );
}
