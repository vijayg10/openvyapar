import { Router, Request, Response, NextFunction } from 'express';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';
import {
  getDashboard,
  getSalesReport,
  getProductReport,
  getTaxReport,
  getInventoryReport,
  getCashierReport,
} from '../../services/report.service';
import { generateCsv, ColumnDefinition } from '../../services/export.service';

const router = Router();

import { branchAccess } from '../../middleware/branch-access';

router.use(tenantAuth, tenantMiddleware, branchAccess);

// GET /api/reports/dashboard — manager+
router.get('/dashboard', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const result = await getDashboard(tenantId, branchId);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/sales — manager+
router.get('/sales', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const from = req.query.from as string;
    const to = req.query.to as string;

    if (!from || !to) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
      });
    }

    const branchId = (req as any).branchId;
    const result = await getSalesReport(tenantId, {
      from,
      to,
      cashier_id: req.query.cashier_id as string | undefined,
      group_by: req.query.group_by as 'day' | 'week' | 'month' | undefined,
    }, branchId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/products — manager+
router.get('/products', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const from = req.query.from as string;
    const to = req.query.to as string;

    if (!from || !to) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
      });
    }

    const branchId = (req as any).branchId;
    const result = await getProductReport(tenantId, {
      from,
      to,
      category_id: req.query.category_id as string | undefined,
    }, branchId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/tax — owner+
router.get('/tax', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const from = req.query.from as string;
    const to = req.query.to as string;

    if (!from || !to) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
      });
    }

    const branchId = (req as any).branchId;
    const result = await getTaxReport(tenantId, { from, to }, branchId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/inventory — manager+
router.get('/inventory', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const branchId = (req as any).branchId;
    const result = await getInventoryReport(tenantId, branchId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/cashier — manager+
router.get('/cashier', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const from = req.query.from as string;
    const to = req.query.to as string;

    if (!from || !to) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
      });
    }

    const branchId = (req as any).branchId;
    const result = await getCashierReport(tenantId, {
      from,
      to,
      cashier_id: req.query.cashier_id as string | undefined,
    }, branchId);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/export/:type — manager+
router.get('/export/:type', requireRole('manager'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const type = req.params.type;
    const from = req.query.from as string;
    const to = req.query.to as string;

    let data: Record<string, unknown>[] = [];
    let columns: ColumnDefinition[] = [];
    let filename = '';

    switch (type) {
      case 'sales': {
        if (!from || !to) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
          });
        }
        const report = await getSalesReport(tenantId, { from, to });
        data = report.data as any;
        columns = [
          { key: 'period', header: 'Period' },
          { key: 'transactions', header: 'Transactions' },
          { key: 'total_sales', header: 'Total Sales' },
          { key: 'total_discount', header: 'Total Discount' },
          { key: 'total_tax', header: 'Total Tax' },
          { key: 'avg_ticket', header: 'Avg Ticket' },
        ];
        filename = `sales-report-${from}-${to}.csv`;
        break;
      }

      case 'products': {
        if (!from || !to) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
          });
        }
        const report = await getProductReport(tenantId, { from, to });
        data = report.data as any;
        columns = [
          { key: 'product_name', header: 'Product' },
          { key: 'sku', header: 'SKU' },
          { key: 'category', header: 'Category' },
          { key: 'total_quantity', header: 'Qty Sold' },
          { key: 'total_revenue', header: 'Revenue' },
          { key: 'total_discount', header: 'Discount' },
          { key: 'transaction_count', header: 'Transactions' },
        ];
        filename = `product-report-${from}-${to}.csv`;
        break;
      }

      case 'tax': {
        if (!from || !to) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
          });
        }
        const report = await getTaxReport(tenantId, { from, to });
        data = report.hsn_summary as any;
        columns = [
          { key: 'hsn_code', header: 'HSN Code' },
          { key: 'total_quantity', header: 'Quantity' },
          { key: 'taxable_value', header: 'Taxable Value' },
          { key: 'cgst', header: 'CGST' },
          { key: 'sgst', header: 'SGST' },
          { key: 'igst', header: 'IGST' },
          { key: 'total_tax', header: 'Total Tax' },
        ];
        filename = `tax-report-${from}-${to}.csv`;
        break;
      }

      case 'inventory': {
        const report = await getInventoryReport(tenantId);
        data = report.data as any;
        columns = [
          { key: 'product_name', header: 'Product' },
          { key: 'sku', header: 'SKU' },
          { key: 'category', header: 'Category' },
          { key: 'variant_name', header: 'Variant' },
          { key: 'quantity', header: 'Stock' },
          { key: 'cost_price', header: 'Cost Price' },
          { key: 'selling_price', header: 'Selling Price' },
          { key: 'cost_value', header: 'Cost Value' },
          { key: 'retail_value', header: 'Retail Value' },
        ];
        filename = 'inventory-report.csv';
        break;
      }

      case 'cashier': {
        if (!from || !to) {
          return res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'from and to query parameters are required' },
          });
        }
        const report = await getCashierReport(tenantId, { from, to });
        data = report.data as any;
        columns = [
          { key: 'cashier_name', header: 'Cashier' },
          { key: 'total_transactions', header: 'Transactions' },
          { key: 'total_sales', header: 'Total Sales' },
          { key: 'avg_ticket', header: 'Avg Ticket' },
          { key: 'total_discount', header: 'Total Discount' },
        ];
        filename = `cashier-report-${from}-${to}.csv`;
        break;
      }

      default:
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_REPORT_TYPE', message: `Unknown report type: ${type}` },
        });
    }

    const csv = generateCsv(data, columns);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
