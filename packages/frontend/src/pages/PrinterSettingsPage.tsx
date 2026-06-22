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
  Badge,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import {
  getPrinterConfig,
  savePrinterConfig,
  getConnectedPrinters,
  getAgentStatus,
  printReceipt,
  type PrinterConfig,
  type PrinterInfo,
  type AgentStatus,
} from '../services/printer.service';

export default function PrinterSettingsPage() {
  const { t } = useTranslation();

  const [config, setConfig] = useState<PrinterConfig>(getPrinterConfig);
  const [agentStatus, setAgentStatus] = useState<AgentStatus | null>(null);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [testPrinting, setTestPrinting] = useState(false);

  const checkAgent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const status = await getAgentStatus();
      setAgentStatus(status);
      const detected = await getConnectedPrinters();
      setPrinters(detected);
    } catch (err: any) {
      setAgentStatus(null);
      setPrinters([]);
      setError(err.message || 'Failed to connect to print agent');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAgent();
  }, [checkAgent]);

  const handleChange = (field: keyof PrinterConfig, value: string | boolean | number) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    savePrinterConfig(config);
    setSuccess('Printer settings saved successfully.');
    setTimeout(() => setSuccess(''), 3000);
    // Re-check with new config
    checkAgent();
  };

  const handleTestPrint = async () => {
    setTestPrinting(true);
    setError('');
    setSuccess('');
    try {
      const result = await printReceipt({
        store_name: 'Test Store',
        store_address: '123 Test Street, Test City',
        gstin: '29TESTGSTIN1Z5',
        invoice_number: 'TEST-001',
        date: new Date().toLocaleString(),
        cashier: 'Test Cashier',
        items: [
          { name: 'Test Item 1', quantity: 2, unit_price: 100.0, total: 200.0 },
          { name: 'Test Item 2', quantity: 1, unit_price: 50.0, total: 50.0 },
        ],
        subtotal: 250.0,
        taxes: [
          { label: 'CGST', rate: 9, amount: 22.5 },
          { label: 'SGST', rate: 9, amount: 22.5 },
        ],
        total: 295.0,
        payments: [{ method: 'cash', amount: 295.0 }],
        footer_text: 'This is a test print',
        barcode: 'TEST-001',
      });

      if (result.success) {
        setSuccess(`Test print sent successfully. Job ID: ${result.jobId}`);
      } else {
        setError(result.error || 'Test print failed');
      }
    } catch (err: any) {
      setError(err.message || 'Test print failed');
    } finally {
      setTestPrinting(false);
    }
  };

  return (
    <Container className="py-4">
      <h3 className="mb-4">{t('nav.printerSettings', 'Printer Settings')}</h3>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      <Row>
        <Col md={8}>
          <Card className="mb-4">
            <CardHeader>
              <strong>Print Agent Status</strong>
              {loading && <Spinner size="sm" className="ms-2" />}
            </CardHeader>
            <CardBody>
              {agentStatus ? (
                <div>
                  <p>
                    Status:{' '}
                    <Badge color="success">{agentStatus.status}</Badge>
                  </p>
                  <p>Version: {agentStatus.version}</p>
                  <p>
                    Mode:{' '}
                    {agentStatus.virtualMode ? (
                      <Badge color="warning">Virtual</Badge>
                    ) : (
                      <Badge color="info">Hardware</Badge>
                    )}
                  </p>
                  <p>
                    Queue: {agentStatus.queue.queued} queued, {agentStatus.queue.printing} printing,{' '}
                    {agentStatus.queue.completed} completed, {agentStatus.queue.failed} failed
                  </p>
                </div>
              ) : (
                <Alert color="warning" className="mb-0">
                  Print agent is not running. Start it on port 8899 to enable thermal printing.
                </Alert>
              )}
              <Button color="secondary" size="sm" onClick={checkAgent} disabled={loading}>
                Refresh Status
              </Button>
            </CardBody>
          </Card>

          <Card className="mb-4">
            <CardHeader>
              <strong>Printer Configuration</strong>
            </CardHeader>
            <CardBody>
              <Form>
                <FormGroup>
                  <Label for="connectionType">Connection Type</Label>
                  <Input
                    type="select"
                    id="connectionType"
                    value={config.connectionType}
                    onChange={(e) => handleChange('connectionType', e.target.value)}
                  >
                    <option value="usb">USB</option>
                    <option value="network">Network</option>
                  </Input>
                </FormGroup>

                {config.connectionType === 'network' && (
                  <Row>
                    <Col md={8}>
                      <FormGroup>
                        <Label for="networkIp">Network IP Address</Label>
                        <Input
                          type="text"
                          id="networkIp"
                          placeholder="192.168.1.100"
                          value={config.networkIp}
                          onChange={(e) => handleChange('networkIp', e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={4}>
                      <FormGroup>
                        <Label for="networkPort">Port</Label>
                        <Input
                          type="number"
                          id="networkPort"
                          value={config.networkPort}
                          onChange={(e) =>
                            handleChange('networkPort', parseInt(e.target.value, 10) || 9100)
                          }
                        />
                      </FormGroup>
                    </Col>
                  </Row>
                )}

                <FormGroup>
                  <Label for="paperWidth">Paper Width</Label>
                  <Input
                    type="select"
                    id="paperWidth"
                    value={config.paperWidth}
                    onChange={(e) => handleChange('paperWidth', e.target.value)}
                  >
                    <option value="58mm">58mm (32 characters)</option>
                    <option value="80mm">80mm (48 characters)</option>
                  </Input>
                </FormGroup>

                <FormGroup check className="mb-3">
                  <Label check>
                    <Input
                      type="checkbox"
                      checked={config.autoPrint}
                      onChange={(e) => handleChange('autoPrint', e.target.checked)}
                    />{' '}
                    Auto-print receipts after sale completion
                  </Label>
                </FormGroup>

                <div className="d-flex gap-2">
                  <Button color="primary" onClick={handleSave}>
                    Save Settings
                  </Button>
                  <Button
                    color="info"
                    onClick={handleTestPrint}
                    disabled={testPrinting || !agentStatus}
                  >
                    {testPrinting ? (
                      <>
                        <Spinner size="sm" className="me-1" /> Printing...
                      </>
                    ) : (
                      'Test Print'
                    )}
                  </Button>
                </div>
              </Form>
            </CardBody>
          </Card>
        </Col>

        <Col md={4}>
          <Card>
            <CardHeader>
              <strong>Detected Printers</strong>
            </CardHeader>
            <CardBody>
              {printers.length === 0 ? (
                <p className="text-muted mb-0">No printers detected.</p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {printers.map((p, i) => (
                    <li key={i} className="mb-2">
                      <Badge color={p.type === 'usb' ? 'primary' : 'secondary'} className="me-2">
                        {p.type.toUpperCase()}
                      </Badge>
                      {p.name}
                      {p.address && (
                        <small className="d-block text-muted ms-4">{p.address}</small>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
