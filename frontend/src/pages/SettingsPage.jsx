import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, ShieldCheck, Loader2 } from 'lucide-react';
import api from '../services/api';
import { extractErrorMessage } from '../utils/formatters';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Minimum 8 characters')
      .regex(/[A-Z]/, 'Needs at least one uppercase letter')
      .regex(/[a-z]/, 'Needs at least one lowercase letter')
      .regex(/[0-9]/, 'Needs at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export default function SettingsPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values) => {
    setMessage('');
    setError('');
    try {
      await api.post('/auth/change-password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      setMessage('Password updated successfully.');
      reset();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to change password'));
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your security credentials and workspace preferences.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
          <KeyRound className="w-5 h-5 text-navy-600" />
          <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
        </div>

        {message && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              {...register('currentPassword')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {errors.currentPassword && (
              <p className="text-xs text-rose-600 mt-1">{errors.currentPassword.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              {...register('newPassword')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {errors.newPassword && (
              <p className="text-xs text-rose-600 mt-1">{errors.newPassword.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              {...register('confirmPassword')}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
            />
            {errors.confirmPassword && (
              <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-600 text-white text-xs font-semibold hover:bg-navy-700 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-slate-900">UTC Timezone & Optimistic Concurrency</h3>
          <p className="text-xs text-slate-500 mt-1">
            All backend task deadlines and scheduled reminder checks operate in UTC. Task updates enforce
            row-level version locking to prevent concurrent overwrites.
          </p>
        </div>
      </div>
    </div>
  );
}
