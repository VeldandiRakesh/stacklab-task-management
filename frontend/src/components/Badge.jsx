import React from 'react';

const VARIANT_CLASSES = {
  // Task & Project Statuses
  TODO: 'bg-slate-100 text-slate-700 border-slate-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200',
  REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PLANNING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ON_HOLD: 'bg-amber-50 text-amber-700 border-amber-200',

  // Priorities
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
  MEDIUM: 'bg-sky-50 text-sky-700 border-sky-200',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200',
  CRITICAL: 'bg-rose-50 text-rose-700 border-rose-200',

  // Roles
  ADMIN: 'bg-navy-50 text-navy-700 border-navy-100',
  MANAGER: 'bg-blue-50 text-blue-700 border-blue-200',
  EMPLOYEE: 'bg-slate-100 text-slate-700 border-slate-200',

  // Generic
  OVERDUE: 'bg-rose-100 text-rose-800 border-rose-300',
  ARCHIVED: 'bg-slate-200 text-slate-700 border-slate-300',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DANGER: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function Badge({ variant = 'TODO', children, className = '' }) {
  const style = VARIANT_CLASSES[variant] || VARIANT_CLASSES.TODO;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      {children}
    </span>
  );
}
