import * as XLSX from 'xlsx';
import {
  EmployeeRecord,
  ManufacturingStation,
  ModuleCode,
  QuestionItem,
} from '../types/training';

interface RawQuestionRow {
  Module?: string;
  Topic?: string;
  Question?: string;
  OptionA?: string;
  OptionB?: string;
  OptionC?: string;
  OptionD?: string;
  CorrectOption?: string | number;
}

function parseCorrectIndex(val: string | number | undefined): number {
  if (typeof val === 'number') {
    if (val >= 1 && val <= 4) return val - 1;
    if (val >= 0 && val <= 3) return val;
    return 0;
  }
  const clean = String(val || 'A').trim().toUpperCase();
  if (clean === 'A' || clean === '1' || clean === 'OPTIONA') return 0;
  if (clean === 'B' || clean === '2' || clean === 'OPTIONB') return 1;
  if (clean === 'C' || clean === '3' || clean === 'OPTIONC') return 2;
  if (clean === 'D' || clean === '4' || clean === 'OPTIOND') return 3;
  return 0;
}

function normalizeModule(val: string | undefined, fallback: ModuleCode): ModuleCode {
  const clean = String(val || '').trim().toUpperCase();
  if (clean === 'I' || clean === 'L' || clean === 'O' || clean === 'U') {
    return clean;
  }
  return fallback;
}

export async function parseQuestionPaperExcel(
  file: File,
  defaultModule: ModuleCode
): Promise<{ questions: QuestionItem[]; errors: string[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { questions: [], errors: ['Uploaded workbook contains no sheets.'] };
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<RawQuestionRow>(sheet, { defval: '' });

  const questions: QuestionItem[] = [];
  const errors: string[] = [];

  rows.forEach((row, idx) => {
    const qText = String(row.Question || '').trim();
    const optA = String(row.OptionA || '').trim();
    const optB = String(row.OptionB || '').trim();
    const optC = String(row.OptionC || '').trim();
    const optD = String(row.OptionD || '').trim();

    if (!qText || !optA || !optB) {
      errors.push(`Row ${idx + 2}: Skipped (missing Question or OptionA/OptionB).`);
      return;
    }

    questions.push({
      id: `q-xl-${Date.now()}-${idx}`,
      module: normalizeModule(row.Module, defaultModule),
      topic: String(row.Topic || 'General Shopfloor').trim(),
      question: qText,
      options: [optA, optB, optC || 'Not applicable', optD || 'All of the above'],
      correctIndex: parseCorrectIndex(row.CorrectOption),
      sourceFile: file.name,
    });
  });

  return { questions, errors };
}

export function downloadQuestionTemplateExcel(module: ModuleCode): void {
  const sampleRows: RawQuestionRow[] = [
    {
      Module: module,
      Topic: module === 'L' ? 'TPM Autonomous Maintenance' : 'Safety & SOP',
      Question:
        module === 'L'
          ? 'Which TPM pillar focuses on operator-led cleaning, inspection, and lubrication (CLIT)?'
          : 'What is the immediate action if an abnormal vibration or torque alarm triggers on the station?',
      OptionA:
        module === 'L'
          ? 'Jishu Hozen (Autonomous Maintenance)'
          : 'Stop machine, tag part, and notify Shift Supervisor',
      OptionB: module === 'L' ? 'Office TPM' : 'Continue cycle until shift end',
      OptionC:
        module === 'L' ? 'Early Equipment Management' : 'Reset alarm and clear fault log',
      OptionD:
        module === 'L' ? 'Development Management' : 'Pass part to next station without check',
      CorrectOption: 'A',
    },
    {
      Module: module,
      Topic: module === 'L' ? 'Defect Prevention' : '5S Discipline',
      Question:
        module === 'L'
          ? 'In 1-week L-level TPM training, what does an F-Tag (Red Tag) signify on shopfloor equipment?'
          : 'Which 5S step ensures every gauge and hand tool has a labeled shadow-board home?',
      OptionA: 'Routine lubrication completed',
      OptionB:
        module === 'L'
          ? 'Abnormality requiring maintenance technician support'
          : 'Seiton (Set in Order)',
      OptionC: 'Machine approved for high-speed run',
      OptionD: 'Shift handover completed',
      CorrectOption: 'B',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  worksheet['!cols'] = [
    { wch: 10 },
    { wch: 28 },
    { wch: 62 },
    { wch: 36 },
    { wch: 36 },
    { wch: 36 },
    { wch: 36 },
    { wch: 15 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `${module}_Question_Paper`);
  XLSX.writeFile(workbook, `Gurukul_${module}_Level_Question_Template.xlsx`);
}

export function exportSkillMatrixExcel(
  employees: EmployeeRecord[],
  stations: ManufacturingStation[]
): void {
  const rows = employees.map((emp) => {
    const base: Record<string, string | number> = {
      'Batch No': emp.iProgress.batchNo,
      'Emp Code': emp.code,
      'Trainee Name': emp.name,
      Sex: emp.sex,
      Age: emp.age,
      Qualification: emp.qualification,
      'Experience (Yrs)': emp.experienceYears === 0 ? 'Fresher' : emp.experienceYears,
      'Batch Start': emp.iProgress.batchStartDate,
      'Batch End': emp.iProgress.batchEndDate,
      'Dex %': emp.iProgress.dexterityScore ?? 'Pending',
      'Cls Test %': emp.iProgress.classroomCombinedScore ?? 'Pending',
      'Assigned Minifactory': emp.iProgress.handoverLine || 'Unassigned',
      Shift: emp.shift,
      'OJT Start': emp.iProgress.handoverDate || '—',
      'OJT 45+10d Due': emp.iProgress.ojtSubmissionDeadline55 || '—',
      'OJT Days': emp.iProgress.ojtDaysElapsed,
      'Hard Copy Submitted': emp.iProgress.hardCopySubmittedToSupervisor ? 'Yes' : 'No',
      'Online OJT Marks': emp.iProgress.ojtOnlineMarks ?? 'Pending',
      'Sent to Gurukul': emp.iProgress.recordBookSubmittedBySupervisor ? 'Yes' : 'No',
      'Gurukul Accepted [Y]': emp.iProgress.recordBookVerifiedByGurukul ? 'Yes' : 'No',
      'I-Module Stage': emp.iProgress.stage,
    };
    stations.forEach((st) => {
      const colLabel = `${st.code}${st.isCritical ? ' [CRITICAL]' : ''}`;
      base[colLabel] = emp.skills[st.id] || 'NONE';
    });
    return base;
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'ILOU_Skill_Matrix');
  XLSX.writeFile(
    workbook,
    `Gurukul_ILOU_Skill_Matrix_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export function exportTraineeLifecycleExcel(employees: EmployeeRecord[]): void {
  const rows = employees.map((emp) => ({
    'Auto Batch No': emp.iProgress.batchNo,
    'Emp Code': emp.code,
    'Trainee Name': emp.name,
    Sex: emp.sex,
    Age: emp.age,
    Qualification: emp.qualification,
    'Experience (Yrs)': emp.experienceYears === 0 ? 'Fresher' : emp.experienceYears,
    'Batch Start Date': emp.iProgress.batchStartDate,
    'Batch End Date (5d)': emp.iProgress.batchEndDate,
    '5-Day Training': `${emp.iProgress.daysInGurukul}/5 Days`,
    'Dexterity % (>=90)': emp.iProgress.dexterityScore ?? 'Pending',
    'Classroom Test % (>=60)': emp.iProgress.classroomCombinedScore ?? 'Pending',
    'Assigned Minifactory': emp.iProgress.handoverLine || 'Pending Test Pass',
    'Assigned Shift': emp.shift,
    'OJT Start Date': emp.iProgress.handoverDate || '—',
    'OJT 45d Target': emp.iProgress.ojtDueDate45 || '—',
    'OJT (45+10d) Submit Due': emp.iProgress.ojtSubmissionDeadline55 || '—',
    'OJT Days Elapsed': emp.iProgress.ojtDaysElapsed,
    'Hard Copy to Shift Sup.': emp.iProgress.hardCopySubmittedToSupervisor
      ? `Yes (${emp.iProgress.hardCopySubmittedDate || ''})`
      : 'Pending',
    'Shift Sup. Online OJT Mark': emp.iProgress.ojtOnlineMarks ?? 'Pending',
    'Hard Report Sent to Gurukul': emp.iProgress.recordBookSubmittedBySupervisor
      ? `Yes (${emp.iProgress.hardCopySentToGurukulDate || ''})`
      : 'Pending',
    'Gurukul Trainer Accepted': emp.iProgress.recordBookVerifiedByGurukul
      ? `Accepted (${emp.iProgress.autoUpdatedDate || ''})`
      : 'Pending',
    'Skill Matrix Level': emp.skills[emp.primaryStationId] || 'NONE',
    'Current Stage': emp.iProgress.stage,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Trainee_Batch_Tracker');
  XLSX.writeFile(
    workbook,
    `Gurukul_Trainee_Lifecycle_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
