import { useMemo, useState } from 'react';
import { Download, Maximize2, Search, ShieldAlert, X, XOctagon } from 'lucide-react';
import {
  EmployeeRecord,
  ManufacturingStation,
  SkillLevel,
} from '../types/training';
import {
  getHighestSkillLevel,
  isClearedForStation,
} from '../engine/evaluationEngine';
import { exportSkillMatrixExcel } from '../utils/excelUtils';
import { SkillQuadrantGlyph } from './SkillQuadrantGlyph';
import { MisPanel } from './MisPanel';

interface SkillMatrixViewProps {
  employees: EmployeeRecord[];
  stations: ManufacturingStation[];
  globalLineFilter: string;
}

export function SkillMatrixView({
  employees,
  stations,
  globalLineFilter,
}: SkillMatrixViewProps) {
  const [search, setSearch] = useState('');
  const [popoutOpen, setPopoutOpen] = useState(false);

  const visibleStations = useMemo(
    () =>
      globalLineFilter === 'ALL'
        ? stations
        : stations.filter((s) => s.line === globalLineFilter),
    [stations, globalLineFilter]
  );

  const filteredEmployees = useMemo(() => {
    if (!search.trim()) return employees;
    const q = search.toLowerCase();
    return employees.filter(
      (emp) =>
        emp.code.toLowerCase().includes(q) || emp.name.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const renderMatrixTable = (expanded = false) => (
    <table className={`mis-table ${expanded ? 'mis-table-expanded' : ''}`}>
      <thead>
        <tr>
          <th
            className="sticky left-0 z-20"
            style={{
              backgroundColor: 'var(--tbl-head)',
              borderRight: '1px solid var(--border)',
              minWidth: expanded ? '230px' : '195px',
            }}
          >
            Operator (Code / Name / Shift)
          </th>
          <th
            className="text-center"
            style={{ borderRight: '1px solid var(--border)' }}
          >
            Peak
          </th>
          {visibleStations.map((st) => (
            <th
              key={st.id}
              style={{
                backgroundColor: st.isCritical ? 'var(--sun-bg)' : 'var(--tbl-head)',
                borderRight: '1px solid var(--border)',
                minWidth: expanded ? '145px' : '125px',
              }}
            >
              <div className="flex items-center gap-1 font-extrabold text-[var(--text-main)]">
                {st.code}
                {st.isCritical && (
                  <ShieldAlert
                    className="w-3 h-3 shrink-0"
                    style={{ color: 'var(--amber)' }}
                  />
                )}
              </div>
              <div className="text-[9px] font-normal normal-case text-[var(--text-muted)] truncate max-w-[130px]">
                {st.name}
              </div>
              <div className="text-[8.5px] mt-0.5">
                {st.isCritical ? (
                  <span style={{ color: 'var(--amber)' }}>
                    CRITICAL · MIN {st.requiredMinLevel}
                  </span>
                ) : (
                  <span>STD · MIN {st.requiredMinLevel}</span>
                )}
              </div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filteredEmployees.map((emp) => {
          const isStopWork = emp.iProgress.stage === 'STOP_WORK';
          const highest = getHighestSkillLevel(emp);
          return (
            <tr
              key={emp.id}
              style={{
                backgroundColor: isStopWork ? 'rgba(239, 68, 68, 0.08)' : undefined,
              }}
            >
              <td
                className="sticky left-0 z-10"
                style={{
                  backgroundColor: isStopWork ? 'var(--bg-card)' : 'var(--bg-panel)',
                  borderRight: '1px solid var(--border)',
                }}
              >
                <div className="font-bold">
                  <span className="tabular-nums text-[var(--text-muted)] mr-1">
                    {emp.code}
                  </span>
                  {emp.name}
                </div>
                <div className="text-[9px] text-[var(--text-muted)]">
                  {emp.shift} · {emp.line}
                </div>
                {isStopWork && (
                  <div className="mt-0.5">
                    <span className="mis-badge mis-badge-red">
                      <XOctagon className="w-2.5 h-2.5" />
                      STOP WORK (&gt;90D)
                    </span>
                  </div>
                )}
              </td>
              <td
                className="text-center"
                style={{ borderRight: '1px solid var(--border)' }}
              >
                <SkillQuadrantGlyph level={highest} size={expanded ? 20 : 17} />
              </td>
              {visibleStations.map((st) => {
                const level: SkillLevel = emp.skills[st.id] || 'NONE';
                const clearance = isClearedForStation(emp, st);
                const isPrimary = emp.primaryStationId === st.id;
                return (
                  <td
                    key={st.id}
                    title={clearance.reason}
                    style={{
                      backgroundColor: st.isCritical ? 'var(--sun-bg)' : undefined,
                      borderRight: '1px solid var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <SkillQuadrantGlyph level={level} size={expanded ? 19 : 16} />
                      {isPrimary && level === 'NONE' && !isStopWork && (
                        <span className="mis-badge mis-badge-amber tabular-nums">
                          OJT {emp.iProgress.ojtDaysElapsed}d
                        </span>
                      )}
                      {st.isCritical && clearance.cleared && (
                        <span className="mis-badge mis-badge-green">OK</span>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <td
            className="sticky left-0 z-20"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderRight: '1px solid var(--border)',
            }}
          >
            STATION QUALIFIED HEADCOUNT
          </td>
          <td
            className="text-center tabular-nums"
            style={{ borderRight: '1px solid var(--border)' }}
          >
            {filteredEmployees.length} OPS
          </td>
          {visibleStations.map((st) => {
            const qualified = filteredEmployees.filter(
              (emp) => isClearedForStation(emp, st).cleared
            ).length;
            const lowBuffer = st.isCritical && qualified < 2;
            return (
              <td
                key={st.id}
                className="tabular-nums"
                style={{ borderRight: '1px solid var(--border)' }}
              >
                <span
                  className={`mis-badge ${
                    lowBuffer ? 'mis-badge-amber' : 'mis-badge-green'
                  }`}
                >
                  {qualified} CLEARED {lowBuffer ? '· LOW' : ''}
                </span>
              </td>
            );
          })}
        </tr>
      </tfoot>
    </table>
  );

  return (
    <div className="space-y-2">
      {/* Compact Legend Banner */}
      <div
        className="px-2.5 py-1.5 rounded-[5px] border flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-wrap items-center gap-3 text-[10px]">
          <span className="inline-flex items-center gap-1">
            <SkillQuadrantGlyph level="I" size={14} showLabel={false} />
            <strong>I</strong> Under Supervision (OJT Book [Y])
          </span>
          <span className="inline-flex items-center gap-1">
            <SkillQuadrantGlyph level="L" size={14} showLabel={false} />
            <strong>L</strong> Independent (1-Wk TPM + 60%)
          </span>
          <span className="inline-flex items-center gap-1">
            <SkillQuadrantGlyph level="O" size={14} showLabel={false} />
            <strong>O</strong> Critical Station (75% + 30d)
          </span>
          <span className="inline-flex items-center gap-1">
            <SkillQuadrantGlyph level="U" size={14} showLabel={false} />
            <strong>U</strong> Master Trainer (80% + Kaizen)
          </span>
        </div>

        <span className="mis-badge mis-badge-amber">
          YELLOW COLUMNS = CRITICAL STATIONS (MIN LEVEL O)
        </span>
      </div>

      {/* Main Matrix Panel */}
      <MisPanel
        title="LIVE AUTO-UPDATED SHOPFLOOR I-L-O-U SKILL MATRIX"
        badge={
          <span className="mis-badge mis-badge-blue tabular-nums">
            {filteredEmployees.length} × {visibleStations.length} GRID
          </span>
        }
        tools={
          <>
            <div className="relative">
              <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter code / name..."
                className="pl-6 pr-2 py-1 text-[10px] w-40"
              />
            </div>
            <button
              type="button"
              onClick={() => setPopoutOpen(true)}
              className="mis-btn mis-btn-secondary"
            >
              <Maximize2 className="w-3 h-3" />
              Popout
            </button>
            <button
              type="button"
              onClick={() => exportSkillMatrixExcel(filteredEmployees, visibleStations)}
              className="mis-btn mis-grad-green"
            >
              <Download className="w-3 h-3" />
              Export .xlsx
            </button>
          </>
        }
      >
        <div className="max-h-[560px] overflow-auto">{renderMatrixTable(false)}</div>
      </MisPanel>

      {/* Expanded Popout Modal (11.5px table cells) */}
      {popoutOpen && (
        <div className="mis-modal-backdrop" onClick={() => setPopoutOpen(false)}>
          <div
            className="mis-modal w-[96vw] max-w-[1520px] max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mis-modal-header">
              <div className="flex items-center gap-2">
                <span className="mis-panel-title">
                  EXPANDED I-L-O-U SHOPFLOOR SKILL MATRIX
                </span>
                <span className="mis-badge mis-badge-green tabular-nums">
                  {filteredEmployees.length} OPERATORS · {visibleStations.length} STATIONS
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportSkillMatrixExcel(filteredEmployees, visibleStations)}
                  className="mis-btn mis-grad-green"
                >
                  <Download className="w-3 h-3" />
                  Export .xlsx
                </button>
                <button
                  type="button"
                  onClick={() => setPopoutOpen(false)}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="overflow-auto flex-1">{renderMatrixTable(true)}</div>
            <div className="mis-modal-footer">
              <button
                type="button"
                onClick={() => setPopoutOpen(false)}
                className="mis-btn mis-btn-secondary"
              >
                Close Expanded Matrix
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
