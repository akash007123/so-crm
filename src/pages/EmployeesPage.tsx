import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api/client';
import {
  CRM_BTN_PRIMARY,
  CRM_BTN_SECONDARY,
  CRM_INPUT,
  CRM_LABEL,
  CRM_SELECT,
  DataTableShell,
  FilterToolbar,
  FormSection,
  ModuleHeader,
  SummaryRibbon,
  ViewTabsBar,
} from '../components/ui/CrmDesignSystem';
import {
  Avatar,
  EmptyState,
  formatShortDate,
  Modal,
  SkeletonRows,
  StatusLabel,
} from '../components/ui/Primitives';
import { useAuth } from '../context/AuthContext';
import type { Employee } from '../types/crm';

const EMPTY_EMP = {
  first_name: '',
  last_name: '',
  email: '',
  mobile: '',
  department: 'Enterprise Sales',
  designation: '',
  reporting_manager_id: '',
  joining_date: new Date().toISOString().slice(0, 10),
  employment_type: 'Full-Time' as Employee['employment_type'],
  employment_status: 'Active' as Employee['employment_status'],
  assigned_role: 'None',
  address: '',
  emergency_contact: '',
  onboarding_stage: 'IT Provisioning',
};

export function EmployeesPage({
  externalSearch,
  openCreateSignal,
}: {
  externalSearch: string;
  openCreateSignal: number;
}) {
  const { hasPermission } = useAuth();
  const [items, setItems] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState({ ...EMPTY_EMP });

  useEffect(() => {
    if (externalSearch !== search) setSearch(externalSearch);
  }, [externalSearch]);

  useEffect(() => {
    if (openCreateSignal > 0 && hasPermission('employees:create')) {
      openCreate();
    }
  }, [openCreateSignal]);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ search, department: deptFilter, status: statusFilter });
      const res = await apiFetch<{ items: Employee[]; departments: string[] }>(
        `/employees?${qs.toString()}`
      );
      setItems(res.items || []);
      setDepartments(res.departments || []);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load employees.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, deptFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_EMP });
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setForm({
      first_name: emp.first_name,
      last_name: emp.last_name,
      email: emp.email,
      mobile: emp.mobile || '',
      department: emp.department,
      designation: emp.designation,
      reporting_manager_id: emp.reporting_manager_id || '',
      joining_date: emp.joining_date,
      employment_type: emp.employment_type,
      employment_status: emp.employment_status,
      assigned_role: emp.assigned_role || 'None',
      address: emp.address || '',
      emergency_contact: emp.emergency_contact || '',
      onboarding_stage: emp.onboarding_stage || 'Completed',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/employees/${editing.id}`, { method: 'PATCH', body: JSON.stringify(form) });
        toast.success('Employee profile updated.');
      } else {
        await apiFetch('/employees', { method: 'POST', body: JSON.stringify(form) });
        toast.success('Employee profile created.');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to save employee.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/employees/${id}`, { method: 'DELETE' });
      toast.success('Employee record removed.');
      load();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed.');
    }
  };

  const activeCount = items.filter((e) => e.employment_status === 'Active').length;
  const onboardingCount = items.filter((e) => e.employment_status === 'Onboarding').length;
  const onLeaveCount = items.filter((e) => e.employment_status === 'On Leave').length;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Employee Directory"
        count={items.length}
        countLabel={items.length === 1 ? 'employee' : 'employees'}
        subtitle="Internal staff profiles, departments, reporting lines, and onboarding status kept separate from login credentials."
        actions={
          hasPermission('employees:create') ? (
            <button type="button" onClick={openCreate} className={CRM_BTN_PRIMARY}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add Employee</span>
            </button>
          ) : null
        }
      />

      <SummaryRibbon
        items={[
          { label: 'Total in View', value: items.length, subtext: `${departments.length} departments` },
          { label: 'Active', value: activeCount, subtext: 'Active on roster', tone: 'emerald' },
          { label: 'Onboarding', value: onboardingCount, subtext: 'In IT or CRM training', tone: 'sky' },
          { label: 'On Leave', value: onLeaveCount, subtext: 'Temporary leave', tone: 'amber' },
        ]}
      />

      <ViewTabsBar
        activeId={statusFilter}
        onChange={setStatusFilter}
        tabs={['All', 'Active', 'Onboarding', 'On Leave', 'Inactive'].map((st) => ({
          id: st,
          label: st === 'All' ? 'All Employees' : st,
        }))}
      />

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search employee name, ID, email, role..."
        hasActiveFilters={Boolean(search.trim() || deptFilter !== 'All' || statusFilter !== 'All')}
        onResetFilters={() => {
          setSearch('');
          setDeptFilter('All');
          setStatusFilter('All');
        }}
      >
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          aria-label="Filter by department"
          className={CRM_SELECT}
        >
          <option value="All">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </FilterToolbar>

      {loading ? (
        <DataTableShell>
          <SkeletonRows rows={6} />
        </DataTableShell>
      ) : items.length === 0 ? (
        <EmptyState
          title="No employees match your filter"
          description="Adjust your department or status filter, or add a new internal team member."
          actionLabel={hasPermission('employees:create') ? 'Add Employee' : undefined}
          onAction={openCreate}
        />
      ) : (
        <DataTableShell>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 sm:px-5">Employee</th>
                <th className="py-3 px-4">Department &amp; Title</th>
                <th className="py-3 px-4">Manager</th>
                <th className="py-3 px-4">CRM Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4 sm:px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {items.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-4 sm:px-5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={`${emp.first_name} ${emp.last_name}`} color="#635BDB" size="sm" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {emp.first_name} {emp.last_name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {emp.email} · <span className="font-mono">{emp.employee_code}</span>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{emp.department}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{emp.designation}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {emp.reporting_manager_name || '—'}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {emp.assigned_role}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={emp.employment_status} />
                    {emp.employment_status === 'Onboarding' && (
                      <p className="text-[11px] text-slate-400 mt-0.5">{emp.onboarding_stage}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatShortDate(emp.joining_date)}
                  </td>
                  <td className="py-3 px-4 sm:px-5 text-right">
                    <div className="inline-flex items-center gap-2.5">
                      {hasPermission('employees:update') && (
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          className="inline-flex items-center gap-1 text-[#635BDB] dark:text-[#A5B4FC] hover:underline font-medium"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      {hasPermission('employees:delete') && (
                        <button
                          type="button"
                          onClick={() => handleDelete(emp.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          aria-label={`Delete ${emp.first_name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Employee · ${editing.employee_code}` : 'Add Employee Profile'}
        subtitle="Manage internal employee directory details and onboarding progress."
      >
        <form onSubmit={handleSave} className="space-y-5">
          <FormSection title="Personal & Contact Details">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>First Name *</label>
                <input
                  required
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Last Name *</label>
                <input
                  required
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Company Email *</label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editing)}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={`${CRM_INPUT} disabled:opacity-60`}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Mobile</label>
                <input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
            </div>
          </FormSection>

          <FormSection title="Role & Employment Status">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={CRM_LABEL}>Department *</label>
                <input
                  required
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Designation *</label>
                <input
                  required
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Joining Date</label>
                <input
                  type="date"
                  required
                  value={form.joining_date}
                  onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
              <div>
                <label className={CRM_LABEL}>Employment Status</label>
                <select
                  value={form.employment_status}
                  onChange={(e) => setForm({ ...form, employment_status: e.target.value as any })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {['Active', 'Onboarding', 'On Leave', 'Inactive'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Employment Type</label>
                <select
                  value={form.employment_type}
                  onChange={(e) => setForm({ ...form, employment_type: e.target.value as any })}
                  className={`${CRM_SELECT} w-full`}
                >
                  {['Full-Time', 'Contract', 'Intern', 'Part-Time'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={CRM_LABEL}>Onboarding Stage</label>
                <input
                  value={form.onboarding_stage}
                  onChange={(e) => setForm({ ...form, onboarding_stage: e.target.value })}
                  className={CRM_INPUT}
                />
              </div>
            </div>
          </FormSection>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={() => setModalOpen(false)} className={CRM_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={CRM_BTN_PRIMARY}>
              {editing ? 'Save Changes' : 'Create Profile'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
