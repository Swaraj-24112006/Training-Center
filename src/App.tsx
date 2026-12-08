import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  GitBranch,
  Grid3x3,
  Layers,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AuditLogEntry,
  EmailNotificationLog,
  EmployeeRecord,
  ExamAttempt,
  ModuleCode,
  QuestionItem,
  UserRole,
} from './types/training';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_EMAIL_LOGS,
  INITIAL_EMPLOYEES,
  INITIAL_QUESTIONS,
  INITIAL_STATIONS,
} from './data/seedData';
import {
  addDaysIso,
  CURRICULUM_THRESHOLDS,
  getPassThresholdForModule,
  reconcileIModuleState,
  reconcileLModuleState,
  reconcileOModuleState,
  reconcileUModuleState,
  todayIso,
} from './engine/evaluationEngine';
import { exportSkillMatrixExcel } from './utils/excelUtils';
import { OverviewAndFlowView } from './components/OverviewAndFlowView';
import { IModulePipelineView } from './components/IModulePipelineView';
import { LOUModulesView } from './components/LOUModulesView';
import { ExamAndExcelView } from './components/ExamAndExcelView';
import { SkillMatrixView } from './components/SkillMatrixView';
import { EnrollModal } from './components/EnrollModal';

type NavTab = 'overview' | 'i-module' | 'lou-modules' | 'exams' | 'matrix';
type IStageFilter = 'ALL' | 'ACTIVE_OJT' | 'GURUKUL' | 'STOP_WORK' | 'CERTIFIED';

// Bump storage key to v3 so sex/age/qualification/experience & Unassigned shift load cleanly
const STORAGE_KEY = 'gurukul_skillops_state_v3';
const THEME_KEY = 'gurukul_skillops_theme_v1';

interface PersistedState {
  employees: EmployeeRecord[];
  questions: QuestionItem[];
  auditLogs: AuditLogEntry[];
  emailLogs: EmailNotificationLog[];
  examAttempts: ExamAttempt[];
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.employees) && parsed.employees.length > 0) {
        return {
          employees: parsed.employees,
          questions:
            Array.isArray(parsed.questions) && parsed.questions.length > 0
              ? parsed.questions
              : INITIAL_QUESTIONS,
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : INITIAL_AUDIT_LOGS,
          emailLogs: Array.isArray(parsed.emailLogs) ? parsed.emailLogs : INITIAL_EMAIL_LOGS,
          examAttempts: Array.isArray(parsed.examAttempts) ? parsed.examAttempts : [],
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {
    employees: INITIAL_EMPLOYEES,
    questions: INITIAL_QUESTIONS,
    auditLogs: INITIAL_AUDIT_LOGS,
    emailLogs: INITIAL_EMAIL_LOGS,
    examAttempts: [],
  };
}

const ROLE_LABELS: Record<UserRole, string> = {
  GURUKUL_TRAINER: 'Gurukul Trainer',
  PRODUCTION_SUPERVISOR: 'Production Supervisor',
  SHIFT_SUPERVISOR: 'Shift Supervisor',
};

export default function App() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [activeRole, setActiveRole] = useState<UserRole>('GURUKUL_TRAINER');

  // Global MIS Command Bar Slicers
  const [reportDate, setReportDate] = useState<string>(todayIso());
  const [lineSlicer, setLineSlicer] = useState<string>('ALL');
  const [shiftSlicer, setShiftSlicer] = useState<string>('ALL');

  // Inline Row-2 Sub-Tab States
  const [iStageFilter, setIStageFilter] = useState<IStageFilter>('ALL');
  const [louSubTab, setLouSubTab] = useState<'L' | 'O' | 'U'>('L');
  const [examSubMode, setExamSubMode] = useState<'SIMULATOR' | 'BANK'>('BANK');

  // Theme State (Dark Mode Default, Light Mode via body.light-mode)
  const [lightMode, setLightMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'light';
    } catch {
      return false;
    }
  });

  const [enrollOpen, setEnrollOpen] = useState(false);
  const [examPreselect, setExamPreselect] = useState<{
    employeeId: string;
    module: ModuleCode;
  } | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<{
    tone: 'pass' | 'warn' | 'block' | 'info';
    text: string;
  } | null>(null);

  const stations = INITIAL_STATIONS;
  const allLines = useMemo(
    () => Array.from(new Set(stations.map((s) => s.line))),
    [stations]
  );

  useEffect(() => {
    document.body.classList.toggle('light-mode', lightMode);
    try {
      window.localStorage.setItem(THEME_KEY, lightMode ? 'light' : 'dark');
    } catch {
      // ignore
    }
  }, [lightMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const slicedEmployees = useMemo(() => {
    return state.employees.filter((emp) => {
      if (lineSlicer !== 'ALL' && emp.line !== lineSlicer) return false;
      if (shiftSlicer !== 'ALL' && emp.shift !== shiftSlicer) return false;
      return true;
    });
  }, [state.employees, lineSlicer, shiftSlicer]);

  const notify = (tone: 'pass' | 'warn' | 'block' | 'info', text: string) => {
    setFeedbackNotice({ tone, text });
  };

  const appendLog = (
    prev: PersistedState,
    entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
  ): AuditLogEntry[] => [
    {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowTimestamp(),
    },
    ...prev.auditLogs,
  ];

  // 1. Create Gurukul Batch with Auto-Assigned Batch Number & Trainee Demographics (No Shift at Intake)
  const handleCreateBatch = (payload: {
    batchNo: string;
    batchStartDate: string;
    batchEndDate: string;
    trainees: {
      code: string;
      name: string;
      sex: 'Male' | 'Female' | 'Other';
      age: number;
      qualification: string;
      experienceYears: number;
    }[];
  }) => {
    const defaultStation = stations[0];
    const newRecords: EmployeeRecord[] = payload.trainees.map((t, idx) => ({
      id: `emp-${Date.now()}-${idx}`,
      code: t.code,
      name: t.name,
      sex: t.sex,
      age: t.age,
      qualification: t.qualification,
      experienceYears: t.experienceYears,
      category: 'New Joinee',
      line: 'Unassigned (Gurukul)',
      primaryStationId: defaultStation.id,
      shift: 'Unassigned',
      supervisorName: 'Pending MF Assignment',
      joinDate: payload.batchStartDate,
      skills: {},
      iProgress: {
        stage: 'GURUKUL_CLASSROOM',
        batchNo: payload.batchNo,
        batchStartDate: payload.batchStartDate,
        batchEndDate: payload.batchEndDate,
        daysInGurukul: 1,
        dexterityScore: null,
        classroomManualScore: null,
        classroomAutoScore: null,
        classroomCombinedScore: null,
        handoverDate: null,
        handoverLine: null,
        ojtDueDate45: null,
        ojtSubmissionDeadline55: null,
        ojtDaysElapsed: 0,
        firstChance45Result: 'PENDING',
        extensionGrantedBy: null,
        extensionDate: null,
        secondChance90Result: 'PENDING',
        hardCopySubmittedToSupervisor: false,
        hardCopySubmittedDate: null,
        ojtOnlineMarks: null,
        supervisorOjtPassedBy: null,
        supervisorOjtPassedDate: null,
        recordBookSubmittedBySupervisor: false,
        hardCopySentToGurukulDate: null,
        recordBookVerifiedByGurukul: false,
        autoUpdatedDate: null,
        stopWorkReason: null,
      },
      lProgress: {
        stage: 'NOT_STARTED',
        nominatedBy: null,
        nominatedDate: null,
        supervisorReviewMailSent: false,
        supervisorReviewApproved: false,
        tpmTopicsCompleted: [],
        oneWeekTrainingDays: 0,
        returnedToShopfloor: false,
        examScore: null,
        examPassedDate: null,
        autoUpdatedDate: null,
      },
      oProgress: {
        stage: 'NOT_STARTED',
        nominatedBy: null,
        targetCriticalStationId: null,
        curriculumTopicsCompleted: [],
        examScore: null,
        zeroDefectAuditDays: 0,
        practicalAuditPassed: false,
        supervisorSignOff: null,
        autoUpdatedDate: null,
      },
      uProgress: {
        stage: 'NOT_STARTED',
        nominatedBy: null,
        twiCompleted: false,
        kaizenProjectTitle: null,
        kaizenVerified: false,
        masteryExamScore: null,
        gurukulPanelApproved: false,
        autoUpdatedDate: null,
      },
    }));

    setState((prev) => ({
      ...prev,
      employees: [...newRecords, ...prev.employees],
      auditLogs: appendLog(prev, {
        employeeCode: payload.batchNo,
        employeeName: `${newRecords.length} Trainee(s)`,
        module: 'I',
        action: 'Auto Batch Created',
        detail: `Batch ${payload.batchNo} (${payload.batchStartDate} → ${payload.batchEndDate}) enrolled: ${newRecords
          .map((r) => `${r.code} ${r.name}`)
          .join(', ')}.`,
        actor: ROLE_LABELS[activeRole],
        outcome: 'INFO',
      }),
    }));
    setLineSlicer('ALL');
    setShiftSlicer('ALL');
    setActiveTab('overview');
    notify(
      'pass',
      `Created Batch ${payload.batchNo} (${payload.batchStartDate} → ${payload.batchEndDate}) with ${newRecords.length} trainee(s).`
    );
  };

  // 2. Post-5-Day Test Scores Evaluation
  const handleUpdateGurukulScores = (
    employeeId: string,
    dexterityScore: number,
    classroomManualScore: number,
    daysInGurukul: number
  ) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updatedRaw: EmployeeRecord = {
        ...target,
        iProgress: {
          ...target.iProgress,
          dexterityScore,
          classroomManualScore,
          daysInGurukul,
        },
      };
      const { employee: reconciled } = reconcileIModuleState(updatedRaw);
      const passedGate = reconciled.iProgress.stage === 'MF_HANDOVER_READY';

      notify(
        passedGate ? 'pass' : 'warn',
        passedGate
          ? `${reconciled.code} ${reconciled.name} PASSED 5-Day Gurukul Test (Dex ${dexterityScore}%, Cls ${reconciled.iProgress.classroomCombinedScore}%). Ready to assign Minifactory.`
          : `Saved scores for ${reconciled.code} ${reconciled.name}. Requires Dex >= 90% and Cls >= 60% to unlock Minifactory assignment.`
      );

      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: appendLog(prev, {
          employeeCode: reconciled.code,
          employeeName: reconciled.name,
          module: 'I',
          action: passedGate ? '5-Day Test Passed' : '5-Day Test Recorded',
          detail: `Batch ${reconciled.iProgress.batchNo}: Dex ${dexterityScore}%, Cls ${reconciled.iProgress.classroomCombinedScore}%.`,
          actor: ROLE_LABELS[activeRole],
          outcome: passedGate ? 'PASS' : 'WARN',
        }),
      };
    });
  };

  // 3. Assign Minifactory & Shift Post-Test Pass -> Starts 45d OJT & 45+10d Window
  const handleAssignMinifactory = (
    employeeId: string,
    stationId: string,
    supervisorName: string,
    shift: 'Shift A' | 'Shift B' | 'Shift C'
  ) => {
    const station = stations.find((s) => s.id === stationId) || stations[0];
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const ojtStart = reportDate;
      const due45 = addDaysIso(ojtStart, 45);
      const due55 = addDaysIso(ojtStart, 55);
      const updated: EmployeeRecord = {
        ...target,
        line: station.line,
        primaryStationId: station.id,
        shift,
        supervisorName,
        iProgress: {
          ...target.iProgress,
          stage: 'OJT_FIRST_CHANCE',
          handoverDate: ojtStart,
          handoverLine: station.line,
          ojtDueDate45: due45,
          ojtSubmissionDeadline55: due55,
          ojtDaysElapsed: 1,
        },
      };
      notify(
        'pass',
        `Assigned ${updated.code} ${updated.name} to ${station.line} (${shift}). 45d OJT started; 45+10d hard copy report due by ${due55}.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        auditLogs: appendLog(prev, {
          employeeCode: updated.code,
          employeeName: updated.name,
          module: 'I',
          action: 'Minifactory & Shift Assigned',
          detail: `Assigned to ${station.line} (${station.code}, ${shift}), Sup: ${supervisorName}. 45d OJT started (45+10d due ${due55}).`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'PASS',
        }),
      };
    });
  };

  // 4. Simulate OJT Clock Days
  const handleUpdateOjtDays = (employeeId: string, days: number) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const raw: EmployeeRecord = {
        ...target,
        iProgress: {
          ...target.iProgress,
          ojtDaysElapsed: days,
        },
      };
      const { employee: reconciled, triggeredStopWork } = reconcileIModuleState(raw);
      notify(
        triggeredStopWork ? 'block' : 'info',
        triggeredStopWork
          ? `STOP WORK ENFORCED for ${reconciled.code} ${reconciled.name}: OJT exceeded 90 days (Day ${days}).`
          : `Updated OJT day counter for ${reconciled.code} ${reconciled.name} to Day ${days}.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: triggeredStopWork
          ? appendLog(prev, {
              employeeCode: reconciled.code,
              employeeName: reconciled.name,
              module: 'I',
              action: 'STOP WORK LOCKOUT',
              detail: `Automated Stop Work: Day ${days} > 90 days without OJT pass.`,
              actor: 'Evaluation Engine',
              outcome: 'BLOCK',
            })
          : prev.auditLogs,
      };
    });
  };

  // 5. Log Trainee Hard Copy OJT Report Submitted to Shift Supervisor (within 45+10d)
  const handleLogHardCopySubmission = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updated: EmployeeRecord = {
        ...target,
        iProgress: {
          ...target.iProgress,
          ojtDaysElapsed: Math.max(45, target.iProgress.ojtDaysElapsed),
          hardCopySubmittedToSupervisor: true,
          hardCopySubmittedDate: reportDate,
        },
      };
      notify(
        'info',
        `Hard copy OJT report logged for ${updated.code} ${updated.name}. Shift Supervisor can now enter evaluated marks online.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        auditLogs: appendLog(prev, {
          employeeCode: updated.code,
          employeeName: updated.name,
          module: 'I',
          action: 'Hard Copy Submitted',
          detail: `Trainee submitted hard copy OJT report to Shift Supervisor (${reportDate}).`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'INFO',
        }),
      };
    });
  };

  // 6. Shift Supervisor Enters Online OJT Marks from Hard Copy Evaluation
  const handleSubmitOnlineOjtMarks = (
    employeeId: string,
    marks: number,
    decision: 'PASS' | 'EXTEND_45' | 'STOP_WORK'
  ) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;

      if (decision === 'PASS' && marks < CURRICULUM_THRESHOLDS.iOjtOnlinePassMark) {
        notify(
          'warn',
          `Online mark ${marks}% is below minimum pass mark (${CURRICULUM_THRESHOLDS.iOjtOnlinePassMark}%). Enter >= 60% to pass or grant a 45-day extension.`
        );
        return prev;
      }

      const raw: EmployeeRecord = {
        ...target,
        iProgress: {
          ...target.iProgress,
          hardCopySubmittedToSupervisor: true,
          hardCopySubmittedDate: target.iProgress.hardCopySubmittedDate || reportDate,
          ojtOnlineMarks: marks,
          firstChance45Result:
            target.iProgress.stage === 'OJT_FIRST_CHANCE'
              ? decision === 'PASS'
                ? 'YES'
                : 'NO'
              : target.iProgress.firstChance45Result,
          secondChance90Result:
            target.iProgress.stage === 'OJT_EXTENSION_SECOND_CHANCE'
              ? decision === 'PASS'
                ? 'YES'
                : 'NO'
              : target.iProgress.secondChance90Result,
          stage:
            decision === 'PASS'
              ? 'OJT_PASSED_PENDING_BOOK'
              : decision === 'EXTEND_45'
                ? 'OJT_EXTENSION_SECOND_CHANCE'
                : 'STOP_WORK',
          extensionGrantedBy:
            decision === 'EXTEND_45'
              ? `${target.supervisorName} (Production Supervisor)`
              : target.iProgress.extensionGrantedBy,
          extensionDate:
            decision === 'EXTEND_45' ? reportDate : target.iProgress.extensionDate,
          supervisorOjtPassedBy: decision === 'PASS' ? target.supervisorName : null,
          supervisorOjtPassedDate: decision === 'PASS' ? reportDate : null,
        },
      };

      const { employee: reconciled } = reconcileIModuleState(raw);
      notify(
        decision === 'PASS' ? 'pass' : decision === 'EXTEND_45' ? 'warn' : 'block',
        decision === 'PASS'
          ? `Saved Online OJT Mark (${marks}%) for ${reconciled.code} ${reconciled.name}. Next: Send hard copy OJT report to Gurukul.`
          : decision === 'EXTEND_45'
            ? `Saved Online OJT Mark (${marks}%). 45-Day Extension (90d 2nd Chance) granted for ${reconciled.code} ${reconciled.name}.`
            : `STOP WORK ENFORCED for ${reconciled.code} ${reconciled.name} (90d mark ${marks}%).`
      );

      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: appendLog(prev, {
          employeeCode: reconciled.code,
          employeeName: reconciled.name,
          module: 'I',
          action:
            decision === 'PASS'
              ? `Online Mark ${marks}% (PASS)`
              : decision === 'EXTEND_45'
                ? '45-Day Extension'
                : 'STOP WORK LOCKOUT',
          detail:
            decision === 'PASS'
              ? `Shift Supervisor evaluated hard copy OJT and entered ${marks}% online. Ready to send hard copy to Gurukul.`
              : decision === 'EXTEND_45'
                ? `Online mark ${marks}%. Granted 45-day extension (up to 90 days).`
                : `Failed 90-day evaluation (${marks}%). Stop Work enforced.`,
          actor: ROLE_LABELS[activeRole],
          outcome:
            decision === 'PASS' ? 'PASS' : decision === 'EXTEND_45' ? 'WARN' : 'BLOCK',
        }),
      };
    });
  };

  // 7. Shift Supervisor Sends Hard OJT Report to Gurukul
  const handleSendHardReportToGurukul = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updated: EmployeeRecord = {
        ...target,
        iProgress: {
          ...target.iProgress,
          recordBookSubmittedBySupervisor: true,
          hardCopySentToGurukulDate: reportDate,
        },
      };
      notify(
        'info',
        `Hard copy OJT report sent to Gurukul for ${updated.code} ${updated.name}. Awaiting Gurukul Trainer acceptance.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        auditLogs: appendLog(prev, {
          employeeCode: updated.code,
          employeeName: updated.name,
          module: 'I',
          action: 'Hard Report Sent to Gurukul',
          detail: `Shift Supervisor dispatched signed hard copy OJT report to Gurukul (${reportDate}).`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'INFO',
        }),
      };
    });
  };

  // 8. Gurukul Trainer Accepts Hard OJT Report -> Auto-Updates Skill Matrix as Level I
  const handleAcceptHardReportGurukul = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const raw: EmployeeRecord = {
        ...target,
        iProgress: {
          ...target.iProgress,
          recordBookSubmittedBySupervisor: true,
          hardCopySentToGurukulDate: target.iProgress.hardCopySentToGurukulDate || reportDate,
          recordBookVerifiedByGurukul: true,
          autoUpdatedDate: reportDate,
        },
      };
      const { employee: reconciled } = reconcileIModuleState(raw);
      notify(
        'pass',
        `Gurukul Trainer accepted hard OJT report for ${reconciled.code} ${reconciled.name}. SKILL MATRIX AUTO-UPDATED TO LEVEL I!`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: appendLog(prev, {
          employeeCode: reconciled.code,
          employeeName: reconciled.name,
          module: 'I',
          action: 'Report Accepted · Matrix I',
          detail: `Gurukul Trainer accepted hard copy OJT report (Mark ${reconciled.iProgress.ojtOnlineMarks ?? '—'}%). Operator updated in Skill Matrix as Level I.`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'PASS',
        }),
      };
    });
  };

  const handleReEnrollFromStopWork = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updated: EmployeeRecord = {
        ...target,
        line: 'Unassigned (Gurukul)',
        iProgress: {
          ...target.iProgress,
          stage: 'GURUKUL_CLASSROOM',
          daysInGurukul: 1,
          dexterityScore: null,
          classroomManualScore: null,
          classroomAutoScore: null,
          classroomCombinedScore: null,
          handoverDate: null,
          handoverLine: null,
          ojtDueDate45: null,
          ojtSubmissionDeadline55: null,
          ojtDaysElapsed: 0,
          firstChance45Result: 'PENDING',
          secondChance90Result: 'PENDING',
          hardCopySubmittedToSupervisor: false,
          hardCopySubmittedDate: null,
          ojtOnlineMarks: null,
          stopWorkReason: null,
        },
      };
      notify('info', `Re-enrolled ${updated.code} ${updated.name} into 5-day Gurukul refresher.`);
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        auditLogs: appendLog(prev, {
          employeeCode: updated.code,
          employeeName: updated.name,
          module: 'I',
          action: 'Stop-Work Refresher Reset',
          detail: 'Cleared for 5-day Gurukul retraining batch.',
          actor: ROLE_LABELS[activeRole],
          outcome: 'INFO',
        }),
      };
    });
  };

  // L, O, U Handlers
  const handleNominateL = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updated: EmployeeRecord = {
        ...target,
        lProgress: {
          ...target.lProgress,
          stage: 'SUPERVISOR_MAIL_REVIEW',
          nominatedBy: target.supervisorName,
          nominatedDate: reportDate,
          supervisorReviewMailSent: true,
        },
      };
      const supervisorEmail = `${target.supervisorName.toLowerCase().replace(/\s+/g, '.')}@plant-ops.local`;
      const newMail: EmailNotificationLog = {
        id: `mail-${Date.now()}`,
        sentAt: nowTimestamp(),
        to: supervisorEmail,
        subject: `[Gurukul L-Level Review] Nomination Approval — ${target.code} ${target.name}`,
        employeeCode: target.code,
        employeeName: target.name,
        body: `Supervisor nominated ${target.code} ${target.name} (${target.line}) for 1-week Gurukul Topics/TPM training.`,
        status: 'SENT',
      };
      notify('info', `L-Level nomination logged & review mail dispatched to ${supervisorEmail}.`);
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        emailLogs: [newMail, ...prev.emailLogs],
        auditLogs: appendLog(prev, {
          employeeCode: target.code,
          employeeName: target.name,
          module: 'L',
          action: 'L-Level Nominated & Mail Sent',
          detail: `Review mail sent to ${supervisorEmail}.`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'INFO',
        }),
      };
    });
  };

  const handleApproveShiftSupervisorMailL = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updated: EmployeeRecord = {
        ...target,
        lProgress: {
          ...target.lProgress,
          stage: 'GURUKUL_TPM_TRAINING',
          supervisorReviewApproved: true,
          oneWeekTrainingDays: 1,
        },
      };
      notify('pass', `Shift Supervisor approved mail for ${target.code} ${target.name} → 1-Week TPM started.`);
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        emailLogs: prev.emailLogs.map((m) =>
          m.employeeCode === target.code ? { ...m, status: 'REVIEWED' } : m
        ),
        auditLogs: appendLog(prev, {
          employeeCode: target.code,
          employeeName: target.name,
          module: 'L',
          action: 'Supervisor Mail Approved',
          detail: 'Scheduled for 1-week Gurukul Topics/TPM training.',
          actor: ROLE_LABELS[activeRole],
          outcome: 'PASS',
        }),
      };
    });
  };

  const handleCompleteLOneWeekTpm = (employeeId: string, topics: string[]) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const raw: EmployeeRecord = {
        ...target,
        lProgress: {
          ...target.lProgress,
          stage: 'EXAM_PENDING',
          tpmTopicsCompleted: topics,
          oneWeekTrainingDays: CURRICULUM_THRESHOLDS.lTrainingDays,
          returnedToShopfloor: true,
        },
      };
      const { employee: reconciled, autoPromotedToL } = reconcileLModuleState(raw);
      notify(
        'pass',
        autoPromotedToL
          ? `SKILL MATRIX AUTO-UPDATED → LEVEL L for ${reconciled.code} ${reconciled.name}!`
          : `1-Week TPM recorded & returned back. Ready for Immediate >=60% Excel Exam.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: appendLog(prev, {
          employeeCode: reconciled.code,
          employeeName: reconciled.name,
          module: 'L',
          action: autoPromotedToL ? 'Skill Matrix Auto-Updated (L)' : '1-Week TPM Recorded',
          detail: autoPromotedToL
            ? 'TPM & >=60% exam satisfied. Skill Matrix upgraded to L.'
            : 'Gurukul recorded 1-week TPM and returned operator back.',
          actor: ROLE_LABELS[activeRole],
          outcome: 'PASS',
        }),
      };
    });
  };

  const handleNominateO = (employeeId: string, criticalStationId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const station = stations.find((s) => s.id === criticalStationId);
      const updated: EmployeeRecord = {
        ...target,
        oProgress: {
          ...target.oProgress,
          stage: 'EXAM_AND_AUDIT',
          nominatedBy: target.supervisorName,
          targetCriticalStationId: criticalStationId,
          curriculumTopicsCompleted: ['SPC Control Charts', '4M Change Management'],
        },
      };
      notify('info', `${target.code} ${target.name} nominated for Critical Station ${station?.code}.`);
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        auditLogs: appendLog(prev, {
          employeeCode: target.code,
          employeeName: target.name,
          module: 'O',
          action: 'O-Level Nominated',
          detail: `Target Critical Station ${station?.code}.`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'INFO',
        }),
      };
    });
  };

  const handleCompleteOCurriculumAndAudit = (
    employeeId: string,
    zeroDefectDays: number,
    signOffSupervisor: string
  ) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const raw: EmployeeRecord = {
        ...target,
        oProgress: {
          ...target.oProgress,
          zeroDefectAuditDays: zeroDefectDays,
          practicalAuditPassed: true,
          supervisorSignOff: signOffSupervisor,
        },
      };
      const { employee: reconciled, autoPromotedToO } = reconcileOModuleState(raw);
      notify(
        autoPromotedToO ? 'pass' : 'warn',
        autoPromotedToO
          ? `SKILL MATRIX AUTO-UPDATED → LEVEL O (CRITICAL STATION CLEARED) for ${reconciled.code} ${reconciled.name}!`
          : `30-day audit signed off. Operator requires O-Level Exam >= 75%.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: appendLog(prev, {
          employeeCode: reconciled.code,
          employeeName: reconciled.name,
          module: 'O',
          action: autoPromotedToO ? 'Skill Matrix Auto-Updated (O)' : '30-Day Audit Verified',
          detail: autoPromotedToO
            ? 'Critical Station O-Level requirements met. Matrix upgraded.'
            : '30-day audit signed; awaiting >=75% exam.',
          actor: ROLE_LABELS[activeRole],
          outcome: autoPromotedToO ? 'PASS' : 'INFO',
        }),
      };
    });
  };

  const handleNominateU = (employeeId: string, kaizenTitle: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const updated: EmployeeRecord = {
        ...target,
        uProgress: {
          ...target.uProgress,
          stage: 'MASTERY_EXAM_AND_PANEL',
          nominatedBy: 'Plant Head',
          kaizenProjectTitle: kaizenTitle.trim() || 'Shopfloor Kaizen Initiative',
        },
      };
      notify('info', `${target.code} ${target.name} nominated for U-Level Master Trainer.`);
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        auditLogs: appendLog(prev, {
          employeeCode: target.code,
          employeeName: target.name,
          module: 'U',
          action: 'U-Level Nominated',
          detail: `Kaizen: ${updated.uProgress.kaizenProjectTitle}.`,
          actor: ROLE_LABELS[activeRole],
          outcome: 'INFO',
        }),
      };
    });
  };

  const handleCompleteUTwiAndPanel = (employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;
      const raw: EmployeeRecord = {
        ...target,
        uProgress: {
          ...target.uProgress,
          twiCompleted: true,
          kaizenVerified: true,
          gurukulPanelApproved: true,
        },
      };
      const { employee: reconciled, autoPromotedToU } = reconcileUModuleState(raw);
      notify(
        autoPromotedToU ? 'pass' : 'warn',
        autoPromotedToU
          ? `SKILL MATRIX AUTO-UPDATED → LEVEL U (MASTER TRAINER) for ${reconciled.code} ${reconciled.name}!`
          : `TWI, Kaizen & Gurukul Panel approved. Requires U-Level Exam >= 80%.`
      );
      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? reconciled : e)),
        auditLogs: appendLog(prev, {
          employeeCode: reconciled.code,
          employeeName: reconciled.name,
          module: 'U',
          action: autoPromotedToU ? 'Skill Matrix Auto-Updated (U)' : 'U-Level Panel Approved',
          detail: autoPromotedToU
            ? 'All U-Level Master Trainer gates met. Matrix upgraded to U.'
            : 'TWI & Panel approved; awaiting >=80% Mastery Exam.',
          actor: ROLE_LABELS[activeRole],
          outcome: autoPromotedToU ? 'PASS' : 'INFO',
        }),
      };
    });
  };

  const handleAddQuestions = (newQuestions: QuestionItem[], sourceLabel: string) => {
    setState((prev) => ({
      ...prev,
      questions: [...newQuestions, ...prev.questions],
      auditLogs: appendLog(prev, {
        employeeCode: 'BANK',
        employeeName: 'Question Paper',
        module: newQuestions[0]?.module || 'L',
        action: 'Excel Paper Uploaded',
        detail: `Added ${newQuestions.length} question(s) from ${sourceLabel}.`,
        actor: ROLE_LABELS[activeRole],
        outcome: 'INFO',
      }),
    }));
  };

  const handleDeleteQuestion = (questionId: string) => {
    setState((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== questionId),
    }));
  };

  const handleSubmitExamResult = (
    employeeId: string,
    module: ModuleCode,
    scorePercent: number,
    correctCount: number,
    totalCount: number
  ) => {
    const threshold = getPassThresholdForModule(module);
    const passed = scorePercent >= threshold;

    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target) return prev;

      let updated = target;
      let autoPromotedMsg = '';

      if (module === 'I') {
        const res = reconcileIModuleState({
          ...target,
          iProgress: {
            ...target.iProgress,
            classroomAutoScore: scorePercent,
          },
        });
        updated = res.employee;
        if (updated.iProgress.stage === 'MF_HANDOVER_READY') {
          autoPromotedMsg = ' Unlocked Minifactory Assignment!';
        }
      } else if (module === 'L') {
        const res = reconcileLModuleState({
          ...target,
          lProgress: {
            ...target.lProgress,
            examScore: scorePercent,
            examPassedDate: passed ? reportDate : target.lProgress.examPassedDate,
          },
        });
        updated = res.employee;
        if (res.autoPromotedToL) {
          autoPromotedMsg = ' SKILL MATRIX AUTO-UPDATED → LEVEL L!';
        }
      } else if (module === 'O') {
        const res = reconcileOModuleState({
          ...target,
          oProgress: {
            ...target.oProgress,
            examScore: scorePercent,
          },
        });
        updated = res.employee;
        if (res.autoPromotedToO) {
          autoPromotedMsg = ' SKILL MATRIX AUTO-UPDATED → LEVEL O!';
        }
      } else if (module === 'U') {
        const res = reconcileUModuleState({
          ...target,
          uProgress: {
            ...target.uProgress,
            masteryExamScore: scorePercent,
          },
        });
        updated = res.employee;
        if (res.autoPromotedToU) {
          autoPromotedMsg = ' SKILL MATRIX AUTO-UPDATED → LEVEL U!';
        }
      }

      const attempt: ExamAttempt = {
        id: `att-${Date.now()}`,
        employeeCode: target.code,
        module,
        date: reportDate,
        scorePercent,
        correctCount,
        totalCount,
        passed,
        evaluationMode: module === 'I' ? 'GURUKUL_AUTO' : 'EXCEL_IMMEDIATE',
      };

      notify(
        passed ? 'pass' : 'warn',
        `${target.code} ${target.name} scored ${scorePercent}% on ${module}-Level Exam (${
          passed ? 'IMMEDIATE PASS' : `Requires >= ${threshold}%`
        }).${autoPromotedMsg}`
      );

      return {
        ...prev,
        employees: prev.employees.map((e) => (e.id === employeeId ? updated : e)),
        examAttempts: [attempt, ...prev.examAttempts],
        auditLogs: appendLog(prev, {
          employeeCode: target.code,
          employeeName: target.name,
          module,
          action: passed ? `${module}-Exam Immediate Pass` : `${module}-Exam Retest`,
          detail: `Scored ${scorePercent}% (${correctCount}/${totalCount}, min >= ${threshold}%).${autoPromotedMsg}`,
          actor: 'Evaluation Engine',
          outcome: passed ? 'PASS' : 'WARN',
        }),
      };
    });
  };

  const handleLaunchExam = (employeeId: string, module: ModuleCode) => {
    setExamPreselect({ employeeId, module });
    setExamSubMode('SIMULATOR');
    setActiveTab('exams');
  };

  const handleResetDemo = () => {
    window.localStorage.removeItem(STORAGE_KEY);
    setState({
      employees: INITIAL_EMPLOYEES,
      questions: INITIAL_QUESTIONS,
      auditLogs: INITIAL_AUDIT_LOGS,
      emailLogs: INITIAL_EMAIL_LOGS,
      examAttempts: [],
    });
    setLineSlicer('ALL');
    setShiftSlicer('ALL');
    notify('info', 'Reset shopfloor dataset to initial Gurukul baseline.');
  };

  const navTabs: { id: NavTab; label: string; icon: typeof GitBranch }[] = [
    { id: 'overview', label: 'Trainee Tracker (Home)', icon: GitBranch },
    { id: 'i-module', label: 'I-Level Workbench', icon: UserCheck },
    { id: 'lou-modules', label: 'L-O-U Upskilling', icon: Layers },
    { id: 'exams', label: 'Excel Bank & Exams', icon: FileSpreadsheet },
    { id: 'matrix', label: 'Skill Matrix', icon: Grid3x3 },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* STICKY 2-ROW EXECUTIVE MIS COMMAND BAR (.topbar) */}
      <header className="topbar">
        <div className="topbar-row flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="mis-grad-blue px-2 py-1 rounded-[4px] tracking-wider whitespace-nowrap shrink-0"
              style={{ fontSize: '10px', fontWeight: 900 }}
            >
              EXECUTIVE
            </span>
            <div className="min-w-0">
              <div
                className="leading-tight truncate"
                style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-main)' }}
              >
                Gurukul SkillOps MIS
              </div>
              <div
                className="leading-tight truncate"
                style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}
              >
                Batch Intake · 5d Training · Minifactory 45+10d OJT · I-L-O-U Skill Matrix
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label="Reporting date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="mis-date-input tabular-nums"
            />

            <select
              aria-label="Line slicer"
              value={lineSlicer}
              onChange={(e) => setLineSlicer(e.target.value)}
              className="mis-slicer"
            >
              <option value="ALL">All Minifactories</option>
              <option value="Unassigned (Gurukul)">Unassigned (Gurukul)</option>
              {allLines.map((line) => (
                <option key={line} value={line}>
                  {line}
                </option>
              ))}
            </select>

            <select
              aria-label="Shift slicer"
              value={shiftSlicer}
              onChange={(e) => setShiftSlicer(e.target.value)}
              className="mis-slicer"
            >
              <option value="ALL">All Shifts</option>
              <option value="Unassigned">Unassigned (Gurukul)</option>
              <option value="Shift A">Shift A</option>
              <option value="Shift B">Shift B</option>
              <option value="Shift C">Shift C</option>
            </select>

            <select
              aria-label="Role selector"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as UserRole)}
              className="mis-slicer"
            >
              <option value="GURUKUL_TRAINER">Role: Gurukul Trainer</option>
              <option value="SHIFT_SUPERVISOR">Role: Shift Supervisor</option>
              <option value="PRODUCTION_SUPERVISOR">Role: Prod. Supervisor</option>
            </select>

            <button
              type="button"
              onClick={() => setLightMode((prev) => !prev)}
              className="mis-btn mis-btn-secondary"
              title="Toggle Dark / Light Mode"
            >
              {lightMode ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              {lightMode ? 'Dark' : 'Light'}
            </button>

            <button
              type="button"
              onClick={() => exportSkillMatrixExcel(slicedEmployees, stations)}
              className="mis-btn mis-grad-green"
            >
              <Download className="w-3 h-3" />
              Export Matrix
            </button>

            <button
              type="button"
              onClick={() => setEnrollOpen(true)}
              className="mis-btn mis-grad-blue"
            >
              <Plus className="w-3 h-3" />
              New Gurukul Batch
            </button>
          </div>
        </div>

        {/* ROW 2: Horizontal Navigation Tabs + Inline Sub-Tab Strip */}
        <div className="topbar-row flex-wrap">
          <nav className="flex items-center gap-1 overflow-x-auto">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    backgroundColor: active ? 'var(--blue)' : 'transparent',
                    color: active ? '#ffffff' : 'var(--text-muted)',
                  }}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 overflow-x-auto">
            {activeTab === 'i-module' && (
              <>
                <span className="mis-micro-label mr-1">FILTER:</span>
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'GURUKUL', label: '5d Gurukul / MF' },
                    { id: 'ACTIVE_OJT', label: '45+10d OJT & Report' },
                    { id: 'STOP_WORK', label: 'Stop Work' },
                    { id: 'CERTIFIED', label: 'I-Cert' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setIStageFilter(sub.id)}
                    className={`mis-btn ${
                      iStageFilter === sub.id ? 'mis-grad-blue' : 'mis-btn-secondary'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </>
            )}

            {activeTab === 'lou-modules' && (
              <>
                <span className="mis-micro-label mr-1">MODULE:</span>
                {(
                  [
                    { id: 'L', label: 'L-Level (TPM · 60%)' },
                    { id: 'O', label: 'O-Level (Critical · 75%)' },
                    { id: 'U', label: 'U-Level (Master · 80%)' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setLouSubTab(sub.id)}
                    className={`mis-btn ${
                      louSubTab === sub.id ? 'mis-grad-blue' : 'mis-btn-secondary'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </>
            )}

            {activeTab === 'exams' && (
              <>
                <button
                  type="button"
                  onClick={() => setExamSubMode('BANK')}
                  className={`mis-btn ${
                    examSubMode === 'BANK' ? 'mis-grad-blue' : 'mis-btn-secondary'
                  }`}
                >
                  Excel Question Bank
                </button>
                <button
                  type="button"
                  onClick={() => setExamSubMode('SIMULATOR')}
                  className={`mis-btn ${
                    examSubMode === 'SIMULATOR' ? 'mis-grad-green' : 'mis-btn-secondary'
                  }`}
                >
                  Immediate Auto-Exam
                </button>
              </>
            )}

            {(activeTab === 'overview' || activeTab === 'matrix') && (
              <>
                <span className="mis-badge mis-badge-muted tabular-nums">
                  VIEWING {slicedEmployees.length}/{state.employees.length} TRAINEES
                </span>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="mis-btn mis-btn-secondary"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Baseline
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Live Evaluation Notification Strip */}
      {feedbackNotice && (
        <div
          className="px-3 py-1.5 border-b flex items-center justify-between gap-2 text-[10.5px] font-bold"
          style={{
            backgroundColor:
              feedbackNotice.tone === 'pass'
                ? 'rgba(16, 185, 129, 0.16)'
                : feedbackNotice.tone === 'block'
                  ? 'rgba(239, 68, 68, 0.18)'
                  : feedbackNotice.tone === 'warn'
                    ? 'rgba(245, 158, 11, 0.16)'
                    : 'rgba(37, 99, 235, 0.16)',
            borderColor: 'var(--border)',
            color:
              feedbackNotice.tone === 'pass'
                ? 'var(--green)'
                : feedbackNotice.tone === 'block'
                  ? 'var(--red)'
                  : feedbackNotice.tone === 'warn'
                    ? 'var(--amber)'
                    : 'var(--blue)',
          }}
        >
          <span>{feedbackNotice.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackNotice(null)}
            aria-label="Dismiss notification"
            className="opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Cockpit Viewport */}
      <main className="flex-1 p-2">
        {activeTab === 'overview' && (
          <OverviewAndFlowView
            employees={slicedEmployees}
            stations={
              lineSlicer === 'ALL' || lineSlicer === 'Unassigned (Gurukul)'
                ? stations
                : stations.filter((s) => s.line === lineSlicer)
            }
            allStations={stations}
            auditLogs={state.auditLogs}
            onNavigate={setActiveTab}
            onOpenNewBatch={() => setEnrollOpen(true)}
            onUpdateGurukulScores={handleUpdateGurukulScores}
            onAssignMinifactory={handleAssignMinifactory}
            onLogHardCopySubmission={handleLogHardCopySubmission}
            onSubmitOnlineOjtMarks={handleSubmitOnlineOjtMarks}
            onSendHardReportToGurukul={handleSendHardReportToGurukul}
            onAcceptHardReportGurukul={handleAcceptHardReportGurukul}
            onLaunchExam={handleLaunchExam}
          />
        )}

        {activeTab === 'i-module' && (
          <IModulePipelineView
            employees={slicedEmployees}
            stations={stations}
            activeRole={activeRole}
            stageFilter={iStageFilter}
            onUpdateGurukulScores={handleUpdateGurukulScores}
            onAssignMinifactory={handleAssignMinifactory}
            onUpdateOjtDays={handleUpdateOjtDays}
            onLogHardCopySubmission={handleLogHardCopySubmission}
            onSubmitOnlineOjtMarks={handleSubmitOnlineOjtMarks}
            onSendHardReportToGurukul={handleSendHardReportToGurukul}
            onAcceptHardReportGurukul={handleAcceptHardReportGurukul}
            onReEnrollFromStopWork={handleReEnrollFromStopWork}
            onLaunchExam={handleLaunchExam}
          />
        )}

        {activeTab === 'lou-modules' && (
          <LOUModulesView
            employees={slicedEmployees}
            stations={stations}
            emailLogs={state.emailLogs}
            activeSubTab={louSubTab}
            onNominateL={handleNominateL}
            onApproveShiftSupervisorMailL={handleApproveShiftSupervisorMailL}
            onCompleteLOneWeekTpm={handleCompleteLOneWeekTpm}
            onNominateO={handleNominateO}
            onCompleteOCurriculumAndAudit={handleCompleteOCurriculumAndAudit}
            onNominateU={handleNominateU}
            onCompleteUTwiAndPanel={handleCompleteUTwiAndPanel}
            onLaunchExam={handleLaunchExam}
          />
        )}

        {activeTab === 'exams' && (
          <ExamAndExcelView
            employees={state.employees}
            questions={state.questions}
            examAttempts={state.examAttempts}
            subMode={examSubMode}
            onChangeSubMode={setExamSubMode}
            preselectedTarget={examPreselect}
            onAddQuestions={handleAddQuestions}
            onDeleteQuestion={handleDeleteQuestion}
            onSubmitExamResult={handleSubmitExamResult}
          />
        )}

        {activeTab === 'matrix' && (
          <SkillMatrixView
            employees={slicedEmployees}
            stations={stations}
            globalLineFilter={
              lineSlicer === 'Unassigned (Gurukul)' ? 'ALL' : lineSlicer
            }
          />
        )}
      </main>

      {enrollOpen && (
        <EnrollModal
          employees={state.employees}
          onClose={() => setEnrollOpen(false)}
          onCreateBatch={handleCreateBatch}
        />
      )}
    </div>
  );
}
