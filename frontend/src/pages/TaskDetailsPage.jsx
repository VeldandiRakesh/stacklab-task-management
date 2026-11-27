import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Trash2, RefreshCw, Clock, CheckCircle2, Lock } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import ConflictAlert from '../components/ConflictAlert';
import {
  formatDateTime,
  toDateInputValue,
  STATUS_LABELS,
  PRIORITY_LABELS,
  extractErrorMessage,
} from '../utils/formatters';

export default function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [task, setTask] = useState(null);
  const [directory, setDirectory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [conflictMsg, setConflictMsg] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    assigneeId: '',
    priority: 'MEDIUM',
    status: 'TODO',
    deadline: '',
    version: 1,
  });

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/tasks/${id}`);
      const t = res.data.data;
      setTask(t);
      setForm({
        title: t.title,
        description: t.description || '',
        assigneeId: t.assigneeId || '',
        priority: t.priority,
        status: t.status,
        deadline: toDateInputValue(t.deadline),
        version: t.version,
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load task'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  useEffect(() => {
    if (canManage) {
      api
        .get('/users/directory?limit=100')
        .then((res) => setDirectory(res.data.data || []))
        .catch(() => {});
    }
  }, [canManage]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');
    setConflictMsg('');

    try {
      let res;
      if (canManage) {
        res = await api.patch(`/tasks/${id}`, {
          title: form.title,
          description: form.description || null,
          assigneeId: form.assigneeId || null,
          priority: form.priority,
          status: form.status,
          deadline: form.deadline || null,
          version: form.version,
        });
      } else {
        res = await api.patch(`/tasks/${id}/status`, {
          status: form.status,
          version: form.version,
        });
      }

      const updated = res.data.data;
      setTask(updated);
      setForm({
        title: updated.title,
        description: updated.description || '',
        assigneeId: updated.assigneeId || '',
        priority: updated.priority,
        status: updated.status,
        deadline: toDateInputValue(updated.deadline),
        version: updated.version,
      });
      setSuccessMsg(`Saved successfully (now version ${updated.version}).`);
    } catch (err) {
      if (err?.response?.status === 409) {
        setConflictMsg(
          err.response.data.message ||
            'This task was modified by another user while you were editing. Refresh to see the latest changes.'
        );
      } else {
        setError(extractErrorMessage(err, 'Failed to save task'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    try {
      await api.delete(`/tasks/${id}`);
      navigate('/tasks');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete task'));
    }
  };

  if (loading) return <div className="py-20 text-center text-slate-500">Loading task...</div>;
  if (!task) {
    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200">
        <p className="text-rose-600 text-sm">{error || 'Task not found'}</p>
        <Link to="/tasks" className="text-blue-600 text-xs mt-2 inline-block">
          Back to Tasks
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to="/tasks" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Tasks
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">{task.title}</h1>
            <Badge variant={task.status}>{STATUS_LABELS[task.status]}</Badge>
            <Badge variant={task.priority}>{PRIORITY_LABELS[task.priority]}</Badge>
            {task.isOverdue && <Badge variant="OVERDUE">Overdue</Badge>}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Project:{' '}
            <Link to={`/projects/${task.projectId}`} className="text-blue-600 font-medium hover:underline">
              {task.project?.name}
            </Link>{' '}
            • Created by {task.createdBy?.fullName} •{' '}
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700">
              <Lock className="w-3 h-3" /> Version {task.version}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTask}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          {canManage && (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          )}
        </div>
      </div>

      <ConflictAlert
        message={conflictMsg}
        onRefresh={() => {
          setConflictMsg('');
          loadTask();
        }}
        onDismiss={() => setConflictMsg('')}
      />

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
          {successMsg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
            <input
              value={form.title}
              disabled={!canManage}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows="4"
              value={form.description}
              disabled={!canManage}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="REVIEW">In Review</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                disabled={!canManage}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white disabled:bg-slate-50"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assignee</label>
              {canManage ? (
                <select
                  value={form.assigneeId}
                  onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">Unassigned</option>
                  {directory.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  readOnly
                  value={task.assignee?.fullName || 'Unassigned'}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline</label>
              <input
                type="date"
                value={form.deadline}
                disabled={!canManage}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Updated {formatDateTime(task.updatedAt)}
              </span>
              {task.completedAt && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Completed {formatDateTime(task.completedAt)}
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy-600 text-white text-sm font-semibold hover:bg-navy-700 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : `Save (v${form.version})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
