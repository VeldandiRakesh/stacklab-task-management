import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FolderKanban,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  ArrowRight,
  Play,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import KpiCard from '../components/KpiCard';
import Badge from '../components/Badge';
import {
  TasksByStatusChart,
  TasksByPriorityChart,
  ProjectProgressChart,
  EmployeeWorkloadChart,
} from '../components/AnalyticsCharts';
import { formatDate, formatDateTime, STATUS_LABELS, extractErrorMessage } from '../utils/formatters';

function BaseRoleDashboard({ roleLabel, subtitle, showUsersKpi = false, showWorkloadChart = false, showAdminTrigger = false }) {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [recentTasks, setRecentTasks] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cronResult, setCronResult] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsRes, tasksRes, activityRes] = await Promise.all([
        api.get('/analytics'),
        api.get('/tasks?limit=5&sortBy=updatedAt&sortOrder=desc'),
        api.get('/activity?limit=6'),
      ]);
      setAnalytics(analyticsRes.data.data);
      setRecentTasks(tasksRes.data.data || []);
      setRecentActivity(activityRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRunDeadlineCheck = async () => {
    try {
      const res = await api.post('/analytics/run-deadline-check');
      const d = res.data.data;
      setCronResult(
        `Checked at ${formatDateTime(d.checkedAtUtc)}: ${d.overdueCount} overdue (${d.overdueNotificationsCreated} new alerts), ${d.approachingCount} approaching (${d.approachingNotificationsCreated} new alerts).`
      );
      loadDashboard();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to run deadline check'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const kpis = analytics?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{roleLabel}</h1>
            <Badge variant={user?.role}>{user?.role}</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2.5">
          {showAdminTrigger && (
            <button
              type="button"
              onClick={handleRunDeadlineCheck}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Play className="w-3.5 h-3.5 text-blue-600" />
              Run Deadline Check
            </button>
          )}
          <Link
            to="/tasks"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy-600 text-white text-xs font-semibold hover:bg-navy-700"
          >
            View Tasks
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {cronResult && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium">
          {cronResult}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {showUsersKpi && (
          <KpiCard
            title="Total Users"
            value={kpis.totalUsers ?? 0}
            subtitle={`${kpis.activeUsers ?? 0} active accounts`}
            icon={Users}
            accent="navy"
          />
        )}
        <KpiCard
          title="Projects"
          value={kpis.totalProjects ?? 0}
          subtitle={`${kpis.activeProjects ?? 0} active projects`}
          icon={FolderKanban}
          accent="blue"
        />
        <KpiCard
          title="Total Tasks"
          value={kpis.totalTasks ?? 0}
          subtitle={`${kpis.inProgressTasks ?? 0} in progress`}
          icon={ListTodo}
          accent="navy"
        />
        <KpiCard
          title="Completed"
          value={kpis.completedTasks ?? 0}
          subtitle={`${kpis.completionRate ?? 0}% completion rate`}
          icon={CheckCircle2}
          accent="emerald"
        />
        {!showUsersKpi && (
          <KpiCard
            title="Pending Tasks"
            value={kpis.pendingTasks ?? 0}
            subtitle={`${kpis.inProgressTasks ?? 0} actively in progress`}
            icon={Clock}
            accent="amber"
          />
        )}
        <KpiCard
          title="Overdue Tasks"
          value={kpis.overdueTasks ?? 0}
          subtitle="Requires immediate attention"
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TasksByStatusChart data={analytics?.tasksByStatus || []} />
        <TasksByPriorityChart data={analytics?.tasksByPriority || []} />
        {showWorkloadChart && <EmployeeWorkloadChart data={analytics?.tasksByEmployee || []} />}
        <ProjectProgressChart data={analytics?.projectProgress || []} />
      </div>

      {/* Recent Tasks & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Recent Tasks</h2>
            <Link to="/tasks" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentTasks.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No tasks found.</p>
            ) : (
              recentTasks.map((task) => (
                <Link
                  key={task.id}
                  to={`/tasks/${task.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {task.project?.name} • Due {formatDate(task.deadline)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {task.isOverdue && <Badge variant="OVERDUE">Overdue</Badge>}
                    <Badge variant={task.status}>{STATUS_LABELS[task.status]}</Badge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Recent Activity</h2>
            <Link to="/activity" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivity.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">No recent activity.</p>
            ) : (
              recentActivity.map((log) => (
                <div key={log.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-navy-600">{log.action}</span>
                    <span className="text-[11px] text-slate-400">{formatDateTime(log.createdAt)}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{log.description}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  return (
    <BaseRoleDashboard
      roleLabel="Admin Command Center"
      subtitle="Organization-wide governance, user metrics, project health, and SLA monitoring."
      showUsersKpi
      showWorkloadChart
      showAdminTrigger
    />
  );
}

export function ManagerDashboard() {
  return (
    <BaseRoleDashboard
      roleLabel="Manager Workspace"
      subtitle="Track project delivery, balance team workloads, and resolve task bottlenecks."
      showWorkloadChart
    />
  );
}

export function EmployeeDashboard() {
  return (
    <BaseRoleDashboard
      roleLabel="My Work Dashboard"
      subtitle="Stay on top of your assigned tasks, upcoming deadlines, and project updates."
    />
  );
}
