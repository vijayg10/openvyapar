import React, { useState } from 'react';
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

export default function ProfilePage() {
  const { t } = useTranslation('users');
  const { t: tc } = useTranslation('common');
  const { user } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name }),
      });
      setSuccess('Profile updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setSuccess('Password changed');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="py-3">
      <h2 className="mb-4">Profile</h2>

      {error && <Alert color="danger">{error}</Alert>}
      {success && <Alert color="success">{success}</Alert>}

      <Row>
        <Col md={6}>
          <Card className="mb-3">
            <CardHeader>Profile Information</CardHeader>
            <CardBody>
              <Form onSubmit={handleUpdateProfile}>
                <FormGroup>
                  <Label>{t('name')}</Label>
                  <Input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>{t('phone')}</Label>
                  <Input type="text" value={user?.phone ?? ''} disabled />
                </FormGroup>
                <FormGroup>
                  <Label>{t('role')}</Label>
                  <Input type="text" value={user?.role ?? ''} disabled />
                </FormGroup>
                <Button color="primary" type="submit" disabled={saving}>
                  {saving ? <Spinner size="sm" /> : tc('common.save')}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col md={6}>
          <Card className="mb-3">
            <CardHeader>{t('password')}</CardHeader>
            <CardBody>
              <Form onSubmit={handleChangePassword}>
                <FormGroup>
                  <Label>Current {t('password')}</Label>
                  <Input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>New {t('password')}</Label>
                  <Input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Confirm {t('password')}</Label>
                  <Input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </FormGroup>
                <Button color="warning" type="submit" disabled={saving}>
                  {saving ? <Spinner size="sm" /> : 'Change Password'}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
