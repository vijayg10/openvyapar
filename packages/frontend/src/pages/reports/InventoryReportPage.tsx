import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  Table,
  Spinner,
  Alert,
  Badge,
} from 'reactstrap';
import { useTranslation } from 'react-i18next';
import { api } from '../../services/api';
import ExportButton from '../../components/reports/ExportButton';

interface InventoryRow {
  product_name: string;
  sku: string;
  stock_quantity: number;
  low_stock_threshold: number;
  stock_value: number;
}

interface InventoryReportData {
  items: InventoryRow[];
  total_stock_value: number;
  total_items: number;
  low_stock_count: number;
}

export default function InventoryReportPage() {
  const { t } = useTranslation('reports');
  const { t: tc } = useTranslation('common');

  const [data, setData] = useState<InventoryReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ success: boolean; data: InventoryReportData }>('/api/reports/inventory');
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <Container fluid className="py-3">
      <Row className="mb-3 align-items-center">
        <Col><h2>{t('inventoryReport')}</h2></Col>
        <Col xs="auto">
          <ExportButton endpoint="/api/reports/inventory/export" />
        </Col>
      </Row>

      {error && <Alert color="danger">{error}</Alert>}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
          <p>{tc('common.loading')}</p>
        </div>
      ) : data ? (
        <>
          <Row className="mb-4">
            <Col xs={12} sm={4} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">Total Items</div>
                  <div className="fs-4 fw-bold">{data.total_items}</div>
                </CardBody>
              </Card>
            </Col>
            <Col xs={12} sm={4} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">Stock Value</div>
                  <div className="fs-4 fw-bold">{data.total_stock_value.toFixed(2)}</div>
                </CardBody>
              </Card>
            </Col>
            <Col xs={12} sm={4} className="mb-2">
              <Card>
                <CardBody className="text-center">
                  <div className="text-muted small">Low Stock Items</div>
                  <div className="fs-4 fw-bold text-danger">{data.low_stock_count}</div>
                </CardBody>
              </Card>
            </Col>
          </Row>

          <Card>
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th className="text-end">Stock</th>
                  <th className="text-end">Threshold</th>
                  <th className="text-end">Value</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item, i) => (
                  <tr key={i}>
                    <td>{item.product_name}</td>
                    <td>{item.sku}</td>
                    <td className="text-end">
                      {item.stock_quantity <= item.low_stock_threshold ? (
                        <Badge color="danger">{item.stock_quantity}</Badge>
                      ) : (
                        <Badge color="success">{item.stock_quantity}</Badge>
                      )}
                    </td>
                    <td className="text-end">{item.low_stock_threshold}</td>
                    <td className="text-end">{item.stock_value.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      ) : null}
    </Container>
  );
}
