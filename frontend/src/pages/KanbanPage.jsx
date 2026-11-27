import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, Calendar, List } from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';
import ConflictAlert from '../components/ConflictAlert';
import { formatDate, PRIORITY_LABELS, STATUS_LABELS, extractErrorMessage } from '../utils/formatters';

const COLUMNS = [
  { key: 'TODO', title: 'To Do', dot: 'bg-slate-400' },
  { key: 'IN_PROGRESS', title: 'In Progress', dot: 'bg-blue-600' },
  { key: 'REVIEW', title: 'In Review', dot: 'bg-amber-500' },
  { key: 'COMPLETED', title: 'Completed', dot: 'bg-emerald-500' },
];

export default function KanbanPage() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [conflictMsg, setConflictMsg] = useState('');
  const [draggedTask, setDraggedTask] = useState(null);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '100', sortBy: 'priority', sortOrder: 'desc' });
      if (projectId) params.set('projectId', projectId);
      const res = await api.get(`/tasks?${params.toString()}`);
      setTasks(res.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load Kanban board'));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  useEffect(() => {
    api
      .get('/projects?limit=100&isArchived=false')
      .then((res) => setProjects(res.data.data || []))
      .catch(() => {});
  }, []);

  const moveTaskStatus = async (task, targetStatus) => {
    if (task.status === targetStatus) return;
    setConflictMsg('');
    setError('');
    try {
      const res = await api.patch(`/tasks/${task.id}/status`, {
        status: targetStatus,
        version: task.version,
      });
      const updated = res.data.data;
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      if (err?.response?.status === 409) {
        setConflictMsg(
          err.response.data.message ||
            'Task was modified by another user. Refresh the board before moving it.'
        );
      } else {
        setError(extractErrorMessage(err, 'Failed to move task'));
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kanban Board</h1>
          <p className="text-sm text-slate-500 mt-1">
            Drag cards or change columns to transition task statuses with version locking.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadBoard}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <Link
            to="/tasks"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy-600 text-white text-xs font-semibold hover:bg-navy-700"
          >
            <List className="w-3.5 h-3.5" />
            List View
          </Link>
        </div>
      </div>

      <ConflictAlert
        message={conflictMsg}
        onRefresh={() => {
          setConflictMsg('');
          loadBoard();
        }}
        onDismiss={() => setConflictMsg('')}
      />

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="py-16 text-center text-slate-500 text-sm">Loading Kanban board...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedTask) {
                    moveTaskStatus(draggedTask, col.key);
                    setDraggedTask(null);
                  }
                }}
                className="bg-slate-100/80 rounded-2xl border border-slate-200/80 p-3.5 min-h-[420px] flex flex-col"
              >
                <div className="flex items-center justify-between px-1 pb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      {col.title}
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-white text-slate-600 border border-slate-200">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedTask(task)}
                      className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm hover:shadow transition-shadow cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <Badge variant={task.priority}>{PRIORITY_LABELS[task.priority]}</Badge>
                        <span className="text-[11px] font-mono text-slate-400">v{task.version}</span>
                      </div>
                      <Link
                        to={`/tasks/${task.id}`}
                        className="text-sm font-semibold text-slate-900 hover:text-blue-600 line-clamp-2"
                      >
                        {task.title}
                      </Link>
                      <p className="text-xs text-slate-500 mt-1 truncate">{task.project?.name}</p>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate max-w-[120px]">
                          {task.assignee?.fullName || 'Unassigned'}
                        </span>
                        <span className={`inline-flex items-center gap-1 ${task.isOverdue ? 'text-rose-600 font-semibold' : ''}`}>
                          <Calendar className="w-3 h-3" />
                          {formatDate(task.deadline)}
                        </span>
                      </div>

                      {task.isOverdue && (
                        <div className="mt-2">
                          <Badge variant="OVERDUE">Overdue</Badge>
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          onChange={(e) => moveTaskStatus(task, e.target.value)}
                          className="w-full px-2 py-1 text-[11px] font-medium border border-slate-200 rounded-lg bg-slate-50"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>
                              Move to: {STATUS_LABELS[c.key]}
                            </option>
                          ))}
                        </select>
                        <Link
                          to={`/tasks/${task.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 shrink-0"
                          title="Open task details"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <div className="h-24 rounded-xl border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                      Drop tasks here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
