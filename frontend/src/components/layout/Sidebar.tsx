'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Users, Home, Building2, CreditCard, FileText,
  Wrench, Hammer, BarChart3, Settings, Bell, LogOut, Menu, X,
  Shield, Search, Link2, TrendingDown, Camera, Globe, Cpu, ChevronRight,
  PieChart, Landmark, Eye, MessageSquare, Receipt, Lock,
  Building, TrendingUp, Landmark as Bank, Zap, Calendar, FolderOpen,
  ClipboardCheck, Store, UserCircle, DollarSign, LineChart, Users2,
  Download, Award, ShieldCheck, Target, GitBranch, Mail, CheckSquare,
  Megaphone, FileCheck, BookOpen, Calculator, ReceiptText, TrendingUp as Growth,
  Bot, Banknote, FileSearch, Landmark as Mtd, Brain, Sparkles, Plug, Activity,
} from 'lucide-react';
const ReceiptIcon = Receipt;
const HandshakeIcon = ({ className }: any) => (
  <svg className={className} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth={2} strokeLinecap='round' strokeLinejoin='round'>
    <path d='M20.42 4.58a5.4 5.4 0 0 0-7.65 0l-.77.78-.77-.78a5.4 5.4 0 0 0-7.65 0C1.46 6.7 1.33 10.28 4 13l8 8 8-8c2.67-2.72 2.54-6.3.42-8.42z'/>
  </svg>
);
import { useState, useEffect } from 'react';
import { logout } from '@/lib/api/index';
import { useAuthStore, getRoleRoute } from '@/stores/auth.store';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { Gift, Key, UserPlus } from 'lucide-react';

const NAV_AGENT_GROUPS = [
  { label: 'Workspace', items: [
    { label: 'Dashboard',           href: '/dashboard',             icon: LayoutDashboard },
    { label: 'CRM',                 href: '/dashboard/crm',         icon: Users },
    { label: 'Properties',          href: '/dashboard/properties',  icon: Home },
    { label: 'Tenancies',           href: '/dashboard/tenancies',   icon: Building2 },
    { label: 'Viewings',            href: '/dashboard/viewings',    icon: Calendar },
    { label: 'Offers',              href: '/dashboard/offers',      icon: DollarSign },
    { label: 'Contractors',         href: '/dashboard/contractors', icon: Hammer },
    { label: 'Messages',            href: '/dashboard/messaging',   icon: MessageSquare },
    { label: 'Boosted',             href: '/dashboard/boosted',     icon: Zap },
  ]},
  { label: 'Operations', items: [
    { label: 'Maintenance',         href: '/dashboard/maintenance',  icon: Wrench },
    { label: 'Inspections',         href: '/dashboard/inspections',  icon: ClipboardCheck },
    { label: 'Documents',           href: '/dashboard/documents',    icon: FolderOpen },
    { label: 'Lease Parser',        href: '/dashboard/documents/leases', icon: FileSearch },
    { label: 'Downloads',           href: '/dashboard/downloads',    icon: Download },
    { label: 'Kiki AVM',            href: '/dashboard/kiki/avm',     icon: Zap },
    { label: 'Compliance',          href: '/dashboard/compliance',   icon: Shield },
    { label: 'RRA Compliance',      href: '/dashboard/rra-compliance', icon: ShieldCheck },
    { label: 'Rent Reviews',        href: '/dashboard/rent-reviews',  icon: TrendingUp },
    { label: 'Marketplace',         href: '/dashboard/marketplace',  icon: Store },
    { label: 'Team',                href: '/dashboard/team',         icon: Users2 },
  ]},
  { label: 'Growth', items: [
    { label: 'Lead Flow',           href: '/dashboard/lead-flow',        icon: GitBranch },
    { label: 'Email',               href: '/dashboard/email',            icon: Mail },
    { label: 'Tasks',               href: '/dashboard/tasks',            icon: CheckSquare },
    { label: 'Property Marketing',  href: '/dashboard/marketing',        icon: Megaphone },
    { label: 'Tenancy Conversion',  href: '/dashboard/tenancy-conversion', icon: FileCheck },
    { label: 'Info Sheets',         href: '/dashboard/info-sheets',      icon: BookOpen },
  ]},
  { label: 'Finance', items: [
    { label: 'Wallet',              href: '/dashboard/wallet',            icon: CreditCard },
    { label: 'Receipts',            href: '/dashboard/receipts',          icon: ReceiptIcon },
    { label: 'Contracts',           href: '/dashboard/contracts',         icon: FileText },
    { label: 'Handshakes',          href: '/dashboard/handshake',         icon: HandshakeIcon },
    { label: 'Reports',             href: '/dashboard/reports',           icon: LineChart },
    { label: 'Client Accounting',   href: '/dashboard/accounting',        icon: Calculator },
    { label: 'Commission Tracking', href: '/dashboard/commission',        icon: ReceiptText },
    { label: 'Fee Management',      href: '/dashboard/fees',              icon: DollarSign },
    { label: 'Diaspora FX',         href: '/dashboard/diaspora',          icon: Globe },
    { label: 'Open Banking',        href: '/dashboard/open-banking',      icon: Landmark },
    { label: 'Tenant Passport',     href: '/dashboard/passport',          icon: Award },
    { label: 'Billing & Plan',      href: '/dashboard/billing',           icon: Receipt },
  ]},
  { label: 'Intelligence', items: [
    { label: 'Kiki AI',             href: '/dashboard/kiki',        icon: BarChart3 },
    { label: 'Property Alerts',     href: '/dashboard/alerts',      icon: Bell },
    { label: 'Analytics',           href: '/dashboard/analytics',   icon: PieChart },
    { label: 'AI Search',           href: '/dashboard/search',      icon: Search },
    { label: 'Vision AI',           href: '/dashboard/vision',      icon: Camera },
    { label: 'Arrears AI',          href: '/dashboard/arrears',     icon: TrendingDown },
  ]},
  { label: 'Tools', items: [
    { label: 'Property Valuation',  href: '/dashboard/valuation',   icon: TrendingUp },
    { label: 'Insurance Marketplace', href: '/dashboard/insurance-marketplace', icon: Shield },
    { label: 'Referral Program',    href: '/dashboard/referral-program', icon: Gift },
    { label: 'Tenant Experience',   href: '/dashboard/tenant-experience', icon: UserPlus },
    { label: 'Kiki Chat',           href: '/dashboard/kiki/chat',       icon: Bot },
    { label: 'Rent Collection',     href: '/dashboard/rent-collection', icon: Banknote },
    { label: 'Right to Rent',       href: '/dashboard/right-to-rent',   icon: Shield },
    { label: 'Short Lets',          href: '/dashboard/short-lets',       icon: Home },
    { label: 'Bulk Upload',         href: '/dashboard/bulk-upload', icon: Download },
    { label: 'Website Widget',      href: '/dashboard/widget',      icon: Globe },
  ]},
  { label: 'Compliance & Tax', items: [
    { label: 'Deposit Protection',  href: '/dashboard/deposit-protection', icon: ShieldCheck },
    { label: 'MTD Compliance',      href: '/dashboard/mtd',              icon: Mtd },
    { label: 'Self-Assessment',     href: '/dashboard/mtd/self-assessment', icon: FileText, hidden: true },
    { label: 'Property Income',     href: '/dashboard/mtd/property',     icon: Building, hidden: true },
    { label: 'Tax Losses',          href: '/dashboard/mtd/losses',       icon: TrendingDown, hidden: true },
    { label: 'AI Compliance',       href: '/dashboard/ai-compliance',    icon: Brain },
  ]},
  { label: 'Platform', items: [
    { label: 'Profile',             href: '/dashboard/profile',     icon: UserCircle },
    { label: 'Settings',            href: '/dashboard/settings',    icon: Settings },
    { label: 'Security',            href: '/dashboard/settings/security', icon: Lock },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',          icon: ShieldCheck },
  ]},
];

const NAV_DEVELOPER_GROUPS = [
  { label: 'Development', items: [
    { label: 'Dashboard',          href: '/dashboard',                     icon: LayoutDashboard },
    { label: 'Projects',           href: '/dashboard/developer',           icon: Building },
    { label: 'All Projects',       href: '/dashboard/developer/projects',  icon: Building2 },
    { label: 'Unit Inventory',     href: '/dashboard/developer/units',     icon: Building2 },
    { label: 'Offers',             href: '/dashboard/offers',              icon: DollarSign },
    { label: 'Messages',           href: '/dashboard/messaging',           icon: MessageSquare },
    { label: 'Documents',          href: '/dashboard/documents',           icon: FolderOpen },
  ]},
  { label: 'Analytics', items: [
    { label: 'Kiki AI',            href: '/dashboard/kiki',                icon: BarChart3 },
    { label: 'Reports',            href: '/dashboard/reports',             icon: LineChart },
    { label: 'Investor ROI',       href: '/dashboard/investor',            icon: TrendingUp },
  ]},
  { label: 'Finance', items: [
    { label: 'Wallet',             href: '/dashboard/wallet',              icon: CreditCard },
    { label: 'Billing',            href: '/dashboard/billing',             icon: Receipt },
  ]},
  { label: 'Account', items: [
    { label: 'Profile',            href: '/dashboard/profile',             icon: UserCircle },
    { label: 'Integrations',       href: '/dashboard/integrations', icon: Plug },
    { label: 'Settings',           href: '/dashboard/settings',            icon: Settings },
  ]},
];

const NAV_TENANT_GROUPS = [
  { label: 'My Home', items: [
    { label: 'Dashboard',          href: '/dashboard/tenant',        icon: LayoutDashboard },
    { label: 'My Tenancy',         href: '/dashboard/tenancies',     icon: Building2 },
    { label: 'Rent & Pay',         href: '/dashboard/wallet',        icon: CreditCard },
    { label: 'Maintenance',        href: '/dashboard/maintenance',   icon: Wrench },
    { label: 'Documents',          href: '/dashboard/documents',     icon: FolderOpen },
    { label: 'Contracts',          href: '/dashboard/contracts',     icon: FileText },
    { label: 'Messages',           href: '/dashboard/messaging',     icon: MessageSquare },
    { label: 'Open Banking',       href: '/dashboard/open-banking',  icon: Landmark },
    { label: 'Profile',            href: '/dashboard/profile',       icon: UserCircle },
    { label: 'Security',           href: '/dashboard/settings/security', icon: Lock },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',          icon: ShieldCheck },
  ]},
];

const NAV_LANDLORD_GROUPS = [
  { label: 'Workspace', items: [
    { label: 'Dashboard',          href: '/dashboard/landlord',      icon: LayoutDashboard },
    { label: 'Properties',         href: '/dashboard/properties',    icon: Home },
    { label: 'Tenancies',          href: '/dashboard/tenancies',     icon: Building2 },
    { label: 'Messages',           href: '/dashboard/messaging',     icon: MessageSquare },
    { label: 'Notifications',      href: '/dashboard/notifications', icon: Bell },
  ]},
  { label: 'Finance', items: [
    { label: 'Wallet',             href: '/dashboard/wallet',        icon: CreditCard },
    { label: 'Receipts',           href: '/dashboard/receipts',      icon: ReceiptIcon },
    { label: 'Contracts',          href: '/dashboard/contracts',     icon: FileText },
    { label: 'Rent Collection',    href: '/dashboard/rent-collection', icon: Banknote },
    { label: 'Analytics',          href: '/dashboard/analytics',     icon: PieChart },
    { label: 'Billing & Plan',     href: '/dashboard/billing',       icon: Receipt },
  ]},
  { label: 'Property Care', items: [
    { label: 'Maintenance',        href: '/dashboard/maintenance',   icon: Wrench },
    { label: 'Inspections',        href: '/dashboard/inspections',   icon: ClipboardCheck },
    { label: 'Documents',          href: '/dashboard/documents',     icon: FolderOpen },
    { label: 'Deposit Protection', href: '/dashboard/deposit-protection', icon: ShieldCheck },
  ]},
  { label: 'Intelligence', items: [
    { label: 'Kiki AI',            href: '/dashboard/kiki',          icon: BarChart3 },
    { label: 'Arrears AI',         href: '/dashboard/arrears',       icon: TrendingDown },
    { label: 'Property Alerts',    href: '/dashboard/alerts',        icon: Bell },
  ]},
  { label: 'Compliance & Tax', items: [
    { label: 'MTD Compliance',      href: '/dashboard/mtd',              icon: Mtd },
    { label: 'AI Compliance',       href: '/dashboard/ai-compliance',    icon: Brain },
  ]},
  { label: 'Account', items: [
    { label: 'Profile',            href: '/dashboard/profile',       icon: UserCircle },
    { label: 'Settings',           href: '/dashboard/settings',      icon: Settings },
    { label: 'Security',           href: '/dashboard/settings/security', icon: Lock },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',          icon: ShieldCheck },
  ]},
];

const NAV_BUYER_GROUPS = [
  { label: 'Discover', items: [
    { label: 'Dashboard',          href: '/dashboard/buyer',         icon: LayoutDashboard },
    { label: 'Search Properties',  href: '/search',                  icon: Search },
    { label: 'Buy',                href: '/buy',                     icon: Home },
    { label: 'Saved Searches',     href: '/saved-searches',          icon: BookOpen },
    { label: 'Messages',           href: '/dashboard/messaging',     icon: MessageSquare },
    { label: 'Notifications',      href: '/dashboard/notifications', icon: Bell },
  ]},
  { label: 'Account', items: [
    { label: 'Wallet',             href: '/dashboard/wallet',        icon: CreditCard },
    { label: 'Diaspora FX',        href: '/dashboard/diaspora',      icon: Globe },
    { label: 'Profile',            href: '/dashboard/profile',       icon: UserCircle },
    { label: 'Settings',           href: '/dashboard/settings',      icon: Settings },
    { label: 'Security',           href: '/dashboard/settings/security', icon: Lock },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',          icon: ShieldCheck },
  ]},
];

const NAV_INVESTOR_GROUPS = [
  { label: 'Portfolio', items: [
    { label: 'Dashboard',          href: '/dashboard/investor',      icon: LayoutDashboard },
    { label: 'Analytics',          href: '/dashboard/analytics',     icon: PieChart },
    { label: 'Wallet',             href: '/dashboard/wallet',        icon: CreditCard },
    { label: 'Receipts',           href: '/dashboard/receipts',      icon: ReceiptIcon },
    { label: 'Contracts',          href: '/dashboard/contracts',     icon: FileText },
    { label: 'Billing & Plan',     href: '/dashboard/billing',       icon: Receipt },
    { label: 'Messages',           href: '/dashboard/messaging',     icon: MessageSquare },
    { label: 'Notifications',      href: '/dashboard/notifications', icon: Bell },
  ]},
  { label: 'Intelligence', items: [
    { label: 'Kiki AI',            href: '/dashboard/kiki',          icon: BarChart3 },
    { label: 'Mortgage',           href: '/dashboard/mortgage',      icon: Bank },
    { label: 'Property Alerts',    href: '/dashboard/alerts',        icon: Bell },
    { label: 'Diaspora FX',        href: '/dashboard/diaspora',      icon: Globe },
  ]},
  { label: 'Account', items: [
    { label: 'Profile',            href: '/dashboard/profile',       icon: UserCircle },
    { label: 'Settings',           href: '/dashboard/settings',      icon: Settings },
    { label: 'Security',           href: '/dashboard/settings/security', icon: Lock },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',          icon: ShieldCheck },
  ]},
];

const NAV_CONTRACTOR_GROUPS = [
  { label: 'My Work', items: [
    { label: 'Dashboard',          href: '/dashboard/contractor',    icon: LayoutDashboard },
    { label: 'Jobs',               href: '/dashboard/contractor',    icon: ClipboardCheck },
    { label: 'Marketplace',        href: '/dashboard/contractors/marketplace', icon: Store },
    { label: 'Messages',           href: '/dashboard/messaging',     icon: MessageSquare },
    { label: 'Notifications',      href: '/dashboard/notifications', icon: Bell },
  ]},
  { label: 'Account', items: [
    { label: 'Profile',            href: '/dashboard/profile',       icon: UserCircle },
    { label: 'Wallet',             href: '/dashboard/wallet',        icon: CreditCard },
    { label: 'Settings',           href: '/dashboard/settings',      icon: Settings },
    { label: 'Security',           href: '/dashboard/settings/security', icon: Lock },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',          icon: ShieldCheck },
  ]},
];

const NAV_ADMIN_GROUPS = [
  { label: 'Workspace', items: [
    { label: 'Dashboard',          href: '/dashboard',               icon: LayoutDashboard },
    { label: 'CRM',                href: '/dashboard/crm',           icon: Users },
    { label: 'Properties',         href: '/dashboard/properties',    icon: Home },
    { label: 'Tenancies',          href: '/dashboard/tenancies',     icon: Building2 },
    { label: 'Viewings',           href: '/dashboard/viewings',      icon: Calendar },
    { label: 'Offers',             href: '/dashboard/offers',        icon: DollarSign },
    { label: 'Contractors',        href: '/dashboard/contractors',   icon: Hammer },
    { label: 'Messages',           href: '/dashboard/messaging',     icon: MessageSquare },
    { label: 'Notifications',      href: '/dashboard/notifications', icon: Bell },
  ]},
  { label: 'Operations', items: [
    { label: 'Maintenance',        href: '/dashboard/maintenance',    icon: Wrench },
    { label: 'Inspections',        href: '/dashboard/inspections',    icon: ClipboardCheck },
    { label: 'Documents',          href: '/dashboard/documents',      icon: FolderOpen },
    { label: 'Compliance',         href: '/dashboard/compliance',     icon: Shield },
    { label: 'RRA Compliance',     href: '/dashboard/rra-compliance', icon: ShieldCheck },
    { label: 'AI Compliance',      href: '/dashboard/ai-compliance',  icon: Brain },
    { label: 'Deposit Protection', href: '/dashboard/deposit-protection', icon: ShieldCheck },
    { label: 'Right to Rent',      href: '/dashboard/right-to-rent',  icon: Shield },
    { label: 'Building Safety',    href: '/dashboard/building-safety', icon: Building2 },
    { label: 'Team',               href: '/dashboard/team',           icon: Users2 },
  ]},
  { label: 'Intelligence', items: [
    { label: 'Kiki AI',            href: '/dashboard/kiki',           icon: BarChart3 },
    { label: 'Property Alerts',    href: '/dashboard/alerts',         icon: Bell },
    { label: 'Analytics',          href: '/dashboard/analytics',      icon: PieChart },
    { label: 'AI Search',          href: '/dashboard/search',         icon: Search },
    { label: 'Vision AI',          href: '/dashboard/vision',         icon: Camera },
    { label: 'Arrears AI',         href: '/dashboard/arrears',        icon: TrendingDown },
    { label: 'Investor',           href: '/dashboard/investor',       icon: TrendingUp },
    { label: 'Landlord',           href: '/dashboard/landlord',       icon: Building2 },
    { label: 'Buyer',              href: '/dashboard/buyer',          icon: Search },
    { label: 'Mortgage',           href: '/dashboard/mortgage',       icon: Landmark },
  ]},
  { label: 'Finance', items: [
    { label: 'Wallet',             href: '/dashboard/wallet',            icon: CreditCard },
    { label: 'Receipts',           href: '/dashboard/receipts',          icon: ReceiptIcon },
    { label: 'Contracts',          href: '/dashboard/contracts',         icon: FileText },
    { label: 'Reports',            href: '/dashboard/reports',           icon: LineChart },
    { label: 'Client Accounting',  href: '/dashboard/accounting',        icon: Calculator },
    { label: 'Commission Tracking',href: '/dashboard/commission',        icon: ReceiptText },
    { label: 'Fee Management',     href: '/dashboard/fees',              icon: DollarSign },
    { label: 'Open Banking',       href: '/dashboard/open-banking',      icon: Landmark },
    { label: 'Rent Collection',    href: '/dashboard/rent-collection',   icon: Banknote },
  ]},
  { label: 'Admin Console', items: [
    { label: 'Admin Dashboard',    href: '/dashboard/admin',              icon: LayoutDashboard },
    { label: 'Users',              href: '/dashboard/admin/users',       icon: Users },
    { label: 'Agencies',           href: '/dashboard/admin/agencies',    icon: Building },
    { label: 'All Properties',     href: '/dashboard/admin/properties',  icon: Home },
    { label: 'Moderation',         href: '/dashboard/admin/moderation',  icon: Shield },
    { label: 'Audit Trail',        href: '/dashboard/admin/audit',       icon: FileText },
    { label: 'System Health',      href: '/dashboard/admin/health',      icon: Activity },
    { label: 'Security',           href: '/dashboard/admin/security',    icon: Lock },
    { label: 'Config',             href: '/dashboard/admin/config',      icon: Settings },
    { label: 'Content',            href: '/dashboard/admin/content',     icon: BookOpen },
    { label: 'Platform Billing',   href: '/dashboard/admin/billing',     icon: Receipt },
  ]},
  { label: 'Developer Tools', items: [
    { label: 'Developer Hub',      href: '/dashboard/developer',       icon: Building },
    { label: 'Integrations',       href: '/dashboard/integrations',    icon: Plug },
    { label: 'Boosted Listings',   href: '/dashboard/boosted',         icon: Zap },
    { label: 'Public API',         href: '/dashboard/public-api',      icon: Key },
    { label: 'Blockchain',         href: '/dashboard/blockchain',      icon: Link2 },
    { label: 'IoT Sensors',        href: '/dashboard/iot',             icon: Cpu },
    { label: 'Portal Import',       href: '/dashboard/portal-import',   icon: Download },
    { label: 'Agency Import',       href: '/dashboard/agency-import',    icon: Building },
  ]},
  { label: 'Account', items: [
    { label: 'Profile',            href: '/dashboard/profile',         icon: UserCircle },
    { label: 'Settings',           href: '/dashboard/settings',        icon: Settings },
    { label: 'Privacy & Data',     href: '/dashboard/gdpr',            icon: ShieldCheck },
  ]},
];

const MOBILE_BOTTOM_AGENT = [
  { label: 'Home',       href: '/dashboard',            icon: LayoutDashboard },
  { label: 'Properties', href: '/dashboard/properties', icon: Home },
  { label: 'Search',     href: '/dashboard/search',     icon: Search },
  { label: 'Wallet',     href: '/dashboard/wallet',     icon: CreditCard },
  { label: 'More',       href: '/dashboard/settings',   icon: Settings },
];
const MOBILE_BOTTOM_TENANT = [
  { label: 'Home',     href: '/dashboard/tenant',       icon: LayoutDashboard },
  { label: 'Tenancy',  href: '/dashboard/tenancies',    icon: Building2 },
  { label: 'Pay',      href: '/dashboard/wallet',       icon: CreditCard },
  { label: 'Fix',      href: '/dashboard/maintenance',  icon: Wrench },
  { label: 'Docs',     href: '/dashboard/contracts',    icon: FileText },
];
const MOBILE_BOTTOM_LANDLORD = [
  { label: 'Home',     href: '/dashboard/landlord',     icon: LayoutDashboard },
  { label: 'Tenants',  href: '/dashboard/tenancies',    icon: Building2 },
  { label: 'Rent',     href: '/dashboard/rent-collection', icon: Banknote },
  { label: 'Wallet',   href: '/dashboard/wallet',       icon: CreditCard },
  { label: 'More',     href: '/dashboard/settings',     icon: Settings },
];
const MOBILE_BOTTOM_BUYER = [
  { label: 'Home',     href: '/dashboard/buyer',        icon: LayoutDashboard },
  { label: 'Search',   href: '/search',                 icon: Search },
  { label: 'Buy',      href: '/buy',                    icon: Home },
  { label: 'Saved',    href: '/saved-searches',         icon: BookOpen },
  { label: 'More',     href: '/dashboard/settings',     icon: Settings },
];
const MOBILE_BOTTOM_INVESTOR = [
  { label: 'Home',     href: '/dashboard/investor',     icon: LayoutDashboard },
  { label: 'Analytics',href: '/dashboard/analytics',    icon: PieChart },
  { label: 'Wallet',   href: '/dashboard/wallet',       icon: CreditCard },
  { label: 'Contracts',href: '/dashboard/contracts',    icon: FileText },
  { label: 'More',     href: '/dashboard/settings',     icon: Settings },
];
const MOBILE_BOTTOM_DEVELOPER = [
  { label: 'Home',     href: '/dashboard',              icon: LayoutDashboard },
  { label: 'Projects', href: '/dashboard/developer',    icon: Building },
  { label: 'Units',    href: '/dashboard/developer/units', icon: Building2 },
  { label: 'Offers',   href: '/dashboard/offers',       icon: DollarSign },
  { label: 'More',     href: '/dashboard/settings',     icon: Settings },
];
const MOBILE_BOTTOM_CONTRACTOR = [
  { label: 'Home',     href: '/dashboard/contractor',   icon: LayoutDashboard },
  { label: 'Jobs',     href: '/dashboard/contractor',   icon: ClipboardCheck },
  { label: 'Market',   href: '/dashboard/contractors/marketplace', icon: Store },
  { label: 'Messages', href: '/dashboard/messaging',    icon: MessageSquare },
  { label: 'More',     href: '/dashboard/settings',     icon: Settings },
];

// ── Logo SVG inline for zero network dep ──────────────────────
// Logos exported from @/components/ui/Logos (canonical source)
// Re-export for backward compatibility
export { NRLogoMark, NRLogoFull } from '@/components/ui/Logos';


// ── Sidebar content ────────────────────────────────────────────
function SidebarContent({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const user = useAuthStore(s => s.user);
  const groups = user?.role === 'tenant'     ? NAV_TENANT_GROUPS
    : user?.role === 'developer'             ? NAV_DEVELOPER_GROUPS
    : user?.role === 'landlord'              ? NAV_LANDLORD_GROUPS
    : user?.role === 'buyer'                 ? NAV_BUYER_GROUPS
    : user?.role === 'investor'              ? NAV_INVESTOR_GROUPS
    : user?.role === 'contractor'            ? NAV_CONTRACTOR_GROUPS
    : ['admin','super_admin'].includes(user?.role ?? '') ? NAV_ADMIN_GROUPS
    : NAV_AGENT_GROUPS;
  const home = getRoleRoute(user?.role);

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  const initials = `${user?.firstName?.[0]??''}${user?.lastName?.[0]??''}`.toUpperCase() || '?';

  return (
    <div className="flex flex-col h-full bg-white border-r border-border" style={{ minHeight:'100dvh' }}>
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-[14px] border-b border-surface-muted flex-shrink-0 h-[60px]">
        <Link href={home} onClick={onClose} className="flex items-center">
          <Image src="/logo.svg" alt="NextRoof" width={156} height={34} className="h-[34px] w-auto" />
        </Link>
        {onClose && (
          <button onClick={onClose} className="lg:hidden p-2 -mr-1 text-txt-muted hover:text-txt-secondary rounded-lg hover:bg-surface-subtle" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Agency pill */}
      {user?.agencyName && (
        <div className="mx-3 mt-3 px-3 py-2 rounded-lg bg-gradient-to-r from-slate-50 to-white border border-border flex-shrink-0">
          <p className="text-[11px] font-bold text-txt-secondary truncate uppercase tracking-wide">{user.agencyName}</p>
          <p className="text-[10px] text-txt-faint mt-0.5">{user.regionCode ?? 'Global'} · <span className="capitalize">{user.role?.replace('_',' ')}</span></p>
        </div>
      )}

      {/* Nav groups */}
      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto scrollbar-thin">
        {groups.map(group => (
          <div key={group.label}>
            <p className="sidebar-section-label">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.filter(i => !(i as any).hidden).map((item) => {
                const { label, href, icon: Icon } = item;
                const comingSoon = (item as any).comingSoon;
                const active = isActive(href);
                return (
                  <Link key={href} href={comingSoon ? '#' : href} onClick={(e) => { if (comingSoon) { e.preventDefault(); } else if (onClose) { onClose(); } }} aria-label={label}
                    className={active ? 'sidebar-link-active' : 'sidebar-link'}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span className="flex-1 truncate">{label}</span>
                    {comingSoon ? (
                      <span className="text-[9px] uppercase tracking-wider font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">Soon</span>
                    ) : (
                      active && <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div className="flex-shrink-0 border-t border-surface-muted">
        <div className="px-3 py-2 space-y-0.5">
          <Link href="/dashboard/settings" onClick={onClose} className="sidebar-link">
            <Settings className="w-4 h-4" /><span>Settings</span>
          </Link>
          <button onClick={logout} className="sidebar-link w-full text-left" style={{ color:'rgb(220 38 38)' }}>
            <LogOut className="w-4 h-4" /><span>Sign out</span>
          </button>
        </div>
        <div className="px-3 py-2 border-t border-surface-muted">
          <LocaleSwitcher />
        </div>
        <div className="flex items-center gap-3 mx-3 mb-3 p-2.5 rounded-xl bg-surface-muted border border-border">
          <div className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center text-white text-xs font-bold"
            style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-txt truncate">{user?.firstName} {user?.lastName}</p>
            <p className="text-[10px] text-txt-faint truncate">{user?.email}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Topbar ─────────────────────────────────────────────────────
export function Topbar({ title, subtitle, actions }: { title?: string; subtitle?: string; actions?: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [open]);

  return (
    <>
      <header className="h-[60px] border-b border-border bg-white/95 backdrop-blur-sm flex items-center justify-between px-4 md:px-6 sticky top-0 z-30 flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setOpen(true)}
            className="lg:hidden p-2 -ml-1 text-txt-muted hover:text-txt hover:bg-surface-subtle rounded-xl transition-colors active:scale-95"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="lg:hidden flex-shrink-0">
            <Image src="/logo-mark.svg" alt="NextRoof" width={28} height={28} className="h-[28px] w-auto" />
          </div>
          {(title || subtitle) && (
            <div className="hidden sm:block min-w-0">
              {title && <h1 className="text-[15px] font-semibold text-txt leading-tight truncate">{title}</h1>}
              {subtitle && <p className="text-[11px] text-txt-faint truncate">{subtitle}</p>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          <Link href="/dashboard/notifications" className="relative p-2 text-txt-muted hover:text-txt-secondary hover:bg-surface-subtle rounded-xl transition-colors active:scale-95" aria-label="Notifications">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
          </Link>
        </div>
      </header>

      {/* Mobile slide-out sidebar */}
      <div
        className={`lg:hidden fixed inset-0 z-40 transition-all duration-300 pointer-events-none ${open ? 'pointer-events-auto' : ''}`}
        aria-hidden={!open}
      >
        {/* Backdrop */}
        <div
          className={`absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
          onClick={() => setOpen(false)}
        />
        {/* Panel */}
        <aside
          className={`absolute inset-y-0 left-0 w-[280px] shadow-2xl transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`}
          style={{ willChange: 'transform' }}
        >
          <SidebarContent onClose={() => setOpen(false)} />
        </aside>
      </div>
    </>
  );
}

// ── Mobile Bottom Nav ──────────────────────────────────────────
export function MobileBottomNav() {
  const pathname = usePathname();
  const user = useAuthStore(s => s.user);
  const items = user?.role === 'tenant'     ? MOBILE_BOTTOM_TENANT
    : user?.role === 'landlord'             ? MOBILE_BOTTOM_LANDLORD
    : user?.role === 'buyer'                ? MOBILE_BOTTOM_BUYER
    : user?.role === 'investor'             ? MOBILE_BOTTOM_INVESTOR
    : user?.role === 'developer'            ? MOBILE_BOTTOM_DEVELOPER
    : user?.role === 'contractor'           ? MOBILE_BOTTOM_CONTRACTOR
    : MOBILE_BOTTOM_AGENT;
  const isActive = (href: string) => href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  return (
    <nav className="mobile-bottom-nav lg:hidden no-print" role="navigation" aria-label="Mobile navigation">
      {items.map(({ label, href, icon: Icon }, i) => {
        const active = isActive(href);
        // Center FAB for third item (Search on agent, Pay on tenant)
        if (i === 2) {
          return (
            <Link key={href} href={href} className="mobile-nav-item press-scale" aria-label={label}>
              <div className="mobile-nav-fab">
                <Icon className="w-[20px] h-[20px]" />
              </div>
              <span className="mt-0.5">{label}</span>
            </Link>
          );
        }
        return (
          <Link key={href} href={href} className={`mobile-nav-item press-scale ${active ? 'active' : ''}`} aria-label={label}>
            <div className={`relative flex items-center justify-center w-9 h-8 rounded-xl transition-all ${active ? 'bg-teal-50' : ''}`}>
              <Icon className="w-[18px] h-[18px]" />
              {active && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[rgb(var(--nr-teal))]" />}
            </div>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// ── PWA Banner ─────────────────────────────────────────────────
export function PWAInstallBanner() {
  const [prompt, setPrompt] = useState<any>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const fn = (e: Event) => { e.preventDefault(); setPrompt(e); setTimeout(() => setShow(true), 4000); };
    window.addEventListener('beforeinstallprompt', fn);
    return () => window.removeEventListener('beforeinstallprompt', fn);
  }, []);
  if (!show || !prompt) return null;
  return (
    <div className="pwa-install-banner lg:hidden no-print">
      <div className="flex items-center gap-3">
        <Image src="/logo-mark-white.svg" alt="NextRoof" width={36} height={36} className="h-[36px] w-auto" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">Install NextRoof</p>
          <p className="text-xs text-white/55 mt-0.5">Fast access · Works offline · No app store</p>
        </div>
        <button onClick={() => setShow(false)} className="text-xs text-white/50 px-2 py-1.5 font-medium">Skip</button>
        <button onClick={async () => { prompt.prompt(); const {outcome} = await prompt.userChoice; if(outcome==='accepted') setShow(false); }}
          className="text-xs font-bold px-3 py-2 rounded-lg text-txt" style={{ background:'rgb(20 184 166)' }}>
          Add
        </button>
      </div>
    </div>
  );
}

// ── DashboardShell ─────────────────────────────────────────────
export function DashboardShell({ children, title, subtitle, actions }: {
  children: React.ReactNode; title?: string; subtitle?: string; actions?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-[rgb(var(--surface-subtle))]">
      <a href="#main-content" className="skip-link z-50">Skip to content</a>
      <aside className="hidden lg:flex flex-shrink-0 sticky top-0 h-screen flex-col overflow-hidden"
        style={{ width: 'var(--sidebar-w)' }}>
        <SidebarContent />
      </aside>
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar title={title} subtitle={subtitle} actions={actions} />
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-auto focus:outline-none has-bottom-nav lg:pb-0">
          {children}
        </main>
      </div>
      <MobileBottomNav />
      <PWAInstallBanner />
    </div>
  );
}
