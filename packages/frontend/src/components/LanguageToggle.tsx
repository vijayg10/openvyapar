import React from 'react';
import { Input } from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { loadLanguageBundle } from '../i18n/config';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'mr', label: 'मराठी' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'gu', label: 'ગુજરાતી' },
];

export default function LanguageToggle() {
  const { i18n } = useTranslation();

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const lang = e.target.value;
    localStorage.setItem('language', lang);
    await loadLanguageBundle(lang);
    i18n.changeLanguage(lang);
  };

  return (
    <Input
      type="select"
      bsSize="sm"
      value={i18n.language}
      onChange={handleChange}
      className="me-2"
      style={{ width: 'auto', maxWidth: 130 }}
      aria-label="Select language"
    >
      {LANGUAGES.map((lang) => (
        <option key={lang.code} value={lang.code}>{lang.label}</option>
      ))}
    </Input>
  );
}
