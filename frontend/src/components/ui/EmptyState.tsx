'use client';
import { InboxIcon } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-12 h-12 rounded-2xl bg-surface-subtle flex items-center justify-center mb-4 text-txt-faint">
        {icon ?? <InboxIcon className="w-6 h-6" />}
      </div>
      <h3 className="text-sm font-semibold text-txt mb-1">{title}</h3>
      {description && <p className="text-sm text-txt-muted max-w-xs">{description}</p>}
      {action && (
        <Button variant="primary" size="sm" className="mt-4" onClick={action.onClick}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
