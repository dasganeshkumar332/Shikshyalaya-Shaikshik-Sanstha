import React from 'react';
import { Check, Lock, ShieldCheck, Ban } from 'lucide-react';
import { AdminPermissionKey, AdminPermissions } from '../../types';
import {
  ADMIN_PERMISSION_DEFINITIONS,
  ADMIN_PERMISSION_PRESETS,
  EMPTY_ADMIN_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
  countEnabledPermissions,
} from '../../utils/adminPermissions';

interface AdminPermissionsEditorProps {
  value: AdminPermissions;
  onChange: (next: AdminPermissions) => void;
  disabled?: boolean;
}

export const AdminPermissionsEditor: React.FC<AdminPermissionsEditorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const { enabled, total, isFullAccess } = countEnabledPermissions(value);
  const sectionDefs = ADMIN_PERMISSION_DEFINITIONS.filter((d) => d.group === 'sections');
  const actionDefs = ADMIN_PERMISSION_DEFINITIONS.filter((d) => d.group === 'actions');

  const toggleKey = (key: AdminPermissionKey) => {
    if (disabled) return;
    onChange({
      ...value,
      [key]: !value[key],
    });
  };

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div>
          <div className="flex items-center gap-1.5 font-bold text-[#12315A] text-xs sm:text-sm">
            <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
            <span>What This Admin Can &amp; Cannot Do</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tick only the sections and actions you want this administrator to access.
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold self-start sm:self-center shrink-0 ${
            isFullAccess
              ? 'bg-amber-100 text-amber-900 border border-amber-300'
              : enabled === 0
              ? 'bg-rose-100 text-rose-800 border border-rose-200'
              : 'bg-blue-100 text-blue-900 border border-blue-200'
          }`}
        >
          {isFullAccess ? `Full Access (${total}/${total})` : `${enabled} of ${total} Allowed`}
        </span>
      </div>

      {/* Quick Role Presets */}
      {!disabled && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Quick Role Presets
            </span>
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onChange({ ...FULL_ADMIN_PERMISSIONS })}
                className="text-blue-700 hover:underline cursor-pointer"
              >
                Select All
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => onChange({ ...EMPTY_ADMIN_PERMISSIONS })}
                className="text-rose-600 hover:underline cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ADMIN_PERMISSION_PRESETS.map((preset) => {
              const isMatch = ADMIN_PERMISSION_DEFINITIONS.every(
                (d) => Boolean(value[d.key]) === Boolean(preset.permissions[d.key])
              );
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange({ ...preset.permissions })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    isMatch
                      ? 'bg-[#12315A] text-white border-[#12315A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Capabilities */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
          Allowed Actions (Across Checked Sections)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {actionDefs.map((def) => {
            const checked = Boolean(value[def.key]);
            return (
              <label
                key={def.key}
                className={`p-2.5 rounded-xl border flex items-start gap-2 transition-colors ${
                  disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  checked
                    ? def.sensitive
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleKey(def.key)}
                  className="mt-0.5 rounded border-slate-300 text-[#12315A] focus:ring-blue-500 w-4 h-4 shrink-0 cursor-pointer"
                />
                <div className="min-w-0">
                  <div className="font-bold text-[11px] leading-snug flex items-center gap-1">
                    {checked ? (
                      <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                    ) : (
                      <Ban className="w-3 h-3 text-slate-400 shrink-0" />
                    )}
                    <span>{def.label}</span>
                  </div>
                  <p className="text-[10px] opacity-80 leading-snug mt-0.5">{def.description}</p>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Dashboard Sections */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
          Allowed Dashboard Sections
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {sectionDefs.map((def) => {
            const checked = Boolean(value[def.key]);
            return (
              <label
                key={def.key}
                className={`p-2.5 rounded-xl border flex items-start gap-2 transition-colors ${
                  disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  checked
                    ? 'bg-white border-blue-300 text-slate-900 shadow-2xs'
                    : 'bg-slate-100/70 border-slate-200 text-slate-500 hover:bg-white'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggleKey(def.key)}
                  className="mt-0.5 rounded border-slate-300 text-[#12315A] focus:ring-blue-500 w-4 h-4 shrink-0 cursor-pointer"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[11px] leading-snug">{def.label}</span>
                    {def.sensitive && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                        <Lock className="w-2.5 h-2.5" />
                        Sensitive
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] opacity-80 leading-snug mt-0.5">{def.description}</p>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
