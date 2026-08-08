import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PREFIXES = [
  '/login', '/register', '/forgot-password', '/reset-password',
  '/mfa', '/auth/', '/_next/', '/favicon', '/icons/', '/manifest',
  '/offline', '/sw.js', '/browserconfig',
  '/api',
  '/about', '/help', '/pricing', '/careers', '/press', '/partners',
  '/buy', '/rent', '/sell', '/new-homes', '/properties', '/agents',
  '/agencies', '/features', '/integrations',
  '/map', '/compare', '/terms', '/privacy', '/cookies', '/security',
  '/search', '/tools', '/blog', '/contact', '/sitemap', '/w',
  '/portal', '/saved-searches', '/commercial',
  '/logo.svg', '/logo-white.svg',
];

const ROLE_ROUTES: Record<string, string[]> = {
  '/dashboard/contractors/marketplace': ['contractor', 'agent', 'property_manager', 'admin', 'super_admin'],
  '/dashboard/admin':     ['admin', 'super_admin'],
  '/dashboard/billing':   ['admin', 'super_admin', 'agent', 'landlord', 'accountant'],
  '/dashboard/crm':       ['agent', 'admin', 'super_admin'],
  '/dashboard/kiki':      ['agent', 'admin', 'super_admin', 'landlord'],
  '/dashboard/arrears':   ['agent', 'admin', 'super_admin'],
  '/dashboard/vision':    ['agent', 'admin', 'super_admin'],
  '/dashboard/contractors': ['agent', 'property_manager', 'admin', 'super_admin'],
  '/dashboard/tenant-experience': ['agent', 'property_manager', 'admin', 'super_admin'],
  '/dashboard/tenant':    ['tenant'],
  '/dashboard/contractor':['contractor'],
  '/dashboard/landlord':  ['landlord', 'agent', 'property_manager', 'admin', 'super_admin'],
  '/dashboard/buyer':     ['buyer', 'agent', 'property_manager', 'admin', 'super_admin'],
  '/dashboard/investor':  ['investor', 'agent', 'property_manager', 'admin', 'super_admin'],
  '/dashboard/developer': ['developer', 'agent', 'property_manager', 'admin', 'super_admin'],
};

const ROLE_HOMES: Record<string, string> = {
  agent: '/dashboard', property_manager: '/dashboard', admin: '/dashboard', super_admin: '/dashboard',
  landlord: '/dashboard/landlord', tenant: '/dashboard/tenant', buyer: '/dashboard/buyer',
  investor: '/dashboard/investor', developer: '/dashboard/developer', contractor: '/dashboard/contractor',
};

function isPublic(pathname: string): boolean {
  if (pathname === '/') return true;
  return PUBLIC_PREFIXES.some(p => pathname.startsWith(p));
}

function decodeJwt(token: string): Record<string, any> | null {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(b64.length + (4 - b64.length % 4) % 4, '=');
    return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
  } catch { return null; }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const authHeader = request.headers.get('authorization') ??
                     request.headers.get('x-nr-token') ??
                     request.cookies.get('nextroof_access')?.value;
  const token = authHeader?.replace('Bearer ', '');
  const hasRefreshCookie = request.cookies.has('nextroof_refresh');

  if (!token && !hasRefreshCookie) {
    const url = new URL('/login', request.url);
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  if (token) {
    const payload = decodeJwt(token);
    if (payload && !(payload.exp && payload.exp * 1000 < Date.now())) {
      for (const [route, roles] of Object.entries(ROLE_ROUTES)) {
        if (pathname === route || pathname.startsWith(route + '/')) {
          if (!roles.includes(payload.role)) {
            const home = ROLE_HOMES[payload.role] ?? '/dashboard';
            return NextResponse.redirect(new URL(home, request.url));
          }
          break; // first matching rule allowed this role
        }
      }
      const res = NextResponse.next();
      res.headers.set('x-user-id',   payload.sub ?? '');
      res.headers.set('x-user-role', payload.role ?? '');
      res.headers.set('x-agency-id', payload.agencyId ?? '');
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|icons|manifest\\.json|sw\\.js|offline\\.html).*)'],
};
