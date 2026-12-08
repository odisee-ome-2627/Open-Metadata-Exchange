import { Navigate, useLocation } from 'react-router';
import { newPathForOldRoute } from '@/shared/config/routes';
import { LegacyPages } from './LegacyPages';

export function OldRouteRedirect() {
  const { pathname, search, hash } = useLocation();
  const newPath = newPathForOldRoute(pathname);
  if (!newPath) return <LegacyPages />;
  return <Navigate to={`${newPath}${search}${hash}`} replace />;
}
