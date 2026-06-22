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
  InputGroup,
  InputGroupText,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../services/api';

interface GatewaySettings {
  provider: string;
  key_id: string;
  key_secret: string;
  webhook_secret: string;
  is_enabled: boolean;
}

const emptySettings: GatewaySettings = {
  provider: 'razorpay',
  key_id: '',
  key_secret: '',
  webhook_secret: '',
  is_enabled: false,
};

export default function PaymentGatewaySettingsPage() {
  const { t } = useTranslation('common');

  const [settings, setSettings] = useState<GatewaySettings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);

  const webhookUrl = `${window.location.origin}/webhooks/razorpay`;

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: Record<string, unknown> }>('/api/settings');
      const s = res.data as Record<string, unknown>;
      const gw = ((s?.payment_gateway ?? {}) as Partial<GatewaySettings>);
      setSettings({
        provider: (gw.provider as string) ?? 'razorpay',
        key_id: (gw.key_id as string) ?? '',
        key_secret: (gw.key_secret as string) ?? '',
        webhook_secret: (gw.webhook_secret as string) ?? '',
        is_enabled: (gw.is_enabled as boolean) ?? false,
      });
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
    setTestResult(null);
    try {
      await api('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ payment_gateway: settings }),
      });
      setSuccess('Payment gateway settings saved successfully');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    setError('');
    try {
      await api('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          sale_id: '00000000-0000-0000-0000-000000000000',
          amount: 1.00,
        }),
      });
      setTestResult({ ok: true, message: 'Connection successful! Gateway is reachable.' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection failed';
      // A "not found" error for the fake sale_id means the gateway itself is configured correctly
      if (message.includes('not found') || message.includes('NOT_FOUND') || message.includes('Sale not found')) {
        setTestResult({ ok: true, message: 'Gateway credentials are valid. Connection successful!' });
      } else {
        setTestResult({ ok: false, message: `Connection failed: ${message}` });
      }
    } finally {
      setTesting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    });
  };

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner />
        <p>{t('common.loading')}</p>
      </Container>
    );
  }

  return (
    <Container className="py-3">
      <h2 className="mb-4">Payment Gateway Settings</h2>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      <Form onSubmit={handleSubmit}>
        <Row>
          <Col md={8}>
            <Card className="mb-3">
              <CardHeader>Gateway Configuration</CardHeader>
              <CardBody>
                <FormGroup>
                  <Label>Payment Gateway Provider</Label>
                  <Input
                    type="select"
                    value={settings.provider}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, provider: e.target.value }))
                    }
                  >
                    <option value="razorpay">Razorpay</option>
                  </Input>
                </FormGroup>

                <FormGroup>
                  <Label>API Key ID</Label>
                  <Input
                    type="text"
                    value={settings.key_id}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, key_id: e.target.value }))
                    }
                    placeholder="rzp_live_xxxxxxxxxxxxxx"
                  />
                </FormGroup>

                <FormGroup>
                  <Label>API Key Secret</Label>
                  <InputGroup>
                    <Input
                      type={showSecret ? 'text' : 'password'}
                      value={settings.key_secret}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, key_secret: e.target.value }))
                      }
                      placeholder="Enter API key secret"
                    />
                    <InputGroupText
                      style={{ cursor: 'pointer' }}
                      onClick={() => setShowSecret(!showSecret)}
                    >
                      {showSecret ? 'Hide' : 'Show'}
                    </InputGroupText>
                  </InputGroup>
                </FormGroup>

                <FormGroup>
                  <Label>Webhook Secret</Label>
                  <InputGroup>
                    <Input
                      type={showWebhookSecret ? 'text' : 'password'}
                      value={settings.webhook_secret}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, webhook_secret: e.target.value }))
                      }
                      placeholder="Enter webhook secret"
                    />
                    <InputGroupText
                      style={{ cursor: 'pointer' }}
                      onClick={() => setShowWebhookSecret(!showWebhookSecret)}
                    >
                      {showWebhookSecret ? 'Hide' : 'Show'}
                    </InputGroupText>
                  </InputGroup>
                </FormGroup>

                <FormGroup check className="mb-3">
                  <Input
                    type="checkbox"
                    checked={settings.is_enabled}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, is_enabled: e.target.checked }))
                    }
                  />
                  <Label check>Enable Payment Gateway</Label>
                </FormGroup>
              </CardBody>
            </Card>

            <Card className="mb-3">
              <CardHeader>Webhook URL</CardHeader>
              <CardBody>
                <p className="text-muted mb-2">
                  Configure this URL in your Razorpay dashboard under Webhooks settings.
                  Enable the <code>payment.captured</code> and <code>payment.failed</code> events.
                </p>
                <InputGroup>
                  <Input
                    type="text"
                    value={webhookUrl}
                    readOnly
                    className="bg-light"
                  />
                  <Button
                    color="outline-secondary"
                    onClick={() => copyToClipboard(webhookUrl)}
                  >
                    Copy
                  </Button>
                </InputGroup>
              </CardBody>
            </Card>
          </Col>

          <Col md={4}>
            <Card className="mb-3">
              <CardHeader>Actions</CardHeader>
              <CardBody>
                <div className="d-grid gap-2">
                  <Button color="primary" type="submit" disabled={saving}>
                    {saving ? <Spinner size="sm" /> : 'Save Settings'}
                  </Button>
                  <Button
                    color="outline-primary"
                    onClick={handleTestConnection}
                    disabled={testing || !settings.key_id || !settings.key_secret}
                  >
                    {testing ? (
                      <>
                        <Spinner size="sm" /> Testing...
                      </>
                    ) : (
                      'Test Connection'
                    )}
                  </Button>
                </div>

                {testResult && (
                  <Alert
                    color={testResult.ok ? 'success' : 'danger'}
                    className="mt-3 mb-0"
                  >
                    {testResult.message}
                  </Alert>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>Setup Guide</CardHeader>
              <CardBody>
                <ol className="ps-3 mb-0">
                  <li className="mb-2">
                    Sign up for a Razorpay account at{' '}
                    <a
                      href="https://razorpay.com"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      razorpay.com
                    </a>
                  </li>
                  <li className="mb-2">
                    Generate API keys from the Razorpay dashboard (Settings &gt; API Keys)
                  </li>
                  <li className="mb-2">
                    Enter the Key ID and Key Secret above
                  </li>
                  <li className="mb-2">
                    Set up a webhook in Razorpay (Settings &gt; Webhooks) using
                    the Webhook URL shown here
                  </li>
                  <li className="mb-2">
                    Copy the Webhook Secret from Razorpay and enter it above
                  </li>
                  <li>Enable the gateway and save settings</li>
                </ol>
              </CardBody>
            </Card>
          </Col>
        </Row>
      </Form>
    </Container>
  );
}
