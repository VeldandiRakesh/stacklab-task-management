import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function ConflictAlert({ message, onRefresh, onDismiss }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold">Concurrent Update Conflict (HTTP 409)</p>
          <p className="text-xs text-amber-800 mt-0.5">{message}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Latest Task
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-xs font-medium hover:bg-amber-100"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
