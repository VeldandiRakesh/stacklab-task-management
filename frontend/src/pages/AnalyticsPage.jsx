import React, { useState, useEffect, useCallback } from 'react';
import { BarChart3, CheckCircle2, Clock, AlertTriangle, ListTodo } from 'lucide-react';
import api from '../services/api';
import KpiCard from '../components/KpiCard';
import {
  TasksByStatusChart,
  TasksByPriorityChart,
  ProjectProgressChart,
  EmployeeWorkloadChart,
} from '../components/AnalyticsCharts';
import { extractErrorMessage } from '../utils/formatters';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [projectId, setProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (projectId) params.set('projectId', projectId);
      const res = await api.get(`/analytics?${params.toString()}`);
      setData(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, projectId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    api
      .get('/projects?limit=100')
      .then((res) => setProjects(res.data.data || []))
      .catch(() => {});
  }, []);

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Analytics & Reporting</h1>
        <p className="text-sm text-slate-500 mt-1">
          Real-time PostgreSQL aggregations across task statuses, priorities, projects, and team performance.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Project</label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
          >
            <option value="">All Accessible Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setStartDate('');
            setEndDate('');
            setProjectId('');
          }}
          className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50"
        >
          Reset Filters
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-500 text-sm">Calculating analytics...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard title="Total Tasks" value={kpis.totalTasks ?? 0} icon={ListTodo} accent="navy" />
            <KpiCard
              title="Completed"
              value={kpis.completedTasks ?? 0}
              subtitle={`${kpis.completionRate ?? 0}% completion rate`}
              icon={CheckCircle2}
              accent="emerald"
            />
            <KpiCard
              title="In Progress"
              value={kpis.inProgressTasks ?? 0}
              subtitle={`${kpis.pendingTasks ?? 0} total pending`}
              icon={Clock}
              accent="blue"
            />
            <KpiCard title="Overdue" value={kpis.overdueTasks ?? 0} icon={AlertTriangle} accent="rose" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TasksByStatusChart data={data?.tasksByStatus || []} />
            <TasksByPriorityChart data={data?.tasksByPriority || []} />
            <ProjectProgressChart data={data?.projectProgress || []} />
            <EmployeeWorkloadChart data={data?.tasksByEmployee || []} />
          </div>

          {/* Employee Completion Performance Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-navy-600" />
              <h2 className="text-sm font-semibold text-slate-900">Employee Completion Performance</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Assigned</th>
                    <th className="px-5 py-3">Completed</th>
                    <th className="px-5 py-3">In Progress</th>
                    <th className="px-5 py-3">Overdue</th>
                    <th className="px-5 py-3">Completion Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.employeePerformance || []).map((emp) => (
                    <tr key={emp.userId}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{emp.fullName}</p>
                        <p className="text-xs text-slate-500">{emp.email}</p>
                      </td>
                      <td className="px-5 py-3">{emp.totalTasks}</td>
                      <td className="px-5 py-3 text-emerald-700 font-semibold">{emp.completedTasks}</td>
                      <td className="px-5 py-3 text-blue-600">{emp.inProgressTasks}</td>
                      <td className="px-5 py-3 text-rose-600 font-semibold">{emp.overdueTasks}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${emp.completionRate}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-700">{emp.completionRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
