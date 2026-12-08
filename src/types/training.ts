export type SkillLevel = 'NONE' | 'I' | 'L' | 'O' | 'U';

export type ModuleCode = 'I' | 'L' | 'O' | 'U';

export type UserRole = 'GURUKUL_TRAINER' | 'PRODUCTION_SUPERVISOR' | 'SHIFT_SUPERVISOR';

export type IModuleStage =
  | 'GURUKUL_CLASSROOM'
  | 'MF_HANDOVER_READY'
  | 'OJT_FIRST_CHANCE'
  | 'OJT_EXTENSION_SECOND_CHANCE'
  | 'OJT_PASSED_PENDING_BOOK'
  | 'I_CERTIFIED'
  | 'STOP_WORK';

export type LModuleStage =
  | 'NOT_STARTED'
  | 'NOMINATED'
  | 'SUPERVISOR_MAIL_REVIEW'
  | 'GURUKUL_TPM_TRAINING'
  | 'EXAM_PENDING'
  | 'L_CERTIFIED';

export type OModuleStage =
  | 'NOT_STARTED'
  | 'NOMINATED'
  | 'CRITICAL_STATION_CURRICULUM'
  | 'EXAM_AND_AUDIT'
  | 'O_CERTIFIED';

export type UModuleStage =
  | 'NOT_STARTED'
  | 'NOMINATED'
  | 'TWI_AND_KAIZEN'
  | 'MASTERY_EXAM_AND_PANEL'
  | 'U_CERTIFIED';

export interface ManufacturingStation {
  id: string;
  code: string;
  name: string;
  line: string;
  isCritical: boolean;
  requiredMinLevel: SkillLevel;
}

export interface QuestionItem {
  id: string;
  module: ModuleCode;
  topic: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  sourceFile?: string;
}

export interface ExamAttempt {
  id: string;
  employeeCode: string;
  module: ModuleCode;
  date: string;
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  passed: boolean;
  evaluationMode: 'GURUKUL_AUTO' | 'EXCEL_IMMEDIATE';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  employeeCode: string;
  employeeName: string;
  module: ModuleCode;
  action: string;
  detail: string;
  actor: string;
  outcome: 'PASS' | 'WARN' | 'BLOCK' | 'INFO';
}

export interface EmailNotificationLog {
  id: string;
  sentAt: string;
  to: string;
  subject: string;
  employeeCode: string;
  employeeName: string;
  body: string;
  status: 'SENT' | 'REVIEWED';
}

export interface IModuleProgress {
  stage: IModuleStage;
  batchNo: string; // Auto-assigned batch number e.g. GKL-2026-B01
  batchStartDate: string;
  batchEndDate: string; // 5-day Gurukul training end date
  daysInGurukul: number; // 1..5
  dexterityScore: number | null; // Requires >= 90%
  classroomManualScore: number | null;
  classroomAutoScore: number | null;
  classroomCombinedScore: number | null; // Requires >= 60%
  handoverDate: string | null; // Date assigned to Minifactory (OJT Start Date)
  handoverLine: string | null; // Assigned Minifactory name
  ojtDueDate45: string | null; // Handover + 45 days
  ojtSubmissionDeadline55: string | null; // Handover + 45 + 10 = 55 days
  ojtDaysElapsed: number; // 0..90+
  firstChance45Result: 'PENDING' | 'YES' | 'NO';
  extensionGrantedBy: string | null;
  extensionDate: string | null;
  secondChance90Result: 'PENDING' | 'YES' | 'NO';
  hardCopySubmittedToSupervisor: boolean;
  hardCopySubmittedDate: string | null;
  ojtOnlineMarks: number | null; // Marks entered online by Shift Supervisor from hard copy OJT
  supervisorOjtPassedBy: string | null;
  supervisorOjtPassedDate: string | null;
  recordBookSubmittedBySupervisor: boolean; // Hard OJT report sent to Gurukul by Shift Supervisor
  hardCopySentToGurukulDate: string | null;
  recordBookVerifiedByGurukul: boolean; // Accepted by Gurukul Trainer [Y]
  autoUpdatedDate: string | null; // Auto Skill Matrix update timestamp
  stopWorkReason: string | null;
}

export interface LModuleProgress {
  stage: LModuleStage;
  nominatedBy: string | null;
  nominatedDate: string | null;
  supervisorReviewMailSent: boolean;
  supervisorReviewApproved: boolean;
  tpmTopicsCompleted: string[];
  oneWeekTrainingDays: number;
  returnedToShopfloor: boolean;
  examScore: number | null;
  examPassedDate: string | null;
  autoUpdatedDate: string | null;
}

export interface OModuleProgress {
  stage: OModuleStage;
  nominatedBy: string | null;
  targetCriticalStationId: string | null;
  curriculumTopicsCompleted: string[];
  examScore: number | null;
  zeroDefectAuditDays: number;
  practicalAuditPassed: boolean;
  supervisorSignOff: string | null;
  autoUpdatedDate: string | null;
}

export interface UModuleProgress {
  stage: UModuleStage;
  nominatedBy: string | null;
  twiCompleted: boolean;
  kaizenProjectTitle: string | null;
  kaizenVerified: boolean;
  masteryExamScore: number | null;
  gurukulPanelApproved: boolean;
  autoUpdatedDate: string | null;
}

export interface EmployeeRecord {
  id: string;
  code: string;
  name: string;
  sex: 'Male' | 'Female' | 'Other';
  age: number;
  qualification: string;
  experienceYears: number;
  category: 'New Joinee' | 'Operator' | 'Senior Operator' | 'Team Lead';
  line: string; // 'Unassigned (Gurukul)' until post-test Minifactory assignment
  primaryStationId: string;
  shift: 'Unassigned' | 'Shift A' | 'Shift B' | 'Shift C';
  supervisorName: string;
  joinDate: string;
  skills: Record<string, SkillLevel>;
  iProgress: IModuleProgress;
  lProgress: LModuleProgress;
  oProgress: OModuleProgress;
  uProgress: UModuleProgress;
}

export interface CurriculumThresholds {
  iDexterityMin: number;
  iClassroomMin: number;
  iTrainingDays: number;
  iOjtFirstChanceDays: number;
  iOjtSubmissionGraceDays: number; // +10 days after 45d OJT
  iOjtOnlinePassMark: number; // 60%
  iOjtMaxExtensionDays: number;
  lExamMin: number;
  lTrainingDays: number;
  oExamMin: number;
  oZeroDefectDays: number;
  uExamMin: number;
}
