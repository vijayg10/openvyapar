import React, { useState, type FormEvent } from 'react';
import {
  Container,
  Card,
  CardBody,
  CardTitle,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Row,
  Col,
  Alert,
  Spinner,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

export default function TenantFormPage() {
  const { t } = useTranslation('admin');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [businessName, setBusinessName] = useState('');
  const [gstin, setGstin] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api('/api/admin/tenants', {
        method: 'POST',
        body: JSON.stringify({
          business_name: businessName,
          gstin: gstin || null,
          state_code: stateCode,
          address: address || null,
          phone: phone || null,
          email: email || null,
          owner: {
            name: ownerName,
            email: ownerEmail,
            phone: ownerPhone,
            password: ownerPassword,
          },
        }),
      });
      navigate('/tenants');
    } catch {
      setError('Failed to create tenant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container>
      <Button color="link" className="mb-3 p-0" onClick={() => navigate('/tenants')}>
        {tc('common.back')}
      </Button>
      <h2 className="mb-4">{t('tenants.create')}</h2>

      {error && <Alert color="danger">{error}</Alert>}

      <Form onSubmit={handleSubmit}>
        <Card className="mb-4">
          <CardBody>
            <CardTitle tag="h5">{t('tenants.businessName')}</CardTitle>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('tenants.businessName')}</Label>
                  <Input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t('tenants.gstin')}</Label>
                  <Input value={gstin} onChange={(e) => setGstin(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t('tenants.stateCode')}</Label>
                  <Input
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('tenants.address')}</Label>
                  <Input
                    type="textarea"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{tc('common.search')}</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" />
                </FormGroup>
              </Col>
              <Col md={3}>
                <FormGroup>
                  <Label>{t('users.email')}</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </FormGroup>
              </Col>
            </Row>
          </CardBody>
        </Card>

        <Card className="mb-4">
          <CardBody>
            <CardTitle tag="h5">{t('tenants.owner')}</CardTitle>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('users.name')}</Label>
                  <Input
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>{t('users.email')}</Label>
                  <Input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <FormGroup>
                  <Label>Phone</Label>
                  <Input
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    required
                  />
                </FormGroup>
              </Col>
              <Col md={6}>
                <FormGroup>
                  <Label>{tc('login.password')}</Label>
                  <Input
                    type="password"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    required
                    minLength={8}
                  />
                </FormGroup>
              </Col>
            </Row>
          </CardBody>
        </Card>

        <div className="d-flex gap-2">
          <Button color="primary" type="submit" disabled={loading}>
            {loading ? <Spinner size="sm" /> : tc('common.save')}
          </Button>
          <Button color="secondary" onClick={() => navigate('/tenants')}>
            {tc('common.cancel')}
          </Button>
        </div>
      </Form>
    </Container>
  );
}
