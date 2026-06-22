import { Request, Response, NextFunction } from 'express';

/**
 * Branch-level access control middleware.
 * Validates that the authenticated user has access to the requested branch_id.
 * - Owners: access to all branches (branchId can be any branch or 'all')
 * - Managers/Cashiers: access only to their assigned branch
 *
 * Sets req.branchId from: body.branch_id > query.branch_id > user's assigned branch.
 */
export function branchAccess(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user;
  if (!user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
  }

  // Determine requested branch_id from body, query, or params
  const requestedBranchId =
    req.body?.branch_id ||
    req.query?.branch_id ||
    req.params?.branchId ||
    user.branchId;

  // Owners can access any branch
  if (user.role === 'owner') {
    (req as any).branchId = requestedBranchId || 'all';
    return next();
  }

  // Non-owners must have an assigned branch
  if (!user.branchId) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'No branch assigned to user' },
    });
  }

  // If a specific branch was requested, ensure it matches the user's assigned branch
  if (requestedBranchId && requestedBranchId !== 'all' && requestedBranchId !== user.branchId) {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Access denied to the requested branch' },
    });
  }

  (req as any).branchId = user.branchId;
  next();
}
