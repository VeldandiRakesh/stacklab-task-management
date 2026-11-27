import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search, Kanban, Trash2, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';
import ConflictAlert from '../components/ConflictAlert';
import {
  formatDate,
  formatDateTime,
  STATUS_LABELS,
  PRIORITY_LABELS,
  extractErrorMessage,
} from '../utils/formatters';

const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Title is required'),
  description: z.string().optional(),
  projectId: z.string().uuid('Select a project'),
  assigneeId: z.string().optional(),
  deadline: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'COMPLETED']),
});

export default function TasksPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [tasks, setTasks] = useState([]);
  const [meta, setMeta] = useState(null);
  const [projects, setProjects] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [conflictMsg, setConflictMsg] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState(searchParams.get('projectId') || '');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [modalError, setModalError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      projectId: '',
      assigneeId: '',
      deadline: '',
      priority: 'MEDIUM',
      status: 'TODO',
    },
  });

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
        sortBy,
        sortOrder,
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (projectFilter) params.set('projectId', projectFilter);
      const res = await api.get(`/tasks?${params.toString()}`);
      setTasks(res.data.data || []);
      setMeta(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch tasks'));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, priorityFilter, projectFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    api
      .get('/projects?limit=100&isArchived=false')
      .then((res) => setProjects(res.data.data || []))
      .catch(() => {});
    if (canManage) {
      api
        .get('/users/directory?limit=100')
        .then((res) => setDirectory(res.data.data || []))
        .catch(() => {});
    }
  }, [canManage]);

  const onCreateTask = async (values) => {
    setModalError('');
    try {
      await api.post('/tasks', {
        ...values,
        assigneeId: values.assigneeId || null,
        deadline: values.deadline || null,
      });
      setCreateOpen(false);
      reset();
      loadTasks();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Failed to create task'));
    }
  };

  const handleQuickStatus = async (task, nextStatus) => {
    setConflictMsg('');
    try {
      await api.patch(`/tasks/${task.id}/status`, {
        status: nextStatus,
        version: task.version,
      });
      loadTasks();
    } catch (err) {
      if (err?.response?.status === 409) {
        setConflictMsg(err.response.data.message);
      } else {
        setError(extractErrorMessage(err, 'Failed to update task status'));
      }
    }
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    try {
      await api.delete(`/tasks/${task.id}`);
      loadTasks();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete task'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Task Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Filter, prioritize, and track tasks with optimistic concurrency protection.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/kanban"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Kanban className="w-4 h-4" />
            Kanban View
          </Link>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setModalError('');
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-600 text-white text-xs font-semibold hover:bg-navy-700"
            >
              <Plus className="w-4 h-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      <ConflictAlert
        message={conflictMsg}
        onRefresh={() => {
          setConflictMsg('');
          loadTasks();
        }}
        onDismiss={() => setConflictMsg('')}
      />

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search tasks..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Statuses</option>
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="REVIEW">In Review</option>
          <option value="COMPLETED">Completed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPage(1);
            setPriorityFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Priorities</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </select>
        <select
          value={projectFilter}
          onChange={(e) => {
            setPage(1);
            setProjectFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-end gap-2 text-xs text-slate-500">
        <span>Sort by:</span>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white text-slate-700"
        >
          <option value="createdAt">Created Date</option>
          <option value="deadline">Deadline</option>
          <option value="priority">Priority</option>
          <option value="status">Status</option>
        </select>
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white text-slate-700"
        >
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3.5">Task</th>
                <th className="px-5 py-3.5">Assignee</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Deadline</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-slate-500">
                    Loading tasks...
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-slate-500">
                    No tasks found.
                  </td>
                </tr>
              ) : (
                tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link to={`/tasks/${t.id}`} className="font-semibold text-slate-900 hover:text-blue-600">
                        {t.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {t.project?.name} • v{t.version}
                        {t.completedAt && ` • Completed ${formatDateTime(t.completedAt)}`}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {t.assignee?.fullName || 'Unassigned'}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={t.priority}>{PRIORITY_LABELS[t.priority]}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={t.status}
                        onChange={(e) => handleQuickStatus(t, e.target.value)}
                        className="px-2 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="REVIEW">In Review</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className={t.isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-600'}>
                          {formatDate(t.deadline)}
                        </span>
                        {t.isOverdue && <Badge variant="OVERDUE">Overdue</Badge>}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/tasks/${t.id}`}
                          className="text-xs font-medium text-blue-600 hover:text-blue-700"
                        >
                          Details
                        </Link>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(t)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            title="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Create Task Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create New Task">
        {modalError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{modalError}</div>
        )}
        <form onSubmit={handleSubmit(onCreateTask)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Task Title</label>
            <input
              {...register('title')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {errors.title && <p className="text-xs text-rose-600 mt-1">{errors.title.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows="3"
              {...register('description')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Project</label>
              <select
                {...register('projectId')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Select project...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              {errors.projectId && (
                <p className="text-xs text-rose-600 mt-1">{errors.projectId.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assignee</label>
              <select
                {...register('assigneeId')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="">Unassigned</option>
                {directory.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                {...register('priority')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                {...register('status')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="REVIEW">In Review</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline</label>
              <input
                type="date"
                {...register('deadline')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-navy-600 text-white hover:bg-navy-700 flex items-center gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
