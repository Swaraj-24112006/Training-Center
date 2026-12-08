import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  EyeOff,
  Factory,
  FileCheck2,
  Maximize2,
  Plus,
  Search,
  Send,
  ShieldAlert,
  X,
  XOctagon,
} from 'lucide-react';
import {
  AuditLogEntry,
  EmployeeRecord,
  IModuleStage,
  ManufacturingStation,
} from '../types/training';
import {
  CURRICULUM_THRESHOLDS,
  isClearedForStation,
} from '../engine/evaluationEngine';
import { exportTraineeLifecycleExcel } from '../utils/excelUtils';
import { SkillQuadrantGlyph } from './SkillQuadrantGlyph';
import { MisPanel } from './MisPanel';

interface OverviewAndFlowViewProps {
  employees: EmployeeRecord[];
  stations: ManufacturingStation[];
  allStations: ManufacturingStation[];
  auditLogs: AuditLogEntry[];
  onNavigate: (tab: 'overview' | 'i-module' | 'lou-modules' | 'exams' | 'matrix') => void;
  onOpenNewBatch: () => void;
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
  onLogHardCopySubmission: (employeeId: string) => void;
  onSubmitOnlineOjtMarks: (
    employeeId: string,
    marks: number,
    decision: 'PASS' | 'EXTEND_45' | 'STOP_WORK'
  ) => void;
  onSendHardReportToGurukul: (employeeId: string) => void;
  onAcceptHardReportGurukul: (employeeId: string) => void;
  onLaunchExam: (employeeId: string, module: 'I') => void;
}

const STAGE_META: Record<IModuleStage, { label: string; badge: string }> = {
  GURUKUL_CLASSROOM: { label: '1. 5d Gurukul Training', badge: 'mis-badge-cyan' },
  MF_HANDOVER_READY: { label: '2. Test Passed · Assign MF', badge: 'mis-badge-blue' },
  OJT_FIRST_CHANCE: { label: '3. 45d OJT (+10d Report)', badge: 'mis-badge-amber' },
  OJT_EXTENSION_SECOND_CHANCE: { label: '3b. 90d OJT Extension', badge: 'mis-badge-orange' },
  OJT_PASSED_PENDING_BOOK: { label: '4. Report → Gurukul', badge: 'mis-badge-purple' },
  I_CERTIFIED: { label: '5. Matrix Updated (I)', badge: 'mis-badge-green' },
  STOP_WORK: { label: 'STOP WORK (>90d)', badge: 'mis-badge-red' },
};

type QuickActionModal =
  | { type: 'TEST'; employee: EmployeeRecord }
  | { type: 'ASSIGN_MF'; employee: EmployeeRecord }
  | { type: 'ONLINE_MARKS'; employee: EmployeeRecord }
  | null;

export function OverviewAndFlowView({
  employees,
  stations,
  allStations,
  auditLogs,
  onNavigate,
  onOpenNewBatch,
  onUpdateGurukulScores,
  onAssignMinifactory,
  onLogHardCopySubmission,
  onSubmitOnlineOjtMarks,
  onSendHardReportToGurukul,
  onAcceptHardReportGurukul,
  onLaunchExam,
}: OverviewAndFlowViewProps) {
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | IModuleStage>('ALL');
  const [popoutOpen, setPopoutOpen] = useState(false);
  const [showPhotoRef, setShowPhotoRef] = useState(false);
  const [quickModal, setQuickModal] = useState<QuickActionModal>(null);

  // Quick Modal form drafts
  const [dexInput, setDexInput] = useState('92');
  const [clsInput, setClsInput] = useState('76');
  const [mfStationId, setMfStationId] = useState(
    allStations.find((s) => !s.isCritical)?.id || allStations[0]?.id || ''
  );
  const [mfShift, setMfShift] = useState<'Shift A' | 'Shift B' | 'Shift C'>('Shift A');
  const [mfSupervisor, setMfSupervisor] = useState('Rajesh Kulkarni');
  const [ojtMarkInput, setOjtMarkInput] = useState('82');

  const batches = useMemo(() => {
    const set = new Set(employees.map((e) => e.iProgress.batchNo).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [employees]);

  const filteredTrainees = useMemo(() => {
    return employees.filter((emp) => {
      if (batchFilter !== 'ALL' && emp.iProgress.batchNo !== batchFilter) return false;
      if (stageFilter !== 'ALL' && emp.iProgress.stage !== stageFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          emp.name.toLowerCase().includes(q) ||
          emp.code.toLowerCase().includes(q) ||
          emp.iProgress.batchNo.toLowerCase().includes(q) ||
          (emp.iProgress.handoverLine || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [employees, batchFilter, stageFilter, search]);

  // KPI metrics
  const in5DayTraining = employees.filter(
    (e) => e.iProgress.stage === 'GURUKUL_CLASSROOM'
  ).length;
  const readyForMf = employees.filter(
    (e) => e.iProgress.stage === 'MF_HANDOVER_READY'
  ).length;
  const inOjt = employees.filter(
    (e) =>
      e.iProgress.stage === 'OJT_FIRST_CHANCE' ||
      e.iProgress.stage === 'OJT_EXTENSION_SECOND_CHANCE'
  ).length;
  const awaitingGurukulAccept = employees.filter(
    (e) => e.iProgress.stage === 'OJT_PASSED_PENDING_BOOK'
  ).length;
  const iCertifiedCount = employees.filter(
    (e) => e.iProgress.stage === 'I_CERTIFIED'
  ).length;
  const stopWorkCount = employees.filter(
    (e) => e.iProgress.stage === 'STOP_WORK'
  ).length;

  const openTestModal = (emp: EmployeeRecord) => {
    setDexInput(emp.iProgress.dexterityScore?.toString() ?? '92');
    setClsInput(emp.iProgress.classroomManualScore?.toString() ?? '76');
    setQuickModal({ type: 'TEST', employee: emp });
  };

  const openAssignMfModal = (emp: EmployeeRecord) => {
    const defaultStation =
      allStations.find((s) => s.id === emp.primaryStationId) ||
      allStations.find((s) => !s.isCritical) ||
      allStations[0];
    setMfStationId(defaultStation?.id || '');
    setMfShift(emp.shift === 'Unassigned' ? 'Shift A' : emp.shift);
    setMfSupervisor(
      emp.supervisorName && emp.supervisorName !== 'Pending MF Assignment'
        ? emp.supervisorName
        : 'Rajesh Kulkarni'
    );
    setQuickModal({ type: 'ASSIGN_MF', employee: emp });
  };

  const openOnlineMarksModal = (emp: EmployeeRecord) => {
    setOjtMarkInput(emp.iProgress.ojtOnlineMarks?.toString() ?? '80');
    setQuickModal({ type: 'ONLINE_MARKS', employee: emp });
  };

  const renderMasterTable = (expanded = false) => (
    <table className={`mis-table ${expanded ? 'mis-table-expanded' : ''}`}>
      <thead>
        <tr>
          <th
            className="sticky left-0 z-20"
            style={{
              backgroundColor: 'var(--tbl-head)',
              borderRight: '1px solid var(--border)',
            }}
          >
            Trainee Name &amp; Profile
          </th>
          <th>Auto Batch No.</th>
          <th>5-Day Batch Dates</th>
          <th className="text-right">Post-5d Test</th>
          <th>Minifactory &amp; Shift</th>
          <th>45d OJT &amp; (45+10d) Due</th>
          <th>Hard Copy &amp; Online Mark</th>
          <th>Hard Report → Gurukul</th>
          <th className="text-center">Skill Matrix</th>
          <th className="text-right">Stage / Action</th>
        </tr>
      </thead>
      <tbody>
        {filteredTrainees.length === 0 ? (
          <tr>
            <td colSpan={10} className="text-center text-[var(--text-muted)] py-8">
              No trainees match the selected batch, stage, or search filter.
            </td>
          </tr>
        ) : (
          filteredTrainees.map((emp) => {
            const ip = emp.iProgress;
            const stMeta = STAGE_META[ip.stage];
            const testPassed =
              (ip.dexterityScore ?? 0) >= CURRICULUM_THRESHOLDS.iDexterityMin &&
              (ip.classroomCombinedScore ?? 0) >= CURRICULUM_THRESHOLDS.iClassroomMin;
            const currentSkill = emp.skills[emp.primaryStationId] || 'NONE';

            return (
              <tr
                key={emp.id}
                style={{
                  backgroundColor:
                    ip.stage === 'STOP_WORK' ? 'rgba(239, 68, 68, 0.08)' : undefined,
                }}
              >
                {/* 1. Trainee Name & Code */}
                <td
                  className="sticky left-0 z-10 whitespace-nowrap"
                  style={{
                    backgroundColor:
                      ip.stage === 'STOP_WORK' ? 'var(--bg-card)' : 'var(--bg-panel)',
                    borderRight: '1px solid var(--border)',
                  }}
                >
                  <div className="font-extrabold text-[var(--text-main)]">
                    {emp.name}{' '}
                    <span className="font-bold text-[9.5px] text-[var(--text-muted)] tabular-nums">
                      ({emp.code})
                    </span>
                  </div>
                  <div className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
                    {emp.sex === 'Male' ? 'M' : emp.sex === 'Female' ? 'F' : 'O'} · {emp.age}y ·{' '}
                    {emp.experienceYears === 0 ? 'Fresher' : `${emp.experienceYears}y exp`} ·{' '}
                    {emp.qualification}
                  </div>
                </td>

                {/* 2. Auto Batch No */}
                <td className="whitespace-nowrap">
                  <span className="mis-badge mis-badge-blue tabular-nums">
                    {ip.batchNo}
                  </span>
                </td>

                {/* 3. 5-Day Training Dates */}
                <td className="whitespace-nowrap tabular-nums">
                  <div className="font-bold">
                    {ip.batchStartDate} → {ip.batchEndDate}
                  </div>
                  <div className="text-[9.5px] text-[var(--text-muted)]">
                    Training: {ip.daysInGurukul}/5 Days
                  </div>
                </td>

                {/* 4. Post-5d Test */}
                <td className="text-right whitespace-nowrap tabular-nums">
                  {ip.dexterityScore !== null || ip.classroomCombinedScore !== null ? (
                    <div>
                      <div>
                        <span
                          className="font-bold"
                          style={{
                            color:
                              (ip.dexterityScore ?? 0) >= 90
                                ? 'var(--green)'
                                : 'var(--amber)',
                          }}
                        >
                          D:{ip.dexterityScore ?? '—'}%
                        </span>
                        <span className="text-[var(--text-muted)] mx-1">/</span>
                        <span
                          className="font-bold"
                          style={{
                            color:
                              (ip.classroomCombinedScore ?? 0) >= 60
                                ? 'var(--green)'
                                : 'var(--amber)',
                          }}
                        >
                          C:{ip.classroomCombinedScore ?? '—'}%
                        </span>
                      </div>
                      <span
                        className={`mis-badge mt-0.5 ${
                          testPassed ? 'mis-badge-green' : 'mis-badge-amber'
                        }`}
                      >
                        {testPassed ? 'TEST PASSED' : 'BELOW PASS'}
                      </span>
                    </div>
                  ) : (
                    <span className="mis-badge mis-badge-muted">PENDING TEST</span>
                  )}
                </td>

                {/* 5. Minifactory & Shift Assignment */}
                <td className="whitespace-nowrap">
                  {ip.handoverLine ? (
                    <div>
                      <div className="font-bold">
                        {ip.handoverLine}{' '}
                        <span className="mis-badge mis-badge-muted ml-1">{emp.shift}</span>
                      </div>
                      <div className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
                        Assigned: {ip.handoverDate} · Sup: {emp.supervisorName}
                      </div>
                    </div>
                  ) : ip.stage === 'MF_HANDOVER_READY' ? (
                    <span className="mis-badge mis-badge-blue">
                      READY TO ASSIGN MF &amp; SHIFT
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      Unassigned (Gurukul)
                    </span>
                  )}
                </td>

                {/* 6. 45d OJT + (45+10d) Submission Window */}
                <td className="whitespace-nowrap tabular-nums">
                  {ip.handoverDate ? (
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-extrabold"
                          style={{
                            color:
                              ip.ojtDaysElapsed > 90
                                ? 'var(--red)'
                                : ip.ojtDaysElapsed > 55
                                  ? 'var(--amber)'
                                  : 'var(--text-main)',
                          }}
                        >
                          Day {ip.ojtDaysElapsed} / 45d
                        </span>
                        {ip.stage === 'OJT_EXTENSION_SECOND_CHANCE' && (
                          <span className="mis-badge mis-badge-orange">90d EXT</span>
                        )}
                      </div>
                      <div className="text-[9.5px] text-[var(--text-muted)]">
                        45+10d Due: <strong>{ip.ojtSubmissionDeadline55}</strong>
                      </div>
                    </div>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">Not started</span>
                  )}
                </td>

                {/* 7. Hard Copy to Shift Sup & Online Marks */}
                <td className="whitespace-nowrap">
                  {ip.handoverDate ? (
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1">
                        <span
                          className={`mis-badge ${
                            ip.hardCopySubmittedToSupervisor
                              ? 'mis-badge-cyan'
                              : 'mis-badge-muted'
                          }`}
                        >
                          {ip.hardCopySubmittedToSupervisor
                            ? `HC REC ${ip.hardCopySubmittedDate || ''}`
                            : 'HC PENDING'}
                        </span>
                        {ip.ojtOnlineMarks !== null && (
                          <span
                            className={`mis-badge tabular-nums ${
                              ip.ojtOnlineMarks >= CURRICULUM_THRESHOLDS.iOjtOnlinePassMark
                                ? 'mis-badge-green'
                                : 'mis-badge-red'
                            }`}
                          >
                            MARK: {ip.ojtOnlineMarks}%
                          </span>
                        )}
                      </div>
                      {ip.hardCopySubmittedToSupervisor && ip.ojtOnlineMarks === null && (
                        <div className="text-[9px]" style={{ color: 'var(--amber)' }}>
                          Awaiting Shift Sup. online mark
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">—</span>
                  )}
                </td>

                {/* 8. Hard Report Sent to Gurukul & Gurukul Acceptance */}
                <td className="whitespace-nowrap">
                  {ip.recordBookVerifiedByGurukul ? (
                    <div>
                      <span className="mis-badge mis-badge-green">
                        ACCEPTED [Y]
                      </span>
                      <div className="text-[9px] text-[var(--text-muted)] tabular-nums mt-0.5">
                        Gurukul: {ip.autoUpdatedDate}
                      </div>
                    </div>
                  ) : ip.recordBookSubmittedBySupervisor ? (
                    <div>
                      <span className="mis-badge mis-badge-purple">
                        AT GURUKUL · ACCEPT?
                      </span>
                      <div className="text-[9px] text-[var(--text-muted)] tabular-nums mt-0.5">
                        Sent: {ip.hardCopySentToGurukulDate}
                      </div>
                    </div>
                  ) : ip.stage === 'OJT_PASSED_PENDING_BOOK' ? (
                    <span className="mis-badge mis-badge-amber">
                      SEND HARD COPY
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">—</span>
                  )}
                </td>

                {/* 9. Skill Matrix (I-Level) */}
                <td className="text-center whitespace-nowrap">
                  <SkillQuadrantGlyph level={currentSkill} size={expanded ? 19 : 16} />
                </td>

                {/* 10. Current Stage & Direct Inline Action */}
                <td className="text-right whitespace-nowrap">
                  <div className="flex flex-col items-end gap-1">
                    <span className={`mis-badge ${stMeta.badge}`}>{stMeta.label}</span>

                    {ip.stage === 'GURUKUL_CLASSROOM' && (
                      <button
                        type="button"
                        onClick={() => openTestModal(emp)}
                        className="mis-btn mis-grad-blue"
                      >
                        <ClipboardCheck className="w-3 h-3" />
                        Enter 5d Test
                      </button>
                    )}

                    {ip.stage === 'MF_HANDOVER_READY' && (
                      <button
                        type="button"
                        onClick={() => openAssignMfModal(emp)}
                        className="mis-btn mis-grad-blue"
                      >
                        <Factory className="w-3 h-3" />
                        Assign Minifactory
                      </button>
                    )}

                    {(ip.stage === 'OJT_FIRST_CHANCE' ||
                      ip.stage === 'OJT_EXTENSION_SECOND_CHANCE') && (
                      <div className="inline-flex items-center gap-1">
                        {!ip.hardCopySubmittedToSupervisor ? (
                          <button
                            type="button"
                            onClick={() => onLogHardCopySubmission(emp.id)}
                            className="mis-btn mis-btn-secondary"
                          >
                            <FileCheck2 className="w-3 h-3" />
                            Log Hard Copy
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openOnlineMarksModal(emp)}
                            className="mis-btn mis-grad-blue"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Enter Online Mark
                          </button>
                        )}
                      </div>
                    )}

                    {ip.stage === 'OJT_PASSED_PENDING_BOOK' &&
                      !ip.recordBookSubmittedBySupervisor && (
                        <button
                          type="button"
                          onClick={() => onSendHardReportToGurukul(emp.id)}
                          className="mis-btn mis-grad-blue"
                        >
                          <Send className="w-3 h-3" />
                          Send Hard Report
                        </button>
                      )}

                    {ip.stage === 'OJT_PASSED_PENDING_BOOK' &&
                      ip.recordBookSubmittedBySupervisor &&
                      !ip.recordBookVerifiedByGurukul && (
                        <button
                          type="button"
                          onClick={() => onAcceptHardReportGurukul(emp.id)}
                          className="mis-btn mis-grad-green"
                        >
                          <BookCheck className="w-3 h-3" />
                          Accept → Matrix I
                        </button>
                      )}

                    {ip.stage === 'STOP_WORK' && (
                      <button
                        type="button"
                        onClick={() => onNavigate('i-module')}
                        className="mis-btn mis-btn-danger"
                      >
                        <XOctagon className="w-3 h-3" />
                        Manage Lockout
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })
        )}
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
            TOTAL TRAINEES: {filteredTrainees.length}
          </td>
          <td className="tabular-nums">{batches.length} BATCHES</td>
          <td className="tabular-nums">{in5DayTraining} IN 5D</td>
          <td className="text-right tabular-nums">{readyForMf} READY MF</td>
          <td className="tabular-nums">{inOjt} IN OJT</td>
          <td className="tabular-nums">45d + 10d WINDOW</td>
          <td className="tabular-nums">
            {filteredTrainees.filter((e) => e.iProgress.ojtOnlineMarks !== null).length} GRADED
          </td>
          <td className="tabular-nums">{awaitingGurukulAccept} AT GURUKUL</td>
          <td className="text-center tabular-nums">{iCertifiedCount} LEVEL I+</td>
          <td className="text-right tabular-nums">
            {stopWorkCount} STOP WORK
          </td>
        </tr>
      </tfoot>
    </table>
  );

  return (
    <div className="space-y-2">
      {/* 6-Column Executive KPI Ribbon */}
      <div className="kpi-ribbon">
        <div className="kpi-card" style={{ borderTopColor: 'var(--blue)' }}>
          <div className="flex items-center justify-between">
            <span className="kpi-label">Active Batches / Trainees</span>
            <span className="mis-badge mis-badge-pill mis-badge-blue">GURUKUL</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="kpi-value">{employees.length}</span>
            <span className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
              {batches.length} auto batches
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: 'var(--cyan)' }}>
          <div className="flex items-center justify-between">
            <span className="kpi-label">5-Day Training &amp; Test</span>
            <span className="mis-badge mis-badge-pill mis-badge-cyan">STAGE 1-2</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="kpi-value">{in5DayTraining + readyForMf}</span>
            <span className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
              {in5DayTraining} training · {readyForMf} assign MF
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: 'var(--amber)' }}>
          <div className="flex items-center justify-between">
            <span className="kpi-label">45d OJT (+10d Report)</span>
            <span className="mis-badge mis-badge-pill mis-badge-amber">STAGE 3</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="kpi-value">{inOjt}</span>
            <span className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
              {
                employees.filter(
                  (e) =>
                    (e.iProgress.stage === 'OJT_FIRST_CHANCE' ||
                      e.iProgress.stage === 'OJT_EXTENSION_SECOND_CHANCE') &&
                    e.iProgress.hardCopySubmittedToSupervisor
                ).length
              }{' '}
              hard copy rec.
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: 'var(--purple)' }}>
          <div className="flex items-center justify-between">
            <span className="kpi-label">Hard Report → Gurukul</span>
            <span className="mis-badge mis-badge-pill mis-badge-purple">STAGE 4</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="kpi-value">{awaitingGurukulAccept}</span>
            <span className="text-[9.5px] text-[var(--text-muted)]">
              Awaiting [Y] accept
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: 'var(--green)' }}>
          <div className="flex items-center justify-between">
            <span className="kpi-label">Matrix Updated (Level I+)</span>
            <span className="mis-badge mis-badge-pill mis-badge-green">CERTIFIED</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="kpi-value">{iCertifiedCount}</span>
            <span className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
              {Math.round((iCertifiedCount / Math.max(1, employees.length)) * 100)}% of total
            </span>
          </div>
        </div>

        <div className="kpi-card" style={{ borderTopColor: 'var(--red)' }}>
          <div className="flex items-center justify-between">
            <span className="kpi-label">Stop Work (&gt;90d OJT)</span>
            <span className="mis-badge mis-badge-pill mis-badge-red">LOCKOUT</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span
              className="kpi-value"
              style={{ color: stopWorkCount > 0 ? 'var(--red)' : undefined }}
            >
              {stopWorkCount}
            </span>
            <span className="text-[9.5px] text-[var(--text-muted)]">
              {stopWorkCount > 0 ? 'Floor blocked' : 'Zero lockouts'}
            </span>
          </div>
        </div>
      </div>

      {/* PRIMARY OPENING SCREEN ANCHOR: MASTER TRAINEE LIFECYCLE TABLE */}
      <MisPanel
        title="GURUKUL TRAINEE BATCH & STAGE TRACKER (END-TO-END FLOW)"
        subtitle="Batch Intake → 5d Training & Test → Minifactory → 45+10d Hard Copy OJT & Online Marks → Gurukul Accept → Skill Matrix I"
        badge={
          <span className="mis-badge mis-badge-blue tabular-nums">
            {filteredTrainees.length} TRAINEES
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
                placeholder="Search trainee name, code..."
                className="pl-6 pr-2 py-1 text-[10px] w-44"
              />
            </div>

            <select
              aria-label="Filter by Batch"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="mis-slicer"
            >
              <option value="ALL">All Batches</option>
              {batches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'ALL' | IModuleStage)}
              className="mis-slicer"
            >
              <option value="ALL">All Stages</option>
              <option value="GURUKUL_CLASSROOM">1. 5d Gurukul Training</option>
              <option value="MF_HANDOVER_READY">2. Test Passed · Assign MF</option>
              <option value="OJT_FIRST_CHANCE">3. 45d OJT (+10d Report)</option>
              <option value="OJT_EXTENSION_SECOND_CHANCE">3b. 90d OJT Extension</option>
              <option value="OJT_PASSED_PENDING_BOOK">4. Hard Report → Gurukul</option>
              <option value="I_CERTIFIED">5. Skill Matrix Updated (I)</option>
              <option value="STOP_WORK">Stop Work (&gt;90d)</option>
            </select>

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
              onClick={() => exportTraineeLifecycleExcel(filteredTrainees)}
              className="mis-btn mis-grad-green"
            >
              <Download className="w-3 h-3" />
              Export Table
            </button>

            <button
              type="button"
              onClick={onOpenNewBatch}
              className="mis-btn mis-grad-blue"
            >
              <Plus className="w-3 h-3" />
              New Batch
            </button>
          </>
        }
      >
        <div className="max-h-[470px] overflow-auto">{renderMasterTable(false)}</div>
      </MisPanel>

      {/* Secondary Collapsible Panels Below Master Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-2">
        {/* Critical Station Coverage & Blueprint Comparison */}
        <MisPanel
          title="CRITICAL STATIONS COVERAGE & CURRICULUM BLUEPRINT"
          defaultCollapsed={false}
          tools={
            <button
              type="button"
              onClick={() => setShowPhotoRef((prev) => !prev)}
              className="mis-btn mis-btn-secondary"
            >
              {showPhotoRef ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {showPhotoRef ? 'Hide Photo' : 'Blueprint Photo'}
            </button>
          }
          className="xl:col-span-5"
        >
          {showPhotoRef && (
            <div
              className="p-2 border-b"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-input)' }}
            >
              <img
                src="/assets/aistudio/Image_December_02__2026_-_11_51AM_1084a357.jpg"
                alt="Handwritten Gurukul curriculum reference"
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[260px] object-contain rounded-[4px]"
              />
            </div>
          )}
          <div className="max-h-[210px] overflow-auto">
            <table className="mis-table">
              <thead>
                <tr>
                  <th>Critical Station</th>
                  <th>Minifactory</th>
                  <th className="text-right">Cleared (O/U)</th>
                  <th className="text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {stations
                  .filter((s) => s.isCritical)
                  .map((st) => {
                    const cleared = employees.filter(
                      (e) => isClearedForStation(e, st).cleared
                    ).length;
                    const low = cleared < 2;
                    return (
                      <tr key={st.id}>
                        <td className="font-bold whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <ShieldAlert
                              className="w-3 h-3"
                              style={{ color: 'var(--amber)' }}
                            />
                            {st.code} · {st.name}
                          </span>
                        </td>
                        <td className="text-[var(--text-muted)]">{st.line}</td>
                        <td className="text-right tabular-nums font-bold">{cleared}</td>
                        <td className="text-right">
                          <span
                            className={`mis-badge ${
                              low ? 'mis-badge-amber' : 'mis-badge-green'
                            }`}
                          >
                            {low ? 'LOW BUFFER' : 'COVERED'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </MisPanel>

        {/* Live Automated Audit Trail */}
        <MisPanel
          title="RECENT EVALUATION & AUTO-MATRIX EVENTS"
          badge={
            <span className="mis-badge mis-badge-muted tabular-nums">
              {auditLogs.length} EVENTS
            </span>
          }
          className="xl:col-span-7"
        >
          <div className="max-h-[210px] overflow-auto">
            <table className="mis-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Trainee</th>
                  <th>Mod</th>
                  <th>Action</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 10).map((log) => (
                  <tr key={log.id}>
                    <td className="tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="font-bold whitespace-nowrap">
                      {log.employeeCode} · {log.employeeName}
                    </td>
                    <td>
                      <span className="mis-badge mis-badge-blue">{log.module}</span>
                    </td>
                    <td className="whitespace-nowrap">
                      <span
                        className={`mis-badge ${
                          log.outcome === 'PASS'
                            ? 'mis-badge-green'
                            : log.outcome === 'BLOCK'
                              ? 'mis-badge-red'
                              : log.outcome === 'WARN'
                                ? 'mis-badge-amber'
                                : 'mis-badge-cyan'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="text-[var(--text-muted)]">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </MisPanel>
      </div>

      {/* EXPANDED POPOUT MASTER TABLE MODAL (11.5px table cells) */}
      {popoutOpen && (
        <div className="mis-modal-backdrop" onClick={() => setPopoutOpen(false)}>
          <div
            className="mis-modal w-[97vw] max-w-[1600px] max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mis-modal-header">
              <div className="flex items-center gap-2">
                <span className="mis-panel-title">
                  EXPANDED GURUKUL TRAINEE BATCH &amp; STAGE TRACKER
                </span>
                <span className="mis-badge mis-badge-blue tabular-nums">
                  {filteredTrainees.length} TRAINEES
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportTraineeLifecycleExcel(filteredTrainees)}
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
            <div className="overflow-auto flex-1">{renderMasterTable(true)}</div>
            <div className="mis-modal-footer">
              <button
                type="button"
                onClick={() => setPopoutOpen(false)}
                className="mis-btn mis-btn-secondary"
              >
                Close Expanded Table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ACTION MODAL 1: ENTER 5-DAY TEST SCORES */}
      {quickModal?.type === 'TEST' && (
        <div className="mis-modal-backdrop" onClick={() => setQuickModal(null)}>
          <div
            className="mis-modal w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mis-modal-header">
              <span className="mis-panel-title">
                POST-5-DAY GURUKUL TEST — {quickModal.employee.name.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="text-[10px] text-[var(--text-muted)]">
                Batch <strong>{quickModal.employee.iProgress.batchNo}</strong> (
                {quickModal.employee.iProgress.batchStartDate} →{' '}
                {quickModal.employee.iProgress.batchEndDate}). Passing requires Dexterity &gt;= 90% and Classroom Test &gt;= 60% to unlock Minifactory assignment.
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mis-micro-label mb-1">
                    Dexterity Score % (&gt;=90)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={dexInput}
                    onChange={(e) => setDexInput(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block mis-micro-label mb-1">
                    Classroom Test % (&gt;=60)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={clsInput}
                    onChange={(e) => setClsInput(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px] font-bold tabular-nums"
                  />
                </div>
              </div>
            </div>
            <div className="mis-modal-footer">
              <button
                type="button"
                onClick={() => {
                  const id = quickModal.employee.id;
                  setQuickModal(null);
                  onLaunchExam(id, 'I');
                }}
                className="mis-btn mis-btn-secondary mr-auto"
              >
                Launch Auto MCQ Paper
              </button>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="mis-btn mis-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateGurukulScores(
                    quickModal.employee.id,
                    Number(dexInput) || 0,
                    Number(clsInput) || 0,
                    5
                  );
                  setQuickModal(null);
                }}
                className="mis-btn mis-grad-blue"
              >
                Save &amp; Evaluate Test
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ACTION MODAL 2: ASSIGN MINIFACTORY POST-TEST PASS */}
      {quickModal?.type === 'ASSIGN_MF' && (
        <div className="mis-modal-backdrop" onClick={() => setQuickModal(null)}>
          <div
            className="mis-modal w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mis-modal-header">
              <span className="mis-panel-title">
                ASSIGN MINIFACTORY — {quickModal.employee.name.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="text-[10px] text-[var(--text-muted)]">
                Passed 5-day Gurukul test (Dex {quickModal.employee.iProgress.dexterityScore}%, Cls{' '}
                {quickModal.employee.iProgress.classroomCombinedScore}%). Assigning a Minifactory starts the <strong>45-day OJT</strong> clock and sets the <strong>45 + 10 day</strong> report submission deadline.
              </div>
              <div>
                <label className="block mis-micro-label mb-1">
                  Select Minifactory &amp; Primary Station
                </label>
                <select
                  value={mfStationId}
                  onChange={(e) => setMfStationId(e.target.value)}
                  className="w-full px-2 py-1.5 text-[11px]"
                >
                  {allStations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.line} — {st.code} ({st.name}){st.isCritical ? ' [CRITICAL]' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mis-micro-label mb-1">
                    Assign Shopfloor Shift
                  </label>
                  <select
                    value={mfShift}
                    onChange={(e) =>
                      setMfShift(e.target.value as 'Shift A' | 'Shift B' | 'Shift C')
                    }
                    className="w-full px-2 py-1.5 text-[11px]"
                  >
                    <option value="Shift A">Shift A</option>
                    <option value="Shift B">Shift B</option>
                    <option value="Shift C">Shift C</option>
                  </select>
                </div>
                <div>
                  <label className="block mis-micro-label mb-1">
                    Assigned Shift Supervisor
                  </label>
                  <input
                    type="text"
                    value={mfSupervisor}
                    onChange={(e) => setMfSupervisor(e.target.value)}
                    className="w-full px-2 py-1.5 text-[11px]"
                  />
                </div>
              </div>
            </div>
            <div className="mis-modal-footer">
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="mis-btn mis-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onAssignMinifactory(
                    quickModal.employee.id,
                    mfStationId,
                    mfSupervisor.trim() || 'Rajesh Kulkarni',
                    mfShift
                  );
                  setQuickModal(null);
                }}
                className="mis-btn mis-grad-blue"
              >
                Assign MF &amp; Shift → Start 45d OJT
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ACTION MODAL 3: SHIFT SUPERVISOR ONLINE OJT MARK ENTRY */}
      {quickModal?.type === 'ONLINE_MARKS' && (
        <div className="mis-modal-backdrop" onClick={() => setQuickModal(null)}>
          <div
            className="mis-modal w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mis-modal-header">
              <span className="mis-panel-title">
                SHIFT SUPERVISOR ONLINE OJT EVALUATION — {quickModal.employee.name.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-3 space-y-2.5">
              <div className="text-[10px] text-[var(--text-muted)]">
                Hard copy OJT report received on{' '}
                <strong>{quickModal.employee.iProgress.hardCopySubmittedDate}</strong> (45+10d deadline:{' '}
                <strong>{quickModal.employee.iProgress.ojtSubmissionDeadline55}</strong>). Enter evaluated marks online from the hard copy OJT booklet.
              </div>
              <div>
                <label className="block mis-micro-label mb-1">
                  Evaluated OJT Marks Online (0–100 · Pass &gt;= 60%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={ojtMarkInput}
                  onChange={(e) => setOjtMarkInput(e.target.value)}
                  className="w-full px-2 py-1.5 text-[12px] font-extrabold tabular-nums"
                />
              </div>
            </div>
            <div className="mis-modal-footer flex-wrap">
              {quickModal.employee.iProgress.stage === 'OJT_FIRST_CHANCE' ? (
                <button
                  type="button"
                  onClick={() => {
                    onSubmitOnlineOjtMarks(
                      quickModal.employee.id,
                      Number(ojtMarkInput) || 0,
                      'EXTEND_45'
                    );
                    setQuickModal(null);
                  }}
                  className="mis-btn mis-btn-amber mr-auto"
                >
                  <AlertTriangle className="w-3 h-3" />
                  Not OK → 45d Ext
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onSubmitOnlineOjtMarks(
                      quickModal.employee.id,
                      Number(ojtMarkInput) || 0,
                      'STOP_WORK'
                    );
                    setQuickModal(null);
                  }}
                  className="mis-btn mis-btn-danger mr-auto"
                >
                  <XOctagon className="w-3 h-3" />
                  Fail 90d → Stop Work
                </button>
              )}
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="mis-btn mis-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSubmitOnlineOjtMarks(
                    quickModal.employee.id,
                    Number(ojtMarkInput) || 0,
                    'PASS'
                  );
                  setQuickModal(null);
                }}
                className="mis-btn mis-grad-green"
              >
                Save Online Mark &amp; Pass OJT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
