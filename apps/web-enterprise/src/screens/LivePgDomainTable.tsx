/**
 * @panoptesh/web-enterprise — Live PostgreSQL Domain Table & CRUD Panel
 *
 * Replaces static mock tables and static empty-state HTML with 100% live
 * PostgreSQL-backed tables + inline Create/Delete forms wired to:
 *   GET/POST   /api/domain/records/:tableKey
 *   DELETE     /api/domain/records/:tableKey/:id
 */

import {
  h,
  stripMarkdownSyntax,
  humanizeEnum,
  isRawUuid,
  formatDisplayRef,
  sanitizeOperationalText,
  type FC,
} from '@panoptesh/ui';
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
  readonly showSectionLabel?: boolean;
}

function formatLocalDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatCellValue(v: unknown): { display: string; rawTitle?: string; isNumeric?: boolean } {
  if (v === null || v === undefined || v === '') return { display: '—' };
  if (typeof v === 'boolean') return { display: v ? 'Yes' : 'No' };
  if (typeof v === 'number') return { display: String(v), isNumeric: true };
  if (v instanceof Date) return { display: formatLocalDateYmd(v) };
  if (typeof v === 'object') return { display: JSON.stringify(v) };
  const s = String(v).trim();
  if (s === 'true') return { display: 'Yes' };
  if (s === 'false') return { display: 'No' };
  if (isRawUuid(s)) {
    return { display: formatDisplayRef(s), rawTitle: s };
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    return { display: s, isNumeric: true };
  }
  if (/^[A-Z0-9_]{3,}$/.test(s)) {
    return { display: humanizeEnum(s), rawTitle: s };
  }
  return { display: sanitizeOperationalText(formatDisplayRef(s)) || s };
}

function formatPkPart(v: unknown, type: 'uuid' | 'text' | 'date'): string {
  if (v instanceof Date) return formatLocalDateYmd(v);
  if (type === 'date' && typeof v === 'string' && v.length >= 10) {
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
  submitLabel = 'Save Record',
  extraColumns,
  filterColumn,
  filterValue,
  externalLauncher,
  showSectionLabel = false,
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
      <div style="padding:12px 14px;border-radius:var(--radius-md);background:var(--status-warn-bg);color:var(--status-warn-text);font-size:12.5px;">
        Dataset unavailable: {tableKey}
      </div>
    );
  }

  const cleanTitle = stripMarkdownSyntax(title)
    .replace(/\s*\(PostgreSQL\)/gi, '')
    .replace(/\s*\(public\.[^)]+\)/gi, '')
    .trim();
  const cleanSubtitle = subtitle ? sanitizeOperationalText(subtitle) : undefined;
  const cleanSubmitLabel = submitLabel.replace(/\s+to\s+PostgreSQL/gi, '').replace(/\s+in\s+PostgreSQL/gi, '').trim() || 'Save Record';

  const displayCols =
    extraColumns && extraColumns.length > 0
      ? extraColumns
      : def.fields.map((f) => ({ key: f.column, label: stripMarkdownSyntax(f.label) }));

  return (
    <div
      style="background:var(--surface-1);border:1px solid var(--border-hairline);border-radius:var(--radius-md);overflow:hidden;box-shadow:var(--shadow-card);"
      data-pg-domain-panel={tableKey}
    >
      {externalLauncher ? (
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:var(--surface-2);border-bottom:1px solid var(--border-hairline);font-size:12.5px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="padding:2px 8px;border-radius:4px;background:var(--accent-primary-bg);color:var(--accent-primary);font-size:11.5px;font-weight:600;">
              {externalLauncher.badge}
            </span>
            <span style="font-weight:500;color:var(--text-primary);">{externalLauncher.label}</span>
          </div>
          <a
            href={externalLauncher.url}
            target="_blank"
            rel="noopener noreferrer"
            class="neon-row-btn neon-row-btn--accent"
            style="text-decoration:none;"
          >
            Open App →
          </a>
        </div>
      ) : null}

      {/* Crisp 1-Line Utility Toolbar + Collapsible On-Demand Create Form */}
      {!def.readOnly ? (
        <details class="neon-form-disclosure" style="margin:0;border:none;border-bottom:1px solid var(--border-hairline);border-radius:0;">
          <summary style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:9px 16px;background:var(--surface-2);list-style:none;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;">
              {showSectionLabel && cleanTitle ? (
                <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">{cleanTitle}</span>
              ) : null}
              <span class="font-mono" style="font-size:11.5px;color:var(--text-secondary);background:var(--surface-1);padding:2px 9px;border-radius:9999px;border:1px solid var(--border-hairline);">
                {rows.length} {rows.length === 1 ? 'record' : 'records'}
              </span>
              {showSectionLabel && cleanSubtitle ? (
                <span style="font-size:11.5px;color:var(--text-muted);">{cleanSubtitle}</span>
              ) : null}
            </div>
            <span class="neon-row-btn neon-row-btn--accent" style="font-size:12px;font-weight:600;">
              + {cleanSubmitLabel}
            </span>
          </summary>
          <div class="neon-form-disclosure-body" style="background:var(--surface-1);">
            <form
              method="POST"
              action={`/api/domain/records/${tableKey}`}
              data-pg-crud-form="true"
              data-pg-endpoint={`/api/domain/records/${tableKey}`}
              class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              {def.fields.map((field) => {
                if (filterColumn && filterValue && filterColumn === field.column) {
                  return (
                    <div key={field.column} class="neon-field">
                      <label>{field.label}</label>
                      <input type="hidden" name={field.column} value={filterValue} />
                      <span class="font-mono" style="padding:7px 10px;border-radius:var(--radius-sm);background:var(--surface-2);border:1px solid var(--border-hairline);font-size:12.5px;color:var(--text-secondary);">
                        {humanizeEnum(filterValue)}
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
                    <div key={field.column} class="neon-field">
                      <label>
                        {field.label}
                        {field.required ? ' *' : ''}
                      </label>
                      <select
                        name={field.column}
                        defaultValue=""
                        required={lookupRows.length > 0 ? Boolean(field.required) : false}
                      >
                        <option value="">Select {field.label}...</option>
                        {lookupRows.map((lr, lIdx) => {
                          const val = String(lr[field.fkLookup!.valueColumn] ?? '');
                          const lbl = String(lr[field.fkLookup!.labelColumn] ?? formatDisplayRef(val));
                          return (
                            <option key={val || String(lIdx)} value={val}>
                              {lbl}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  );
                }

                if (field.type === 'boolean') {
                  return (
                    <div key={field.column} class="neon-field">
                      <label>
                        {field.label}
                        {field.required ? ' *' : ''}
                      </label>
                      <select
                        name={field.column}
                        defaultValue={effectiveDefault === 'true' ? 'true' : 'false'}
                      >
                        <option value="false">No</option>
                        <option value="true">Yes</option>
                      </select>
                    </div>
                  );
                }

                return (
                  <div key={field.column} class="neon-field">
                    <label>
                      {field.label}
                      {field.required ? ' *' : ''}
                    </label>
                    {field.type === 'select' && field.options ? (
                      <select
                        name={field.column}
                        defaultValue={effectiveDefault || field.options[0] || ''}
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {humanizeEnum(opt)}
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
                      />
                    )}
                  </div>
                );
              })}
              <div style="display:flex;align-items:flex-end;">
                <button type="submit" class="btn btn-primary w-full" style="min-height:36px;">
                  {cleanSubmitLabel}
                </button>
              </div>
            </form>
          </div>
        </details>
      ) : (
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:9px 16px;background:var(--surface-2);border-bottom:1px solid var(--border-hairline);">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;">
            {showSectionLabel && cleanTitle ? (
              <span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">{cleanTitle}</span>
            ) : null}
            <span class="font-mono" style="font-size:11.5px;color:var(--text-secondary);background:var(--surface-1);padding:2px 9px;border-radius:9999px;border:1px solid var(--border-hairline);">
              {rows.length} {rows.length === 1 ? 'record' : 'records'}
            </span>
          </div>
          <span style="font-size:11.5px;color:var(--text-muted);">Read-Only Ledger</span>
        </div>
      )}

      {/* Live Records Table */}
      <div class="neon-responsive-table-wrap">
        <table class="neon-table">
          <thead>
            <tr>
              {displayCols.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
              <th style="text-align:right;">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={displayCols.length + 1} style="padding:24px 16px;text-align:center;color:var(--text-muted);font-size:13px;">
                  No records yet.{!def.readOnly ? ' Expand the form above to add a record.' : ''}
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const pkVal =
                  def.compositePk && def.compositePk.length > 0
                    ? def.compositePk.map((p) => formatPkPart(row[p.column], p.type)).join('::')
                    : formatPkPart(row[def.pkColumn] ?? idx, def.pkType ?? 'uuid');
                return (
                  <tr key={`${pkVal}-${idx}`} data-record-id={pkVal}>
                    {displayCols.map((col) => {
                      const cell = formatCellValue(row[col.key]);
                      return (
                        <td
                          key={col.key}
                          class={cell.isNumeric ? 'num-col' : undefined}
                          title={cell.rawTitle}
                        >
                          {cell.display}
                        </td>
                      );
                    })}
                    <td style="text-align:right;">
                      {def.readOnly ? (
                        <span style="font-size:11.5px;color:var(--text-muted);">Read-Only</span>
                      ) : def.appendOnly ? (
                        <span style="font-size:11.5px;color:var(--text-muted);">Locked</span>
                      ) : (
                        <button
                          type="button"
                          data-pg-delete-url={`/api/domain/records/${tableKey}/${encodeURIComponent(pkVal)}`}
                          class="neon-row-btn"
                          style="color:var(--status-crit-text);"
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
