'use client';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
}

const MODAL_SIZES = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl' };

export function Modal({ open, onClose, title, description, children, size = 'md', footer }: ModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={cn('relative bg-white rounded-2xl shadow-xl w-full animate-slide-up', MODAL_SIZES[size])}>
        <div className="flex items-start justify-between p-6 pb-4 border-b border-surface-muted">
          <div>
            <h2 className="text-base font-semibold text-txt">{title}</h2>
            {description && <p className="text-sm text-txt-muted mt-0.5">{description}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 -mr-1 rounded-lg hover:bg-surface-subtle text-txt-faint hover:text-txt-secondary transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
        {footer && <div className="px-6 pb-6 -mt-2">{footer}</div>}
      </div>
    </div>
  );
}
