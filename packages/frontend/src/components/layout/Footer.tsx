import React from 'react';
import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-top text-center py-2 text-muted small" style={{ backgroundColor: '#F9FAFB' }}>
      {t('appName')} &copy; {new Date().getFullYear()}
    </footer>
  );
}
