// ============================================================
// NextRoof — Subscription & Dunning Entities
// Real Stripe subscription management, proration, dunning
// ============================================================
import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

// ── 1. Platform Subscriptions ─────────────────────────────
@Entity({ schema: 'billing', name: 'subscriptions' })
@Index(['agencyId'], { unique: true })
@Index(['stripeSubscriptionId'])
@Index(['status'])
export class Subscription {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() agencyId: string;
  @Column({ nullable: true }) userId: string;  // admin who created

  // Stripe IDs
  @Column({ nullable: true }) stripeCustomerId: string;
  @Column({ nullable: true }) stripeSubscriptionId: string;
  @Column({ nullable: true }) stripePriceId: string;

  // Plan
  @Column({ length: 20 }) plan: string;        // 'starter' | 'growth' | 'professional' | 'enterprise'
  @Column({ length: 10 }) billing: string;      // 'monthly' | 'annual'
  @Column({ length: 5 }) regionCode: string;
  @Column({ length: 3 }) currency: string;

  // Pricing
  @Column({ type: 'decimal', precision: 12, scale: 2 }) basePrice: number;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) discount: number;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) finalPrice: number;

  // Status & lifecycle
  @Column({ length: 20, default: 'active' }) status: string;  // 'trialing' | 'active' | 'past_due' | 'paused' | 'cancelled'
  @Column({ nullable: true }) currentPeriodStart: Date;
  @Column({ nullable: true }) currentPeriodEnd: Date;
  @Column({ nullable: true }) trialEndsAt: Date;
  @Column({ nullable: true }) cancelledAt: Date;
  @Column({ nullable: true }) cancelReason: string;
  @Column({ default: false }) cancelAtPeriodEnd: boolean;

  // Usage
  @Column({ type: 'int', default: 0 }) currentUnits: number;
  @Column({ type: 'int', default: 0 }) currentUsers: number;

  // Add-ons
  @Column({ type: 'jsonb', default: '[]' }) addOns: string[];

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 2. Invoices ───────────────────────────────────────────
@Entity({ schema: 'billing', name: 'invoices' })
@Index(['agencyId'])
@Index(['stripeInvoiceId'])
@Index(['status'])
export class Invoice {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() agencyId: string;
  @Column() subscriptionId: string;

  // Stripe
  @Column({ nullable: true }) stripeInvoiceId: string;
  @Column({ nullable: true }) stripePaymentIntentId: string;

  // Invoice details
  @Column({ length: 30, default: 'subscription' }) type: string;  // 'subscription' | 'overage' | 'one_time' | 'proration' | 'upgrade' | 'downgrade'
  @Column({ length: 30 }) status: string;  // 'draft' | 'open' | 'paid' | 'void' | 'uncollectible'

  // Amounts
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: number;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) tax: number;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) total: number;
  @Column({ length: 3 }) currency: string;

  // Period
  @Column({ type: 'date' }) periodStart: Date;
  @Column({ type: 'date' }) periodEnd: Date;

  // Breakdown
  @Column({ type: 'jsonb', default: '[]' }) lineItems: {
    description: string;
    amount: number;
    quantity: number;
    unitPrice: number;
  }[];

  // Payment
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) dueDate: Date;
  @Column({ nullable: true, type: 'text' }) invoiceUrl: string;
  @Column({ nullable: true, type: 'text' }) invoicePdf: string;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 3. Dunning Attempts ───────────────────────────────────
@Entity({ schema: 'billing', name: 'dunning_attempts' })
@Index(['subscriptionId'])
@Index(['status'])
export class DunningAttempt {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() subscriptionId: string;
  @Column() invoiceId: string;

  // Attempt details
  @Column({ type: 'int' }) attemptNumber: number;
  @Column({ length: 20 }) status: string;  // 'pending' | 'success' | 'failed' | 'skipped'
  @Column({ nullable: true }) stripePaymentIntentId: string;

  // Result
  @Column({ nullable: true, type: 'text' }) failureReason: string;
  @Column({ nullable: true, type: 'int' }) failureCode: number;
  @Column({ nullable: true }) nextRetryAt: Date;

  // Notification
  @Column({ default: false }) emailSent: boolean;
  @Column({ default: false }) smsSent: boolean;
  @Column({ nullable: true }) notifiedAt: Date;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── 4. Plan Changes (audit trail) ────────────────────────
@Entity({ schema: 'billing', name: 'plan_changes' })
@Index(['agencyId'])
export class PlanChange {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() agencyId: string;
  @Column() subscriptionId: string;

  // Change details
  @Column({ length: 20 }) changeType: string;  // 'upgrade' | 'downgrade' | 'reactivation' | 'plan_change'
  @Column({ length: 20 }) previousPlan: string;
  @Column({ length: 20 }) newPlan: string;
  @Column({ length: 10 }) previousBilling: string;
  @Column({ length: 10 }) newBilling: string;

  // Proration
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) prorationAmount: number;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) creditAmount: number;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) chargeAmount: number;
  @Column({ nullable: true }) stripeInvoiceId: string;

  // Effective
  @Column() effectiveAt: Date;
  @Column({ nullable: true }) processedAt: Date;

  @CreateDateColumn() createdAt: Date;
}

// ── 5. Tax Invoices (for platform billing to agencies) ────
@Entity({ schema: 'billing', name: 'tax_invoices' })
@Index(['agencyId'])
@Index(['invoiceNumber'], { unique: true })
export class TaxInvoice {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() agencyId: string;
  @Column({ unique: true }) invoiceNumber: string;  // NR-INV-2024-00001

  // Line items
  @Column({ type: 'jsonb' }) lineItems: {
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
    taxRate: number;
    taxAmount: number;
  }[];

  // Totals
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: number;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) totalTax: number;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) total: number;
  @Column({ length: 3 }) currency: string;

  // Billing info
  @Column({ type: 'date' }) issueDate: Date;
  @Column({ type: 'date' }) dueDate: Date;
  @Column({ length: 20, default: 'open' }) status: string;  // 'open' | 'paid' | 'overdue' | 'void'

  // Agency billing details
  @Column({ type: 'jsonb', nullable: true }) agencyBilling: Record<string, any>;

  // PDF
  @Column({ nullable: true }) pdfUrl: string;

  // Related Stripe invoice
  @Column({ nullable: true }) stripeInvoiceId: string;

  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
