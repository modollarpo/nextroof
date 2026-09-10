'use client';
import { Wrench, Zap, Droplets, Hammer, AlertTriangle, CheckCircle, Clock, User, MapPin } from 'lucide-react';

interface MaintenanceRequest {
  id: string;
  category: string;
  title: string;
  description?: string;
  propertyAddress?: string;
  raisedBy?: string;
  raisedAt: string;
  priority: 'low' | 'medium' | 'high' | 'emergency';
  status: 'raised' | 'assigned' | 'in_progress' | 'resolved' | 'closed';
  assignedContractor?: string;
}

interface MaintenanceRequestCardProps {
  request: MaintenanceRequest;
  onClick?: () => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  plumbing:    <Droplets className="w-4 h-4" />,
  electrical:  <Zap className="w-4 h-4" />,
  structural:  <Hammer className="w-4 h-4" />,
  heating:     <AlertTriangle className="w-4 h-4" />,
  general:     <Wrench className="w-4 h-4" />,
};

const CATEGORY_COLORS: Record<string, string> = {
  plumbing:   'bg-blue-50 text-blue-600',
  electrical: 'bg-amber-50 text-amber-600',
  structural: 'bg-orange-50 text-orange-600',
  heating:    'bg-red-50 text-red-600',
  general:    'bg-surface-subtle text-txt-muted',
};

const PRIORITY_BADGE: Record<string, string> = {
  low:       'badge-slate',
  medium:    'badge-blue',
  high:      'badge-amber',
  emergency: 'badge-red',
};

const STATUS_STEPS = ['raised', 'assigned', 'in_progress', 'resolved'];

export function MaintenanceRequestCard({ request, onClick }: MaintenanceRequestCardProps) {
  const currentStep = STATUS_STEPS.indexOf(request.status);
  const iconClass = CATEGORY_COLORS[request.category] ?? CATEGORY_COLORS.general;
  const icon = CATEGORY_ICONS[request.category] ?? CATEGORY_ICONS.general;

  return (
    <div className="card-hover p-4" onClick={onClick}>
      <div className="flex items-start gap-3">
        {/* Category icon */}
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconClass}`}>
          {icon}
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-txt truncate">{request.title}</p>
            <span className={`badge ${PRIORITY_BADGE[request.priority]} flex-shrink-0 capitalize`}>
              {request.priority}
            </span>
          </div>

          {request.propertyAddress && (
            <div className="flex items-center gap-1 mt-1">
              <MapPin className="w-3 h-3 text-txt-faint" />
              <p className="text-xs text-txt-muted truncate">{request.propertyAddress}</p>
            </div>
          )}

          <div className="flex items-center gap-3 mt-1.5 text-xs text-txt-faint">
            {request.raisedBy && (
              <div className="flex items-center gap-1">
                <User className="w-3 h-3" />
                <span>{request.raisedBy}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{new Date(request.raisedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            </div>
          </div>

          {/* Status stepper */}
          <div className="flex items-center gap-1 mt-3">
            {STATUS_STEPS.map((step, i) => {
              const done    = i <= currentStep;
              const active  = i === currentStep;
              return (
                <div key={step} className="flex items-center gap-1 flex-1">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                    done
                      ? active
                        ? 'bg-[rgb(var(--nr-teal))] text-white shadow-sm'
                        : 'bg-[rgb(var(--nr-teal)/0.2)] text-[rgb(var(--nr-teal))]'
                      : 'bg-surface-subtle text-txt-faint'
                  }`}>
                    {done && !active
                      ? <CheckCircle className="w-3 h-3" />
                      : <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    }
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 rounded-full ${i < currentStep ? 'bg-[rgb(var(--nr-teal)/0.4)]' : 'bg-surface-subtle'}`} />
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-1">
            {STATUS_STEPS.map((step, i) => (
              <span key={step} className={`text-[9px] font-medium capitalize ${i === currentStep ? 'text-[rgb(var(--nr-teal))]' : 'text-txt-faint'}`}>
                {step.replace('_', ' ')}
              </span>
            ))}
          </div>

          {/* Assigned contractor */}
          {request.assignedContractor && (
            <div className="mt-2.5 flex items-center gap-1.5 px-2 py-1 bg-surface-muted rounded-lg border border-surface-muted w-fit">
              <Wrench className="w-3 h-3 text-txt-faint" />
              <span className="text-xs text-txt-muted font-medium">{request.assignedContractor}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
