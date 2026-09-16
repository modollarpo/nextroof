'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare, Plus, Clock, AlertCircle, CheckCircle,
  Calendar, User,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input, Select } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { getTasks, getTaskStats, createTask, updateTask, deleteTask } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function TasksPage() {
  const [tab, setTab] = useState<'all' | 'my' | 'overdue' | 'completed'>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskCategory, setTaskCategory] = useState('viewing');
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['task-stats'],
    queryFn: getTaskStats,
    staleTime: 60_000,
  });

  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', tab],
    queryFn: () => getTasks({ status: tab, search, limit: 50 }),
    staleTime: 30_000,
  });

  const toggleComplete = useMutation({
    mutationFn: (id: string) => updateTask(id, { status: 'done' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tasks'] }); qc.invalidateQueries({ queryKey: ['task-stats'] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Operation failed'),
  });

  const PRIORITY_BADGES: Record<string, any> = {
    urgent: 'red', high: 'amber', medium: 'blue', low: 'slate',
  };

  const tasks = tasksData?.tasks ?? [];

  return (
    <DashboardShell title="Tasks" subtitle="Manage and track all your tasks">
      <div className="page-container section-gap">

        {/* Stats */}
        <div className="stat-grid">
          {statsLoading ? (
            [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <CheckSquare className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.total ?? 0}</p>
                    <p className="stat-label">Total Tasks</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.todo ?? 0}</p>
                    <p className="stat-label">Pending</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.overdue ?? 0}</p>
                    <p className="stat-label">Overdue</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.done ?? 0}</p>
                    <p className="stat-label">Completed</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Completion rate */}
        {stats && stats.total > 0 && (
          <div className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-slate-700">Completion Rate</p>
              <p className="text-sm font-bold text-slate-900">
                {Math.round((stats.done / stats.total) * 100)}%
              </p>
            </div>
            <ProgressBar value={stats.done} max={stats.total} color="teal" />
          </div>
        )}

        {/* Create button */}
        <div className="flex justify-end">
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
            New Task
          </Button>
        </div>

        <Tabs
          tabs={[
            { key: 'all', label: 'All', count: stats?.total },
            { key: 'my', label: 'My Tasks' },
            { key: 'overdue', label: 'Overdue', count: stats?.overdue },
            { key: 'completed', label: 'Completed' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Task list */}
        {tasksLoading ? (
          <div className="flex justify-center py-12"><Spinner size="lg" /></div>
        ) : tasks.length === 0 ? (
          <EmptyState icon={<CheckSquare className="w-6 h-6" />} title="No tasks" description="Create a task to keep track of your work" />
        ) : (
          <div className="space-y-2">
            {tasks.map((task: any) => (
              <div key={task.id} className={`card p-4 flex items-center gap-3 hover:shadow-md transition-all ${task.status === 'done' ? 'opacity-60' : ''}`}>
                <button
                  onClick={() => task.status !== 'done' && toggleComplete.mutate(task.id)}
                  className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    task.status === 'done' ? 'bg-teal-500 border-teal-500' : 'border-slate-300 hover:border-teal-400'
                  }`}
                >
                  {task.status === 'done' && <CheckCircle className="w-3 h-3 text-white" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-900'}`}>{task.title}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 flex-wrap">
                    {task.dueDate && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(task.dueDate).toLocaleDateString()}
                      </span>
                    )}
                    {task.assignedTo && (
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />{task.assignedTo}
                      </span>
                    )}
                    {task.category && <Badge color="slate">{task.category}</Badge>}
                  </div>
                </div>
                <Badge color={PRIORITY_BADGES[task.priority] ?? 'slate'}>{task.priority}</Badge>
              </div>
            ))}
          </div>
        )}

        {/* Create task modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Task" size="md">
          <div className="space-y-4">
            <Input label="Title" placeholder="What needs to be done?" value={taskTitle} onChange={e => setTaskTitle(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Due Date" type="date" value={taskDate} onChange={e => setTaskDate(e.target.value)} />
              <Select label="Priority" value={taskPriority} onChange={e => setTaskPriority(e.target.value)} options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]} />
            </div>
            <Select label="Category" value={taskCategory} onChange={e => setTaskCategory(e.target.value)} options={[
              { value: 'viewing', label: 'Viewing' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'compliance', label: 'Compliance' },
              { value: 'tenant', label: 'Tenant' },
              { value: 'admin', label: 'Admin' },
            ]} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => {
                createTask({ title: taskTitle, dueDate: taskDate, priority: taskPriority, category: taskCategory })
                  .then(() => { toast.success('Task created'); setCreateOpen(false); qc.invalidateQueries({ queryKey: ['tasks'] }); })
                  .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
              }}>Create</Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
