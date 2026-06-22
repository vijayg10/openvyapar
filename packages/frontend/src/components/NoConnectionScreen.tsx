import React from 'react';
import { Container, Button } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWifi } from '@fortawesome/free-solid-svg-icons';
import { useOffline } from '../context/OfflineContext';

/**
 * Full-screen "No Connection" message displayed when the browser is offline
 * and offline mode is disabled for the tenant.
 * When offline mode IS enabled, users can continue working with cached data,
 * so this screen is not shown.
 */
export default function NoConnectionScreen() {
  const { t } = useTranslation();
  const { isOnline, offlineEnabled } = useOffline();

  // Only show when offline AND offline mode is disabled
  if (isOnline || offlineEnabled) {
    return null;
  }

  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{ zIndex: 9999, backgroundColor: 'rgba(255, 255, 255, 0.97)' }}
    >
      <Container className="text-center" style={{ maxWidth: 400 }}>
        <div className="mb-4">
          <FontAwesomeIcon icon={faWifi} size="4x" className="text-muted" style={{ opacity: 0.4 }} />
        </div>
        <h3 className="mb-3">{t('offline.noConnection')}</h3>
        <p className="text-muted mb-4">{t('offline.noConnectionMessage')}</p>
        <Button color="primary" onClick={handleRetry}>
          {t('offline.online')}
        </Button>
      </Container>
    </div>
  );
}
