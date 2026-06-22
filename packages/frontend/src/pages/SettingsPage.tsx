import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  CardHeader,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Spinner,
  Alert,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Link } from 'react-router-dom';

interface SettingsData {
  business: {
    name: string;
    address: string;
    phone: string;
    email: string;
    gstin: string;
    state_code: string;
  };
  invoice: {
    prefix: string;
    footer_text: string | null;
    show_logo: boolean;
  };
  pos: {
    tax_inclusive_pricing: boolean;
    max_discount_percent: number;
    max_refund_amount: number;
    default_low_stock_threshold: number;
  };
  locale: {
    language: string;
    currency: string;
    currency_symbol: string;
  };
  offline: {
    offline_enabled: boolean;
    offline_max_duration_hours: number;
    offline_max_discount_percent: number;
    offline_catalog_sync_interval_minutes: number;
  };
  storage: {
    image_storage_type: string;
  };
  language: {
    default_language: string;
  };
}

const emptySettings: SettingsData = {
  business: { name: '', address: '', phone: '', email: '', gstin: '', state_code: '' },
  invoice: { prefix: '', footer_text: null, show_logo: false },
  pos: { tax_inclusive_pricing: false, max_discount_percent: 100, max_refund_amount: 10000, default_low_stock_threshold: 10 },
  locale: { language: 'en', currency: 'INR', currency_symbol: '₹' },
  offline: { offline_enabled: false, offline_max_duration_hours: 48, offline_max_discount_percent: 10, offline_catalog_sync_interval_minutes: 15 },
  storage: { image_storage_type: 'local' },
  language: { default_language: 'en' },
};

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'gu', label: 'Gujarati (ગુજરાતી)' },
];

export default function SettingsPage() {
  const { t } = useTranslation();
  const { t: tc } = useTranslation('common');
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';

  const [settings, setSettings] = useState<SettingsData>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: SettingsData }>('/api/settings');
      setSettings({ ...emptySettings, ...res.data });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api('/api/settings', { method: 'PUT', body: JSON.stringify(settings) });
      setSuccess('Settings saved successfully');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{tc('common.loading')}</p>
      </Container>
    );
  }

  return (
    <Container className="py-3">
      <h2 className="mb-4">{t('nav.settings')}</h2>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      <Form onSubmit={handleSubmit}>
        <Row>
          <Col md={6}>
            <Card className="mb-3">
              <CardHeader>Business Information</CardHeader>
              <CardBody>
                <FormGroup>
                  <Label>Business Name</Label>
                  <Input
                    type="text"
                    value={settings.business.name}
                    onChange={(e) => setSettings((s) => ({ ...s, business: { ...s.business, name: e.target.value } }))}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Address</Label>
                  <Input
                    type="textarea"
                    value={settings.business.address}
                    onChange={(e) => setSettings((s) => ({ ...s, business: { ...s.business, address: e.target.value } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>GSTIN</Label>
                  <Input
                    type="text"
                    value={settings.business.gstin}
                    onChange={(e) => setSettings((s) => ({ ...s, business: { ...s.business, gstin: e.target.value } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>State Code</Label>
                  <Input
                    type="text"
                    value={settings.business.state_code}
                    onChange={(e) => setSettings((s) => ({ ...s, business: { ...s.business, state_code: e.target.value } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Phone</Label>
                  <Input
                    type="text"
                    value={settings.business.phone}
                    onChange={(e) => setSettings((s) => ({ ...s, business: { ...s.business, phone: e.target.value } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={settings.business.email}
                    onChange={(e) => setSettings((s) => ({ ...s, business: { ...s.business, email: e.target.value } }))}
                  />
                </FormGroup>
              </CardBody>
            </Card>

            <Card className="mb-3">
              <CardHeader>Invoice Settings</CardHeader>
              <CardBody>
                <FormGroup>
                  <Label>Invoice Prefix</Label>
                  <Input
                    type="text"
                    value={settings.invoice.prefix}
                    onChange={(e) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, prefix: e.target.value } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Receipt Footer</Label>
                  <Input
                    type="textarea"
                    value={settings.invoice.footer_text ?? ''}
                    onChange={(e) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, footer_text: e.target.value || null } }))}
                    rows={3}
                  />
                </FormGroup>
                <FormGroup check className="mb-3">
                  <Input
                    type="checkbox"
                    checked={settings.invoice.show_logo}
                    onChange={(e) => setSettings((s) => ({ ...s, invoice: { ...s.invoice, show_logo: e.target.checked } }))}
                  />
                  <Label check>Show Logo on Invoice</Label>
                </FormGroup>
              </CardBody>
            </Card>
          </Col>

          <Col md={6}>
            <Card className="mb-3">
              <CardHeader>POS Settings</CardHeader>
              <CardBody>
                <FormGroup check className="mb-3">
                  <Input
                    type="checkbox"
                    checked={settings.pos.tax_inclusive_pricing}
                    onChange={(e) => setSettings((s) => ({ ...s, pos: { ...s.pos, tax_inclusive_pricing: e.target.checked } }))}
                  />
                  <Label check>Tax Inclusive Pricing</Label>
                </FormGroup>
                <FormGroup>
                  <Label>Max Discount % (requires manager approval above this)</Label>
                  <Input
                    type="number"
                    value={settings.pos.max_discount_percent}
                    onChange={(e) => setSettings((s) => ({ ...s, pos: { ...s.pos, max_discount_percent: Number(e.target.value) } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Max Refund Amount (requires manager approval above this)</Label>
                  <Input
                    type="number"
                    value={settings.pos.max_refund_amount}
                    onChange={(e) => setSettings((s) => ({ ...s, pos: { ...s.pos, max_refund_amount: Number(e.target.value) } }))}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Default Low Stock Threshold</Label>
                  <Input
                    type="number"
                    value={settings.pos.default_low_stock_threshold}
                    onChange={(e) => setSettings((s) => ({ ...s, pos: { ...s.pos, default_low_stock_threshold: Number(e.target.value) } }))}
                  />
                </FormGroup>
              </CardBody>
            </Card>

            {isOwner && (
              <>
                <Card className="mb-3">
                  <CardHeader>{tc('offline.offlineMode')}</CardHeader>
                  <CardBody>
                    <FormGroup check className="mb-3">
                      <Input
                        type="checkbox"
                        checked={settings.offline.offline_enabled}
                        onChange={(e) => setSettings((s) => ({ ...s, offline: { ...s.offline, offline_enabled: e.target.checked } }))}
                      />
                      <Label check>{tc('offline.enableOffline')}</Label>
                    </FormGroup>
                    {settings.offline.offline_enabled && (
                      <>
                        <FormGroup>
                          <Label>{tc('offline.maxDuration')}</Label>
                          <Input
                            type="number"
                            value={settings.offline.offline_max_duration_hours}
                            onChange={(e) => setSettings((s) => ({ ...s, offline: { ...s.offline, offline_max_duration_hours: Number(e.target.value) } }))}
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>{tc('offline.maxDiscount')}</Label>
                          <Input
                            type="number"
                            value={settings.offline.offline_max_discount_percent}
                            onChange={(e) => setSettings((s) => ({ ...s, offline: { ...s.offline, offline_max_discount_percent: Number(e.target.value) } }))}
                          />
                        </FormGroup>
                        <FormGroup>
                          <Label>{tc('offline.catalogSyncInterval')}</Label>
                          <Input
                            type="number"
                            value={settings.offline.offline_catalog_sync_interval_minutes}
                            onChange={(e) => setSettings((s) => ({ ...s, offline: { ...s.offline, offline_catalog_sync_interval_minutes: Number(e.target.value) } }))}
                          />
                        </FormGroup>
                      </>
                    )}
                  </CardBody>
                </Card>

                <Card className="mb-3">
                  <CardHeader>{tc('cloudStorage.settings')}</CardHeader>
                  <CardBody>
                    <FormGroup>
                      <Label>{tc('cloudStorage.storageType')}</Label>
                      <Input
                        type="select"
                        value={settings.storage.image_storage_type}
                        onChange={(e) => setSettings((s) => ({ ...s, storage: { ...s.storage, image_storage_type: e.target.value } }))}
                      >
                        <option value="local">{tc('cloudStorage.local')}</option>
                        <option value="cloud">{tc('cloudStorage.cloud')}</option>
                      </Input>
                    </FormGroup>
                  </CardBody>
                </Card>

                <Card className="mb-3">
                  <CardHeader>{tc('language.settings')}</CardHeader>
                  <CardBody>
                    <FormGroup>
                      <Label>{tc('language.tenantDefault')}</Label>
                      <Input
                        type="select"
                        value={settings.language.default_language}
                        onChange={(e) => setSettings((s) => ({ ...s, language: { ...s.language, default_language: e.target.value } }))}
                      >
                        {LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>{lang.label}</option>
                        ))}
                      </Input>
                    </FormGroup>
                  </CardBody>
                </Card>

                <Card className="mb-3">
                  <CardHeader>Advanced Settings</CardHeader>
                  <CardBody>
                    <div className="d-flex flex-column gap-2">
                      <Link to="/settings/printer" className="btn btn-outline-secondary btn-sm">
                        {tc('printer.settings')}
                      </Link>
                      <Link to="/settings/payment-gateway" className="btn btn-outline-secondary btn-sm">
                        {tc('payments.gatewaySettings')}
                      </Link>
                    </div>
                  </CardBody>
                </Card>
              </>
            )}
          </Col>
        </Row>

        <Button color="primary" type="submit" disabled={saving}>
          {saving ? <Spinner size="sm" /> : tc('common.save')}
        </Button>
      </Form>
    </Container>
  );
}
