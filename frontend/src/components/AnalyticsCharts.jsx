import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { STATUS_LABELS, PRIORITY_LABELS } from '../utils/formatters';

const STATUS_COLORS = {
  TODO: '#64748b',
  IN_PROGRESS: '#2563eb',
  REVIEW: '#f59e0b',
  COMPLETED: '#10b981',
};

const PRIORITY_COLORS = {
  LOW: '#94a3b8',
  MEDIUM: '#0ea5e9',
  HIGH: '#f97316',
  CRITICAL: '#e11d48',
};

export function TasksByStatusChart({ data = [] }) {
  const formatted = data.map((d) => ({
    ...d,
    label: STATUS_LABELS[d.status] || d.status,
    fill: STATUS_COLORS[d.status] || '#2563eb',
  }));

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">Tasks by Status</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={formatted}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={82}
              paddingAngle={3}
            >
              {formatted.map((entry) => (
                <Cell key={entry.status} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function TasksByPriorityChart({ data = [] }) {
  const formatted = data.map((d) => ({
    ...d,
    label: PRIORITY_LABELS[d.priority] || d.priority,
    fill: PRIORITY_COLORS[d.priority] || '#2563eb',
  }));

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">Tasks by Priority</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={formatted}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
            <Tooltip />
            <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]}>
              {formatted.map((entry) => (
                <Cell key={entry.priority} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ProjectProgressChart({ data = [] }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">Project Progress (%)</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 16, right: 24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
            <YAxis
              dataKey="name"
              type="category"
              width={130}
              tick={{ fontSize: 11, fill: '#334155' }}
            />
            <Tooltip formatter={(v) => `${v}%`} />
            <Bar dataKey="progressPercentage" name="Progress" fill="#1e3a8a" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function EmployeeWorkloadChart({ data = [] }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">Tasks by Employee</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="fullName" tick={{ fontSize: 11, fill: '#475569' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="completedTasks" name="Completed" stackId="a" fill="#10b981" />
            <Bar dataKey="inProgressTasks" name="In Progress" stackId="a" fill="#2563eb" />
            <Bar dataKey="overdueTasks" name="Overdue" fill="#e11d48" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
