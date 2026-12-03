/**
 * @panoptesh/web-enterprise — Live PostgreSQL Domain Table & CRUD Panel
 *
 * Replaces static mock tables and static empty-state HTML with 100% live
 * PostgreSQL-backed tables + inline Create/Delete forms wired to:
 *   GET/POST   /api/domain/records/:tableKey
 *   DELETE     /api/domain/records/:tableKey/:id
 */

import { h, type FC } from '@panoptesh/ui';
import { DYNAMIC_DOMAIN_TABLE_REGISTRY } from '@panoptesh/db';
import type { LiveScreenStateSnapshot } from '../live-workbench-hydrator.js';

export interface ExternalAppLauncher {
  readonly label: string;
  readonly url: string;
  readonly badge: string;
}

export interface LivePgDomainTableProps {
  readonly tableKey: string;
  readonly liveState?: LiveScreenStateSnapshot;
  readonly title: string;
  readonly subtitle?: string;
  readonly submitLabel?: string;
  readonly extraColumns?: readonly { readonly key: string; readonly label: string }[];
  readonly filterColumn?: string;
  readonly filterValue?: string;
  readonly externalLauncher?: ExternalAppLauncher;
}

function formatLocalDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatCellValue(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (v instanceof Date) return formatLocalDateYmd(v);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function formatPkPart(v: unknown, type: 'uuid' | 'text' | 'date'): string {
  if (v instanceof Date) return formatLocalDateYmd(v);
  if (type === 'date' && typeof v === 'string' && v.length >= 10) {
    // Handle ISO timestamps serialized from PG DATE columns cleanly
    const parsed = new Date(v);
    if (!Number.isNaN(parsed.getTime()) && v.includes('T')) {
      return formatLocalDateYmd(parsed);
    }
    return v.slice(0, 10);
  }
  return String(v ?? '');
}

export const LivePgDomainTable: FC<LivePgDomainTableProps> = ({
  tableKey,
  liveState,
  title,
  subtitle,
  submitLabel = 'Save to PostgreSQL',
  extraColumns,
  filterColumn,
  filterValue,
  externalLauncher,
}) => {
  const def = DYNAMIC_DOMAIN_TABLE_REGISTRY[tableKey];
  const allRows = liveState?.pgTables?.[tableKey] ?? [];
  const rows =
    filterColumn && filterValue
      ? allRows.filter((r) => String(r[filterColumn] ?? '') === filterValue)
      : allRows;
  const todayIso = liveState?.businessDate || formatLocalDateYmd(new Date());

  if (!def) {
    return (
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
        Unregistered PostgreSQL table key: <code>{tableKey}</code>
      </div>
    );
  }

  const displayCols =
    extraColumns && extraColumns.length > 0
      ? extraColumns
      : def.fields.map((f) => ({ key: f.column, label: f.label }));

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
      data-pg-domain-panel={tableKey}
    >
      {externalLauncher ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              {externalLauncher.badge}
            </span>
            <span className="font-semibold text-indigo-950">{externalLauncher.label}</span>
          </div>
          <a
            href={externalLauncher.url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded bg-indigo-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-800"
          >
            Open Live App ({externalLauncher.url}) →
          </a>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="text-[11px] text-slate-500">
            {subtitle ??
              `Live PostgreSQL table public.${def.tableName}${
                filterColumn && filterValue ? ` · filtered: ${filterColumn}=${filterValue}` : ''
              }`}
          </p>
        </div>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
          PostgreSQL Live · {rows.length} {rows.length === 1 ? 'row' : 'rows'}
        </span>
      </div>

      {/* Inline Add-Record Form wired directly to POST /api/domain/records/:tableKey */}
      {def.readOnly ? (
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2 text-xs text-slate-600">
          <span>Immutable system-generated records — direct manual creation and deletion are disabled.</span>
          <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
            Read-Only Audit Trail
          </span>
        </div>
      ) : (
        <form
          method="POST"
          action={`/api/domain/records/${tableKey}`}
          data-pg-crud-form="true"
          data-pg-endpoint={`/api/domain/records/${tableKey}`}
          className="grid grid-cols-1 gap-2 border-b border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {def.fields.map((field) => {
            if (filterColumn && filterValue && filterColumn === field.column) {
              return (
                <div key={field.column} className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                  <span>{field.label} (Locked)</span>
                  <input type="hidden" name={field.column} value={filterValue} />
                  <span className="inline-flex items-center rounded border border-slate-300 bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700">
                    {filterValue}
                  </span>
                </div>
              );
            }

            const effectiveDefault =
              field.type === 'date'
                ? todayIso
                : (field.defaultValue ?? '');

            if (field.fkLookup) {
              const lookupRows = liveState?.pgTables?.[field.fkLookup.tableKey] ?? [];
              return (
                <label key={field.column} className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                  <span>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                  <select
                    name={field.column}
                    defaultValue=""
                    required={lookupRows.length > 0 ? Boolean(field.required) : false}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                  >
                    <option value="">-- Select {field.label} --</option>
                    {lookupRows.map((lr, lIdx) => {
                      const val = String(lr[field.fkLookup!.valueColumn] ?? '');
                      const lbl = String(lr[field.fkLookup!.labelColumn] ?? val.slice(0, 8));
                      return (
                        <option key={val || String(lIdx)} value={val}>
                          {lbl} ({val.slice(0, 8)})
                        </option>
                      );
                    })}
                  </select>
                </label>
              );
            }

            if (field.type === 'boolean') {
              return (
                <label key={field.column} className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                  <span>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </span>
                  <select
                    name={field.column}
                    defaultValue={effectiveDefault === 'true' ? 'true' : 'false'}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                  >
                    <option value="false">false</option>
                    <option value="true">true</option>
                  </select>
                </label>
              );
            }

            return (
              <label key={field.column} className="flex flex-col gap-1 text-[11px] font-medium text-slate-700">
                <span>
                  {field.label}
                  {field.required ? ' *' : ''}
                </span>
                {field.type === 'select' && field.options ? (
                  <select
                    name={field.column}
                    defaultValue={effectiveDefault || field.options[0] || ''}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                  >
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={field.column}
                    type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                    step={field.type === 'number' ? 'any' : undefined}
                    required={Boolean(field.required)}
                    defaultValue={effectiveDefault}
                    placeholder={field.label}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                  />
                )}
              </label>
            );
          })}
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              + {submitLabel}
            </button>
          </div>
        </form>
      )}

      {/* Live PostgreSQL Rows Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-[11px] uppercase text-slate-600">
            <tr>
              {displayCols.map((col) => (
                <th key={col.key} className="px-3 py-2 font-semibold">
                  {col.label}
                </th>
              ))}
              <th className="px-3 py-2 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={displayCols.length + 1} className="px-3 py-5 text-center text-slate-400">
                  0 rows in <code>public.{def.tableName}</code>
                  {filterColumn && filterValue ? ` matching ${filterColumn}=${filterValue}` : ''}. Submit the form above to persist a live record.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const pkVal =
                  def.compositePk && def.compositePk.length > 0
                    ? def.compositePk.map((p) => formatPkPart(row[p.column], p.type)).join('::')
                    : formatPkPart(row[def.pkColumn] ?? idx, def.pkType ?? 'uuid');
                return (
                  <tr key={`${pkVal}-${idx}`} className="hover:bg-slate-50">
                    {displayCols.map((col) => (
                      <td key={col.key} className="px-3 py-2 font-mono text-[11px] text-slate-800">
                        {formatCellValue(row[col.key])}
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right">
                      {def.readOnly ? (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Read-Only Audit Trail
                        </span>
                      ) : def.appendOnly ? (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          Append-Only
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-pg-delete-url={`/api/domain/records/${tableKey}/${encodeURIComponent(pkVal)}`}
                          className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
