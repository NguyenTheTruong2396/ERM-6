import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { authService, PortalRole } from '../services/authService';

interface RoleGuardProps {
  allowedRoleId: 1 | 2;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoleId }) => {
  const location = useLocation();
  const portal: PortalRole = allowedRoleId === 1 ? 'admin' : 'teacher';
  const token = authService.getToken(portal);
  const user = authService.getCurrentUser(portal);
  const roleId = authService.getRoleId(portal) ?? user?.roleId ?? null;

  if (!token || !roleId || roleId !== allowedRoleId) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};
