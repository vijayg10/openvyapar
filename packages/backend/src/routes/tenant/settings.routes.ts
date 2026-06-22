import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../../config/database';
import { tenantAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { tenantMiddleware } from '../../middleware/tenant';

const router = Router();

router.use(tenantAuth, tenantMiddleware);

router.get('/', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const tenant = await db
      .selectFrom('tenants')
      .selectAll()
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow();

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;

    res.json({
      success: true,
      data: {
        business: {
          name: tenant.business_name,
          address: tenant.address,
          phone: tenant.phone,
          email: tenant.email,
          gstin: tenant.gstin,
          state_code: tenant.state_code,
        },
        invoice: {
          prefix: (settings.invoice_prefix as string) ?? '',
          footer_text: (settings.footer_text as string) ?? null,
          show_logo: (settings.show_logo as boolean) ?? false,
        },
        pos: {
          tax_inclusive_pricing: (settings.tax_inclusive_pricing as boolean) ?? false,
          max_discount_percent: (settings.max_discount_percent as number) ?? 100,
          max_refund_amount: (settings.max_refund_amount as number) ?? 10000,
          default_low_stock_threshold: (settings.default_low_stock_threshold as number) ?? 10,
        },
        locale: {
          language: (settings.language as string) ?? 'en',
          currency: (settings.currency as string) ?? 'INR',
          currency_symbol: (settings.currency_symbol as string) ?? '₹',
        },
        offline: {
          offline_enabled: (settings.offline_enabled as boolean) ?? false,
          offline_max_duration_hours: (settings.offline_max_duration_hours as number) ?? 48,
          offline_max_discount_percent: (settings.offline_max_discount_percent as number) ?? 10,
          offline_catalog_sync_interval_minutes: (settings.offline_catalog_sync_interval_minutes as number) ?? 15,
        },
        storage: {
          image_storage_type: (settings.image_storage_type as string) ?? 'local',
        },
        language: {
          default_language: (settings.default_language as string) ?? 'en',
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/', requireRole('owner'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = (req as any).tenantId;
    const tenant = await db
      .selectFrom('tenants')
      .selectAll()
      .where('id', '=', tenantId)
      .executeTakeFirstOrThrow();

    const currentSettings = (tenant.settings ?? {}) as Record<string, unknown>;
    const body = req.body;

    const updates: Record<string, unknown> = { updated_at: new Date() };

    if (body.business) {
      if (body.business.name) updates.business_name = body.business.name;
      if (body.business.address !== undefined) updates.address = body.business.address;
      if (body.business.phone !== undefined) updates.phone = body.business.phone;
      if (body.business.email !== undefined) updates.email = body.business.email;
      if (body.business.gstin) updates.gstin = body.business.gstin;
      if (body.business.state_code) updates.state_code = body.business.state_code;
    }

    const newSettings = { ...currentSettings };
    if (body.invoice) Object.assign(newSettings, {
      invoice_prefix: body.invoice.prefix ?? currentSettings.invoice_prefix,
      footer_text: body.invoice.footer_text ?? currentSettings.footer_text,
      show_logo: body.invoice.show_logo ?? currentSettings.show_logo,
    });
    if (body.pos) Object.assign(newSettings, {
      tax_inclusive_pricing: body.pos.tax_inclusive_pricing ?? currentSettings.tax_inclusive_pricing,
      max_discount_percent: body.pos.max_discount_percent ?? currentSettings.max_discount_percent,
      max_refund_amount: body.pos.max_refund_amount ?? currentSettings.max_refund_amount,
      default_low_stock_threshold: body.pos.default_low_stock_threshold ?? currentSettings.default_low_stock_threshold,
    });
    if (body.locale) Object.assign(newSettings, {
      language: body.locale.language ?? currentSettings.language,
      currency: body.locale.currency ?? currentSettings.currency,
      currency_symbol: body.locale.currency_symbol ?? currentSettings.currency_symbol,
    });
    // Phase 2 settings
    if (body.offline) Object.assign(newSettings, {
      offline_enabled: body.offline.offline_enabled ?? currentSettings.offline_enabled,
      offline_max_duration_hours: body.offline.offline_max_duration_hours ?? currentSettings.offline_max_duration_hours,
      offline_max_discount_percent: body.offline.offline_max_discount_percent ?? currentSettings.offline_max_discount_percent,
      offline_catalog_sync_interval_minutes: body.offline.offline_catalog_sync_interval_minutes ?? currentSettings.offline_catalog_sync_interval_minutes,
    });
    if (body.storage) Object.assign(newSettings, {
      image_storage_type: body.storage.image_storage_type ?? currentSettings.image_storage_type,
    });
    if (body.language) Object.assign(newSettings, {
      default_language: body.language.default_language ?? currentSettings.default_language,
    });

    updates.settings = JSON.stringify(newSettings);

    await db.updateTable('tenants').set(updates).where('id', '=', tenantId).execute();

    res.json({ success: true, data: { message: 'Settings updated successfully', updated_at: new Date().toISOString() } });
  } catch (err) {
    next(err);
  }
});

export default router;
