import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  UserPlus,
  Trash2,
  Edit2,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import KpiCard from '../components/KpiCard';
import Modal from '../components/Modal';
import {
  formatDate,
  toDateInputValue,
  STATUS_LABELS,
  PRIORITY_LABELS,
  extractErrorMessage,
} from '../utils/formatters';

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [directory, setDirectory] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', description: '', status: 'ACTIVE', endDate: '' });

  const canManage =
    user?.role === 'ADMIN' || (user?.role === 'MANAGER' && project?.managerId === user?.id);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/projects/${id}`);
      const p = res.data.data;
      setProject(p);
      setEditForm({
        name: p.name,
        description: p.description || '',
        status: p.status,
        endDate: toDateInputValue(p.endDate),
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load project details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (user?.role === 'ADMIN' || user?.role === 'MANAGER') {
      api
        .get('/users/directory?limit=100')
        .then((res) => setDirectory(res.data.data || []))
        .catch(() => {});
    }
  }, [user?.role]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!selectedUserId) return;
    try {
      await api.post(`/projects/${id}/members`, { userId: selectedUserId });
      setSelectedUserId('');
      loadProject();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add team member'));
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      await api.delete(`/projects/${id}/members/${userId}`);
      loadProject();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to remove team member'));
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/projects/${id}`, {
        name: editForm.name,
        description: editForm.description || null,
        status: editForm.status,
        endDate: editForm.endDate || null,
      });
      setEditOpen(false);
      loadProject();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update project'));
    }
  };

  if (loading) return <div className="py-20 text-center text-slate-500">Loading project...</div>;
  if (!project) {
    return (
      <div className="p-6 bg-white rounded-xl border border-slate-200">
        <p className="text-rose-600 text-sm">{error || 'Project not found.'}</p>
        <Link to="/projects" className="text-blue-600 text-xs mt-2 inline-block">
          Back to Projects
        </Link>
      </div>
    );
  }

  const existingMemberIds = new Set((project.members || []).map((m) => m.userId));
  const candidateUsers = directory.filter((u) => !existingMemberIds.has(u.id));
  const stats = project.stats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link to="/projects" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Projects
          </Link>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
            <Badge variant={project.status}>{STATUS_LABELS[project.status]}</Badge>
            {project.isArchived && <Badge variant="ARCHIVED">Archived</Badge>}
          </div>
          <p className="text-sm text-slate-500 mt-1">{project.description || 'No description.'}</p>
          <p className="text-xs text-slate-400 mt-1">
            Manager: <span className="font-semibold text-slate-700">{project.manager?.fullName}</span> •
            Timeline: {formatDate(project.startDate)} to {formatDate(project.endDate)}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 self-start"
          >
            <Edit2 className="w-3.5 h-3.5" />
            Edit Project
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}

      {/* Project Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Tasks" value={stats.totalTasks ?? 0} icon={ListTodo} accent="navy" />
        <KpiCard
          title="Completed"
          value={stats.completedTasks ?? 0}
          subtitle={`${stats.progressPercentage ?? 0}% complete`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard title="Pending" value={stats.pendingTasks ?? 0} icon={Clock} accent="amber" />
        <KpiCard title="Overdue" value={stats.overdueTasks ?? 0} icon={AlertTriangle} accent="rose" />
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between text-sm font-semibold mb-2">
          <span className="text-slate-800">Overall Project Progress</span>
          <span className="text-blue-600">{stats.progressPercentage ?? 0}%</span>
        </div>
        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-navy-600 rounded-full transition-all"
            style={{ width: `${stats.progressPercentage ?? 0}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Team Members */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Team Members ({project.members?.length ?? 0})</h2>
          {canManage && (
            <form onSubmit={handleAddMember} className="flex gap-2">
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Select user to add...</option>
                {candidateUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!selectedUserId}
                className="px-3 py-1.5 rounded-lg bg-navy-600 text-white text-xs font-semibold hover:bg-navy-700 disabled:opacity-40 inline-flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>
          )}
          <div className="divide-y divide-slate-100">
            {(project.members || []).map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{m.user.fullName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{m.user.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={m.user.role}>{m.user.role}</Badge>
                  {canManage && m.userId !== project.managerId && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.userId)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Remove member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Project Tasks */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Project Tasks</h2>
            <Link to={`/tasks?projectId=${project.id}`} className="text-xs font-medium text-blue-600">
              Manage in Task View
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {(project.tasks || []).length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No tasks created for this project yet.</p>
            ) : (
              project.tasks.map((t) => (
                <Link
                  key={t.id}
                  to={`/tasks/${t.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      Assignee: {t.assignee?.fullName || 'Unassigned'} • Due {formatDate(t.deadline)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={t.priority}>{PRIORITY_LABELS[t.priority]}</Badge>
                    <Badge variant={t.status}>{STATUS_LABELS[t.status]}</Badge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title="Edit Project">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
            <input
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              required
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows="3"
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={editForm.endDate}
                onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-navy-600 text-white hover:bg-navy-700"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
