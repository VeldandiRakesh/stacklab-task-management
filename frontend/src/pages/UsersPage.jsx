import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search, UserX, Edit2, Loader2 } from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';
import Pagination from '../components/Pagination';
import Modal from '../components/Modal';
import { formatDate, extractErrorMessage } from '../utils/formatters';

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Min 8 characters')
    .regex(/[A-Z]/, 'Needs uppercase')
    .regex(/[a-z]/, 'Needs lowercase')
    .regex(/[0-9]/, 'Needs number'),
  role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE']),
});

const editUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE']),
  isActive: z.boolean(),
});

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [modalError, setModalError] = useState('');

  const createForm = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: { fullName: '', email: '', password: '', role: 'EMPLOYEE' },
  });

  const editForm = useForm({
    resolver: zodResolver(editUserSchema),
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter) params.set('role', roleFilter);
      const res = await api.get(`/users?${params.toString()}`);
      setUsers(res.data.data || []);
      setMeta(res.data.meta);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch users'));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (values) => {
    setModalError('');
    try {
      await api.post('/users', values);
      setCreateOpen(false);
      createForm.reset();
      loadUsers();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Failed to create user'));
    }
  };

  const openEditModal = (u) => {
    setModalError('');
    setEditingUser(u);
    editForm.reset({
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
    });
  };

  const handleEditUser = async (values) => {
    setModalError('');
    try {
      await api.patch(`/users/${editingUser.id}`, values);
      setEditingUser(null);
      loadUsers();
    } catch (err) {
      setModalError(extractErrorMessage(err, 'Failed to update user'));
    }
  };

  const handleDeactivate = async (u) => {
    if (!window.confirm(`Deactivate user ${u.fullName}?`)) return;
    try {
      await api.patch(`/users/${u.id}/deactivate`);
      loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to deactivate user'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
          <p className="text-sm text-slate-500 mt-1">Manage accounts, roles, and access status.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setModalError('');
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-600 text-white text-sm font-semibold hover:bg-navy-700"
        >
          <Plus className="w-4 h-4" />
          New User
        </button>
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
            placeholder="Search by name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="MANAGER">Manager</option>
          <option value="EMPLOYEE">Employee</option>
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
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Tasks</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-slate-500">
                    No users match your filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={u.role}>{u.role}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={u.isActive ? 'SUCCESS' : 'DANGER'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {u._count?.assignedTasks ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                          title="Edit user"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {u.isActive && (
                          <button
                            type="button"
                            onClick={() => handleDeactivate(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="Deactivate user"
                          >
                            <UserX className="w-4 h-4" />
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

      {/* Create User Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create New User">
        {modalError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{modalError}</div>
        )}
        <form onSubmit={createForm.handleSubmit(handleCreateUser)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              {...createForm.register('fullName')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {createForm.formState.errors.fullName && (
              <p className="text-xs text-rose-600 mt-1">{createForm.formState.errors.fullName.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              {...createForm.register('email')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {createForm.formState.errors.email && (
              <p className="text-xs text-rose-600 mt-1">{createForm.formState.errors.email.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              {...createForm.register('password')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {createForm.formState.errors.password && (
              <p className="text-xs text-rose-600 mt-1">{createForm.formState.errors.password.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
            <select
              {...createForm.register('role')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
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
              disabled={createForm.formState.isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-navy-600 text-white hover:bg-navy-700 flex items-center gap-1.5"
            >
              {createForm.formState.isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create User
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit User Account"
      >
        {modalError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{modalError}</div>
        )}
        <form onSubmit={editForm.handleSubmit(handleEditUser)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              {...editForm.register('fullName')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              {...editForm.register('email')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
            <select
              {...editForm.register('role')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" {...editForm.register('isActive')} className="rounded" />
            Account is active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editForm.formState.isSubmitting}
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
