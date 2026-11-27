import React from 'react';
import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
          <FileQuestion className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-slate-900">404</h1>
        <h2 className="text-lg font-semibold text-slate-800 mt-1">Page Not Found</h2>
        <p className="text-sm text-slate-500 mt-2">
          The page or workspace route you requested could not be found.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-600 text-white text-sm font-medium hover:bg-navy-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Workspace
        </Link>
      </div>
    </div>
  );
}
