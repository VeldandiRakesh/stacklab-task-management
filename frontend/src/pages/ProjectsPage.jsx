import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search, Archive, FolderKanban, Users as UsersIcon, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';
import { formatDate, STATUS_LABELS, extractErrorMessage } from '../utils/formatters';

const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required'),
  description: z.string().optional(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  managerId: z.string().optional(),
});

export default function ProjectsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState(null);
  const [directory, setDirectory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [archivedFilter, setArchivedFilter] = useState('false');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: '', description: '', status: 'ACTIVE', startDate: '', endDate: '', managerId: '' },
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '9' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (archivedFilter !== '') params.set('isArchived', archivedFilter);
      const res = await api.get(`/projects?${params.toString()}`);
      setProjects(res.data.data || []);
      setMeta(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch projects'));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, archivedFilter]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (canManage) {
      api
        .get('/users/directory?limit=100')
        .then((res) => setDirectory(res.data.data || []))
        .catch(() => {});
    }
  }, [canManage]);

  const onCreateProject = async (values) => {
    setModalError('');
    try {
      const payload = {
        name: values.name,
        description: values.description || null,
        status: values.status,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
        ...(user?.role === 'ADMIN' && values.managerId ? { managerId: values.managerId } : {}),
      };
      await api.post('/projects', payload);
      setModalOpen(false);
      reset();
      loadProjects();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Failed to create project'));
    }
  };

  const handleArchive = async (project) => {
    if (!window.confirm(`Archive project "${project.name}"?`)) return;
    try {
      await api.patch(`/projects/${project.id}/archive`);
      loadProjects();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to archive project'));
    }
  };

  const managers = directory.filter((u) => u.role === 'ADMIN' || u.role === 'MANAGER');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="text-sm text-slate-500 mt-1">Track milestones, team assignments, and delivery progress.</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setModalError('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-600 text-white text-sm font-semibold hover:bg-navy-700"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        )}
      </div>

      {/* Filters */}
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
            placeholder="Search projects..."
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
          <option value="PLANNING">Planning</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="COMPLETED">Completed</option>
        </select>
        <select
          value={archivedFilter}
          onChange={(e) => {
            setPage(1);
            setArchivedFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="false">Active Only</option>
          <option value="true">Archived Only</option>
          <option value="">All Projects</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="py-16 text-center text-slate-500 text-sm">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
          No projects found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/projects/${p.id}`}
                    className="text-base font-semibold text-slate-900 hover:text-blue-600 flex items-center gap-2"
                  >
                    <FolderKanban className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="line-clamp-1">{p.name}</span>
                  </Link>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {p.isArchived && <Badge variant="ARCHIVED">Archived</Badge>}
                    <Badge variant={p.status}>{STATUS_LABELS[p.status]}</Badge>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                  {p.description || 'No description provided.'}
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500">Progress</span>
                    <span className="font-semibold text-slate-700">
                      {p.stats?.progressPercentage ?? 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${p.stats?.progressPercentage ?? 0}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <UsersIcon className="w-3.5 h-3.5" />
                    {p.members?.length ?? 0}
                  </span>
                  <span>
                    {p.stats?.completedTasks ?? 0}/{p.stats?.totalTasks ?? 0} tasks
                  </span>
                  {p.endDate && <span>Due {formatDate(p.endDate)}</span>}
                </div>
                {canManage && !p.isArchived && (
                  <button
                    type="button"
                    onClick={() => handleArchive(p)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                    title="Archive project"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      {/* Create Project Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Project">
        {modalError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{modalError}</div>
        )}
        <form onSubmit={handleSubmit(onCreateProject)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Project Name</label>
            <input
              {...register('name')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                {...register('status')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
              >
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            {user?.role === 'ADMIN' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Project Manager</label>
                <select
                  {...register('managerId')}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  <option value="">Assign to Me</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.role})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                {...register('startDate')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                {...register('endDate')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
