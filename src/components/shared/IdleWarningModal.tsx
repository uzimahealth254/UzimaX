import { useAuth } from '@/contexts/AuthContext';
import { Clock } from 'lucide-react';
import ModalShell from '@/components/shared/ModalShell';

export default function IdleWarningModal() {
  const { showIdleWarning, dismissIdleWarning, logout } = useAuth();

  return (
    <ModalShell
      open={showIdleWarning}
      onClose={dismissIdleWarning}
      title="Session expiring"
      description="Your session will expire in 5 minutes due to inactivity. Would you like to stay signed in?"
      size="sm"
      zIndexClass="z-[100]"
      titleId="idle-warning-title"
      actions={(
        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={logout}
            className="flex-1 min-h-[44px] py-2.5 border border-[#0E1F1A]/15 rounded-xl text-sm font-medium hover:bg-[#f7faf6] transition-colors"
          >
            Sign Out
          </button>
          <button
            type="button"
            onClick={dismissIdleWarning}
            className="flex-1 min-h-[44px] py-2.5 btn-primary rounded-xl text-sm font-semibold"
          >
            Stay Signed In
          </button>
        </div>
      )}
    >
      <div className="flex justify-center py-2">
        <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
          <Clock size={24} className="text-amber-600" />
        </div>
      </div>
    </ModalShell>
  );
}
