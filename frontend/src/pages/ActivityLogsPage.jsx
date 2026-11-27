import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Activity } from 'lucide-react';
import api from '../services/api';
import Pagination from '../components/Pagination';
import { formatDateTime, extractErrorMessage } from '../utils/formatters';

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search.trim()) params.set('search', search.trim());
      if (actionFilter) params.set('action', actionFilter);
      const res = await api.get(`/activity?${params.toString()}`);
      setLogs(res.data.data || []);
      setMeta(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load activity logs'));
    } finally {
      setLoading(false);
    }
  }, [page, search, actionFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Activity Logs</h1>
        <p className="text-sm text-slate-500 mt-1">
          Immutable backend-generated audit trail of authentication, projects, and task events.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search descriptions or actions..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => {
            setPage(1);
            setActionFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Actions</option>
          <option value="USER_LOGIN">User Login</option>
          <option value="USER_REGISTERED">User Registered</option>
          <option value="PROJECT_CREATED">Project Created</option>
          <option value="PROJECT_UPDATED">Project Updated</option>
          <option value="PROJECT_ARCHIVED">Project Archived</option>
          <option value="TASK_CREATED">Task Created</option>
          <option value="TASK_ASSIGNED">Task Assigned</option>
          <option value="TASK_STATUS_CHANGED">Status Changed</option>
          <option value="TASK_COMPLETED">Task Completed</option>
          <option value="TASK_OVERDUE_DETECTED">Overdue Detected</option>
          <option value="TASK_DELETED">Task Deleted</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading activity logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <Activity className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-sm">No activity logs found.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-navy-50 text-navy-700 text-[11px] font-semibold">
                      {log.action}
                    </span>
                    <span className="text-xs font-medium text-slate-800">
                      {log.user?.fullName || 'System Automation'}
                    </span>
                    {log.project && (
                      <Link
                        to={`/projects/${log.project.id}`}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        • {log.project.name}
                      </Link>
                    )}
                    {log.task && (
                      <Link
                        to={`/tasks/${log.task.id}`}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        • {log.task.title}
                      </Link>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{log.description}</p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">{formatDateTime(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
        <Pagination meta={meta} onPageChange={setPage} />
      </div>
    </div>
  );
}
