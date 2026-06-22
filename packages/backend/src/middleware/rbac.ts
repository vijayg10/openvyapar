import { Request, Response, NextFunction } from 'express';

/**
 * Role hierarchy from highest to lowest privilege.
 * A higher-ranked role implicitly has all the permissions of lower roles.
 */
const ROLE_HIERARCHY: readonly string[] = ['owner', 'manager', 'cashier'];

/**
 * Expand a set of allowed roles to include all roles with equal or higher privilege.
 *
 * Example: expandRoles(['manager']) => ['owner', 'manager']
 * because owner is above manager in the hierarchy.
 */
function expandRoles(roles: string[]): string[] {
  // Find the lowest-privilege role in the input set (highest index in hierarchy)
  let lowestIndex = -1;
  for (const role of roles) {
    const idx = ROLE_HIERARCHY.indexOf(role);
    if (idx > lowestIndex) {
      lowestIndex = idx;
    }
  }

  if (lowestIndex === -1) {
    // None of the roles are in the hierarchy; return as-is
    return roles;
  }

  // All roles from index 0 up to and including lowestIndex are allowed
  return ROLE_HIERARCHY.slice(0, lowestIndex + 1) as string[];
}

/**
 * Factory that returns middleware restricting access to the specified roles.
 * Role hierarchy is applied: if 'manager' is required, 'owner' also passes.
 *
 * Usage: router.post('/products', requireRole('manager'), handler);
 */
export function requireRole(...roles: string[]) {
  const allowed = new Set(expandRoles(roles));

  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user?.role || !allowed.has(user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      });
    }
    next();
  };
}
