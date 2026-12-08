import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookCheck,
  CheckCircle2,
  ClipboardCheck,
  Factory,
  FileCheck2,
  Search,
  Send,
  XOctagon,
} from 'lucide-react';
import {
  EmployeeRecord,
  IModuleStage,
  ManufacturingStation,
  UserRole,
} from '../types/training';
import {
  CURRICULUM_THRESHOLDS,
  evaluateIGurukulGate,
} from '../engine/evaluationEngine';
import { SkillQuadrantGlyph } from './SkillQuadrantGlyph';
import { MisPanel } from './MisPanel';

interface IModulePipelineViewProps {
  employees: EmployeeRecord[];
  stations: ManufacturingStation[];
  activeRole: UserRole;
  stageFilter: 'ALL' | 'ACTIVE_OJT' | 'GURUKUL' | 'STOP_WORK' | 'CERTIFIED';
  onUpdateGurukulScores: (
    employeeId: string,
    dexterityScore: number,
    classroomManualScore: number,
    daysInGurukul: number
  ) => void;
  onAssignMinifactory: (
    employeeId: string,
    stationId: string,
    supervisorName: string,
    shift: 'Shift A' | 'Shift B' | 'Shift C'
  ) => void;
  onUpdateOjtDays: (employeeId: string, days: number) => void;
  onLogHardCopySubmission: (employeeId: string) => void;
  onSubmitOnlineOjtMarks: (
    employeeId: string,
    marks: number,
    decision: 'PASS' | 'EXTEND_45' | 'STOP_WORK'
  ) => void;
  onSendHardReportToGurukul: (employeeId: string) => void;
  onAcceptHardReportGurukul: (employeeId: string) => void;
  onReEnrollFromStopWork: (employeeId: string) => void;
  onLaunchExam: (employeeId: string, module: 'I') => void;
}

const STAGE_META: Record<IModuleStage, { label: string; badge: string }> = {
  GURUKUL_CLASSROOM: { label: '5D GURUKUL CLS', badge: 'mis-badge-cyan' },
  MF_HANDOVER_READY: { label: 'ASSIGN MINIFACTORY', badge: 'mis-badge-blue' },
  OJT_FIRST_CHANCE: { label: 'OJT 45D (+10D)', badge: 'mis-badge-amber' },
  OJT_EXTENSION_SECOND_CHANCE: { label: 'OJT 90D (2ND EXT)', badge: 'mis-badge-orange' },
  OJT_PASSED_PENDING_BOOK: { label: 'REPORT → GURUKUL', badge: 'mis-badge-purple' },
  I_CERTIFIED: { label: 'I-CERTIFIED', badge: 'mis-badge-green' },
  STOP_WORK: { label: 'STOP WORK (>90D)', badge: 'mis-badge-red' },
};

export function IModulePipelineView({
  employees,
  stations,
  activeRole,
  stageFilter,
  onUpdateGurukulScores,
  onAssignMinifactory,
  onUpdateOjtDays,
  onLogHardCopySubmission,
  onSubmitOnlineOjtMarks,
  onSendHardReportToGurukul,
  onAcceptHardReportGurukul,
  onReEnrollFromStopWork,
  onLaunchExam,
}: IModulePipelineViewProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(employees[0]?.id || '');

  const filtered = useMemo(() => {
    return employees.filter((emp) => {
      const matchesSearch =
        !search.trim() ||
        emp.code.toLowerCase().includes(search.toLowerCase()) ||
        emp.name.toLowerCase().includes(search.toLowerCase()) ||
        emp.iProgress.batchNo.toLowerCase().includes(search.toLowerCase()) ||
        emp.line.toLowerCase().includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (stageFilter === 'GURUKUL') {
        return (
          emp.iProgress.stage === 'GURUKUL_CLASSROOM' ||
          emp.iProgress.stage === 'MF_HANDOVER_READY'
        );
      }
      if (stageFilter === 'ACTIVE_OJT') {
        return (
          emp.iProgress.stage === 'OJT_FIRST_CHANCE' ||
          emp.iProgress.stage === 'OJT_EXTENSION_SECOND_CHANCE' ||
          emp.iProgress.stage === 'OJT_PASSED_PENDING_BOOK'
        );
      }
      if (stageFilter === 'STOP_WORK') {
        return emp.iProgress.stage === 'STOP_WORK';
      }
      if (stageFilter === 'CERTIFIED') {
        return emp.iProgress.stage === 'I_CERTIFIED';
      }
      return true;
    });
  }, [employees, search, stageFilter]);

  const selectedEmployee =
    employees.find((e) => e.id === selectedId) || filtered[0] || employees[0];

  const [dexDraft, setDexDraft] = useState<string>(
    selectedEmployee?.iProgress.dexterityScore?.toString() ?? '92'
  );
  const [manualDraft, setManualDraft] = useState<string>(
    selectedEmployee?.iProgress.classroomManualScore?.toString() ?? '75'
  );
  const [daysDraft, setDaysDraft] = useState<string>(
    selectedEmployee?.iProgress.daysInGurukul.toString() ?? '5'
  );
  const [assignStationId, setAssignStationId] = useState<string>(
    selectedEmployee?.primaryStationId || stations[0]?.id || ''
  );
  const [assignShift, setAssignShift] = useState<'Shift A' | 'Shift B' | 'Shift C'>('Shift A');
  const [assignSupervisor, setAssignSupervisor] = useState<string>(
    selectedEmployee?.supervisorName || 'Rajesh Kulkarni'
  );
  const [onlineMarkDraft, setOnlineMarkDraft] = useState<string>(
    selectedEmployee?.iProgress.ojtOnlineMarks?.toString() ?? '82'
  );

  const handleSelectEmployee = (emp: EmployeeRecord) => {
    setSelectedId(emp.id);
    setDexDraft(emp.iProgress.dexterityScore?.toString() ?? '90');
    setManualDraft(emp.iProgress.classroomManualScore?.toString() ?? '70');
    setDaysDraft(emp.iProgress.daysInGurukul.toString());
    setAssignStationId(emp.primaryStationId);
    setAssignShift(emp.shift === 'Unassigned' ? 'Shift A' : emp.shift);
    setAssignSupervisor(
      emp.supervisorName && emp.supervisorName !== 'Pending MF Assignment'
        ? emp.supervisorName
        : 'Rajesh Kulkarni'
    );
    setOnlineMarkDraft(emp.iProgress.ojtOnlineMarks?.toString() ?? '80');
  };

  const selectedGate = selectedEmployee
    ? evaluateIGurukulGate(selectedEmployee.iProgress)
    : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-start">
      {/* Left 7 Cols: High-Density Operational Grid */}
      <MisPanel
        title="I-MODULE PIPELINE — BATCH, MINIFACTORY & 45+10D OJT"
        subtitle="Select any trainee to update scores, assign Minifactory, enter online OJT marks, or accept hard report"
        badge={
          <span className="mis-badge mis-badge-blue tabular-nums">{filtered.length} ROWS</span>
        }
        tools={
          <div className="relative">
            <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search batch, 6003, name..."
              className="pl-6 pr-2 py-1 text-[10px] w-44"
            />
          </div>
        }
        className="xl:col-span-7"
      >
        <div className="max-h-[620px] overflow-auto">
          <table className="mis-table">
            <thead>
              <tr>
                <th>Batch No</th>
                <th>Trainee / Minifactory</th>
                <th className="text-right">Dex / Cls</th>
                <th className="text-right">OJT Day</th>
                <th className="text-right">OJT Mark</th>
                <th>Stage</th>
                <th className="text-right">Matrix</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => {
                const isSelected = selectedEmployee?.id === emp.id;
                const ip = emp.iProgress;
                const stMeta = STAGE_META[ip.stage];
                return (
                  <tr
                    key={emp.id}
                    onClick={() => handleSelectEmployee(emp)}
                    className="cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? 'var(--row-hover)' : undefined,
                    }}
                  >
                    <td className="whitespace-nowrap">
                      <span className="mis-badge mis-badge-blue tabular-nums">
                        {ip.batchNo}
                      </span>
                    </td>
                    <td>
                      <div className="font-bold">
                        {emp.code} · {emp.name}
                      </div>
                      <div className="text-[9.5px] text-[var(--text-muted)]">
                        {ip.handoverLine || 'Unassigned (Gurukul)'} · {emp.shift}
                      </div>
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap font-bold">
                      {ip.dexterityScore ?? '—'}% / {ip.classroomCombinedScore ?? '—'}%
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap font-bold">
                      {ip.handoverDate ? `${ip.ojtDaysElapsed}d` : `G-${ip.daysInGurukul}/5`}
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap">
                      {ip.ojtOnlineMarks !== null ? (
                        <span
                          className={`mis-badge ${
                            ip.ojtOnlineMarks >= CURRICULUM_THRESHOLDS.iOjtOnlinePassMark
                              ? 'mis-badge-green'
                              : 'mis-badge-red'
                          }`}
                        >
                          {ip.ojtOnlineMarks}%
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td>
                      <span className={`mis-badge ${stMeta.badge}`}>{stMeta.label}</span>
                    </td>
                    <td className="text-right">
                      <SkillQuadrantGlyph
                        level={emp.skills[emp.primaryStationId] || 'NONE'}
                        size={16}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </MisPanel>

      {/* Right 5 Cols: Step-by-Step Control Workbench */}
      {selectedEmployee && (
        <MisPanel
          title={`TRAINEE WORKBENCH — ${selectedEmployee.code} ${selectedEmployee.name.toUpperCase()}`}
          badge={
            <span className="mis-badge mis-badge-blue tabular-nums">
              {selectedEmployee.iProgress.batchNo}
            </span>
          }
          className="xl:col-span-5"
          bodyClassName="divide-y divide-[var(--border)]"
        >
          {/* Identity & Batch Dates */}
          <div className="p-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold">
                Batch {selectedEmployee.iProgress.batchNo} ·{' '}
                {selectedEmployee.iProgress.batchStartDate} →{' '}
                {selectedEmployee.iProgress.batchEndDate} (5 Days)
              </div>
              <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
                {selectedEmployee.sex} · {selectedEmployee.age} yrs ·{' '}
                {selectedEmployee.experienceYears === 0
                  ? 'Fresher'
                  : `${selectedEmployee.experienceYears} yrs exp`}{' '}
                · {selectedEmployee.qualification}
              </div>
              <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
                Minifactory: {selectedEmployee.iProgress.handoverLine || 'Pending Test Pass'} ·
                Shift: {selectedEmployee.shift} · Sup: {selectedEmployee.supervisorName}
              </div>
            </div>
            <SkillQuadrantGlyph
              level={selectedEmployee.skills[selectedEmployee.primaryStationId] || 'NONE'}
              size={22}
            />
          </div>

          {/* Step 1: 5-Day Training & Post-5d Test */}
          <div className="p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="mis-panel-title">1. 5-DAY TRAINING &amp; TEST</span>
              <span
                className={`mis-badge ${
                  selectedGate?.allPassed ? 'mis-badge-green' : 'mis-badge-amber'
                }`}
              >
                {selectedGate?.allPassed ? 'TEST PASSED' : 'PENDING TEST'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <div>
                <label className="block mis-micro-label mb-0.5">Dex (&gt;=90)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={dexDraft}
                  onChange={(e) => setDexDraft(e.target.value)}
                  disabled={selectedEmployee.iProgress.stage !== 'GURUKUL_CLASSROOM'}
                  className="w-full px-1.5 py-1 text-[10.5px] font-bold tabular-nums disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block mis-micro-label mb-0.5">Manual Cls</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={manualDraft}
                  onChange={(e) => setManualDraft(e.target.value)}
                  disabled={selectedEmployee.iProgress.stage !== 'GURUKUL_CLASSROOM'}
                  className="w-full px-1.5 py-1 text-[10.5px] font-bold tabular-nums disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block mis-micro-label mb-0.5">Auto MCQ</label>
                <div
                  className="px-1.5 py-1 text-[10.5px] font-bold tabular-nums rounded-[4px] border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  {selectedEmployee.iProgress.classroomAutoScore !== null
                    ? `${selectedEmployee.iProgress.classroomAutoScore}%`
                    : 'N/A'}
                </div>
              </div>
              <div>
                <label className="block mis-micro-label mb-0.5">Comb (&gt;=60)</label>
                <div
                  className="px-1.5 py-1 text-[10.5px] font-bold tabular-nums rounded-[4px] border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  {selectedEmployee.iProgress.classroomCombinedScore !== null
                    ? `${selectedEmployee.iProgress.classroomCombinedScore}%`
                    : '—'}
                </div>
              </div>
            </div>

            {selectedEmployee.iProgress.stage === 'GURUKUL_CLASSROOM' && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGurukulScores(
                      selectedEmployee.id,
                      Number(dexDraft) || 0,
                      Number(manualDraft) || 0,
                      Math.min(5, Math.max(1, Number(daysDraft) || 5))
                    )
                  }
                  className="mis-btn mis-grad-blue"
                >
                  <ClipboardCheck className="w-3 h-3" />
                  Save &amp; Evaluate Test
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchExam(selectedEmployee.id, 'I')}
                  className="mis-btn mis-btn-secondary"
                >
                  Launch Auto MCQ
                </button>
              </div>
            )}

            {/* Post-Test Minifactory Assignment */}
            {selectedEmployee.iProgress.stage === 'MF_HANDOVER_READY' && (
              <div
                className="p-2 rounded-[4px] border space-y-1.5"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--blue)' }}
              >
                <div className="mis-micro-label" style={{ color: 'var(--blue)' }}>
                  2. POST-TEST MINIFACTORY ASSIGNMENT (STARTS 45D OJT)
                </div>
                <select
                  value={assignStationId}
                  onChange={(e) => setAssignStationId(e.target.value)}
                  className="w-full px-2 py-1 text-[10.5px]"
                >
                  {stations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.line} — {st.code} ({st.name})
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  <select
                    value={assignShift}
                    onChange={(e) =>
                      setAssignShift(e.target.value as 'Shift A' | 'Shift B' | 'Shift C')
                    }
                    className="px-2 py-1 text-[10.5px]"
                  >
                    <option value="Shift A">Shift A</option>
                    <option value="Shift B">Shift B</option>
                    <option value="Shift C">Shift C</option>
                  </select>
                  <input
                    type="text"
                    value={assignSupervisor}
                    onChange={(e) => setAssignSupervisor(e.target.value)}
                    placeholder="Shift Supervisor Name"
                    className="flex-1 px-2 py-1 text-[10.5px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onAssignMinifactory(
                        selectedEmployee.id,
                        assignStationId,
                        assignSupervisor.trim() || 'Rajesh Kulkarni',
                        assignShift
                      )
                    }
                    className="mis-btn mis-grad-blue"
                  >
                    <Factory className="w-3 h-3" />
                    Assign MF
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: 45d OJT + 10d Hard Copy Submission & Shift Supervisor Online Marks */}
          <div className="p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="mis-panel-title">
                3. 45D OJT (+10D HARD COPY) &amp; ONLINE MARKS
              </span>
              <span className="mis-badge mis-badge-amber tabular-nums">
                DAY {selectedEmployee.iProgress.ojtDaysElapsed} / 45+10D
              </span>
            </div>

            {selectedEmployee.iProgress.handoverDate && (
              <div className="grid grid-cols-3 gap-1.5 text-[9.5px] tabular-nums">
                <div
                  className="p-1.5 rounded-[4px] border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[var(--text-muted)]">OJT Start</div>
                  <div className="font-bold">{selectedEmployee.iProgress.handoverDate}</div>
                </div>
                <div
                  className="p-1.5 rounded-[4px] border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[var(--text-muted)]">45d Target</div>
                  <div className="font-bold">{selectedEmployee.iProgress.ojtDueDate45}</div>
                </div>
                <div
                  className="p-1.5 rounded-[4px] border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                >
                  <div className="text-[var(--text-muted)]">45+10d Due</div>
                  <div className="font-bold" style={{ color: 'var(--amber)' }}>
                    {selectedEmployee.iProgress.ojtSubmissionDeadline55}
                  </div>
                </div>
              </div>
            )}

            {(selectedEmployee.iProgress.stage === 'OJT_FIRST_CHANCE' ||
              selectedEmployee.iProgress.stage === 'OJT_EXTENSION_SECOND_CHANCE') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="mis-micro-label">Simulate OJT Clock:</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateOjtDays(selectedEmployee.id, 45)}
                      className="mis-btn mis-btn-secondary tabular-nums"
                    >
                      45d
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateOjtDays(selectedEmployee.id, 55)}
                      className="mis-btn mis-btn-secondary tabular-nums"
                    >
                      55d (45+10)
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateOjtDays(selectedEmployee.id, 91)}
                      className="mis-btn mis-btn-danger tabular-nums"
                    >
                      &gt;90d Stop
                    </button>
                  </div>
                </div>

                {!selectedEmployee.iProgress.hardCopySubmittedToSupervisor ? (
                  <button
                    type="button"
                    onClick={() => onLogHardCopySubmission(selectedEmployee.id)}
                    className="w-full mis-btn mis-grad-blue py-1.5"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Log Trainee Hard Copy OJT Submitted to Shift Supervisor
                  </button>
                ) : (
                  <div
                    className="p-2 rounded-[4px] border space-y-2"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="mis-micro-label">
                        Hard Copy Received ({selectedEmployee.iProgress.hardCopySubmittedDate}) · Enter Marks Online:
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={onlineMarkDraft}
                        onChange={(e) => setOnlineMarkDraft(e.target.value)}
                        className="w-20 px-2 py-1 text-[11px] font-extrabold tabular-nums text-right"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSubmitOnlineOjtMarks(
                            selectedEmployee.id,
                            Number(onlineMarkDraft) || 0,
                            'PASS'
                          )
                        }
                        className="mis-btn mis-grad-green py-1.5"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Save Mark &amp; Pass OJT
                      </button>
                      {selectedEmployee.iProgress.stage === 'OJT_FIRST_CHANCE' ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSubmitOnlineOjtMarks(
                              selectedEmployee.id,
                              Number(onlineMarkDraft) || 0,
                              'EXTEND_45'
                            )
                          }
                          className="mis-btn mis-btn-amber py-1.5"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          Not OK → 45d Ext
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onSubmitOnlineOjtMarks(
                              selectedEmployee.id,
                              Number(onlineMarkDraft) || 0,
                              'STOP_WORK'
                            )
                          }
                          className="mis-btn mis-btn-danger py-1.5"
                        >
                          <XOctagon className="w-3 h-3" />
                          Fail 90d → Stop Work
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedEmployee.iProgress.stage === 'STOP_WORK' && (
              <div
                className="p-2 rounded-[4px] border space-y-1.5"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  borderColor: 'rgba(239, 68, 68, 0.45)',
                }}
              >
                <div className="font-bold text-[10.5px]" style={{ color: 'var(--red)' }}>
                  {selectedEmployee.iProgress.stopWorkReason}
                </div>
                <button
                  type="button"
                  onClick={() => onReEnrollFromStopWork(selectedEmployee.id)}
                  className="mis-btn mis-btn-secondary"
                >
                  Re-Enroll in 5-Day Gurukul Refresher
                </button>
              </div>
            )}
          </div>

          {/* Step 4: Hard OJT Report to Gurukul -> Trainer Accepts -> Skill Matrix Level I */}
          <div className="p-2.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="mis-panel-title">
                4. HARD OJT REPORT → GURUKUL ACCEPT → SKILL MATRIX I
              </span>
              <span
                className={`mis-badge ${
                  selectedEmployee.iProgress.recordBookVerifiedByGurukul
                    ? 'mis-badge-green'
                    : 'mis-badge-muted'
                }`}
              >
                {selectedEmployee.iProgress.recordBookVerifiedByGurukul
                  ? 'ACCEPTED [Y]'
                  : 'PENDING'}
              </span>
            </div>

            {selectedEmployee.iProgress.stage === 'OJT_PASSED_PENDING_BOOK' && (
              <div className="space-y-1.5">
                {!selectedEmployee.iProgress.recordBookSubmittedBySupervisor && (
                  <button
                    type="button"
                    onClick={() => onSendHardReportToGurukul(selectedEmployee.id)}
                    className="w-full mis-btn mis-grad-blue py-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Hard Copy OJT Report to Gurukul (Shift Supervisor)
                  </button>
                )}
                {selectedEmployee.iProgress.recordBookSubmittedBySupervisor &&
                  !selectedEmployee.iProgress.recordBookVerifiedByGurukul && (
                    <button
                      type="button"
                      onClick={() => onAcceptHardReportGurukul(selectedEmployee.id)}
                      className="w-full mis-btn mis-grad-green py-1.5"
                    >
                      <BookCheck className="w-3.5 h-3.5" />
                      Accept Hard OJT Report (Gurukul Trainer) → Update Matrix Level I
                    </button>
                  )}
              </div>
            )}

            {selectedEmployee.iProgress.stage === 'I_CERTIFIED' && (
              <div className="px-2.5 py-1.5 rounded-[4px] mis-grad-green-bar flex items-center justify-between text-[10px]">
                <span>
                  REPORT ACCEPTED · ONLINE MARK {selectedEmployee.iProgress.ojtOnlineMarks}% · MATRIX UPDATED TO I
                </span>
                <span className="tabular-nums">
                  {selectedEmployee.iProgress.autoUpdatedDate}
                </span>
              </div>
            )}
          </div>
        </MisPanel>
      )}
    </div>
  );
}
