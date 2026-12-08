import {
  CurriculumThresholds,
  EmployeeRecord,
  IModuleProgress,
  LModuleProgress,
  ManufacturingStation,
  ModuleCode,
  OModuleProgress,
  SkillLevel,
  UModuleProgress,
} from '../types/training';

export const CURRICULUM_THRESHOLDS: CurriculumThresholds = {
  iDexterityMin: 90,
  iClassroomMin: 60,
  iTrainingDays: 5,
  iOjtFirstChanceDays: 45,
  iOjtSubmissionGraceDays: 10, // 45 + 10 = 55 days submission window
  iOjtOnlinePassMark: 60,
  iOjtMaxExtensionDays: 90,
  lExamMin: 60,
  lTrainingDays: 6,
  oExamMin: 75,
  oZeroDefectDays: 30,
  uExamMin: 80,
};

export const SKILL_RANK: Record<SkillLevel, number> = {
  NONE: 0,
  I: 1,
  L: 2,
  O: 3,
  U: 4,
};

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates the next sequential Gurukul auto-batch number (e.g. GKL-2026-B06).
 */
export function generateNextBatchNumber(
  employees: EmployeeRecord[],
  batchStartDate: string
): string {
  const year = (batchStartDate || todayIso()).slice(0, 4);
  let maxSeq = 0;
  const regex = /B(\d+)$/i;
  for (const emp of employees) {
    const match = emp.iProgress.batchNo?.match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  return `GKL-${year}-B${String(maxSeq + 1).padStart(2, '0')}`;
}

export function computeClassroomCombined(
  manualScore: number | null,
  autoScore: number | null
): number | null {
  if (manualScore !== null && autoScore !== null) {
    return Math.round(manualScore * 0.4 + autoScore * 0.6);
  }
  if (autoScore !== null) return Math.round(autoScore);
  if (manualScore !== null) return Math.round(manualScore);
  return null;
}

export function evaluateIGurukulGate(progress: IModuleProgress): {
  dexterityPassed: boolean;
  classroomPassed: boolean;
  allPassed: boolean;
  reason: string;
} {
  const dex = progress.dexterityScore ?? 0;
  const cls = progress.classroomCombinedScore ?? 0;
  const dexterityPassed =
    progress.dexterityScore !== null && dex >= CURRICULUM_THRESHOLDS.iDexterityMin;
  const classroomPassed =
    progress.classroomCombinedScore !== null && cls >= CURRICULUM_THRESHOLDS.iClassroomMin;
  const allPassed = dexterityPassed && classroomPassed;

  if (progress.dexterityScore === null || progress.classroomCombinedScore === null) {
    return {
      dexterityPassed,
      classroomPassed,
      allPassed: false,
      reason: 'Awaiting post-5-day Dexterity % and Classroom test scores.',
    };
  }
  if (!dexterityPassed && !classroomPassed) {
    return {
      dexterityPassed,
      classroomPassed,
      allPassed: false,
      reason: `Dexterity (${dex}% < 90%) and Classroom (${cls}% < 60%) below pass mark.`,
    };
  }
  if (!dexterityPassed) {
    return {
      dexterityPassed,
      classroomPassed,
      allPassed: false,
      reason: `Dexterity ${dex}% is below required >= 90%.`,
    };
  }
  if (!classroomPassed) {
    return {
      dexterityPassed,
      classroomPassed,
      allPassed: false,
      reason: `Classroom ${cls}% is below required >= 60%.`,
    };
  }
  return {
    dexterityPassed: true,
    classroomPassed: true,
    allPassed: true,
    reason: 'Passed 5-Day Gurukul Test. Ready for Minifactory assignment.',
  };
}

/**
 * Reconciles the complete I-Level flow:
 * Batch Intake (Start/End, Auto Batch#) -> 5-Day Training -> Post-5d Test (Dex>=90, Cls>=60) ->
 * Minifactory Assignment -> 45d OJT + 10d Report Submission Window -> Shift Supervisor Hard Copy Evaluation & Online Marks ->
 * Hard OJT Report Sent to Gurukul -> Gurukul Trainer Accepts [Y] -> Auto-Update Skill Matrix as Level I.
 */
export function reconcileIModuleState(employee: EmployeeRecord): {
  employee: EmployeeRecord;
  autoPromotedToI: boolean;
  triggeredStopWork: boolean;
} {
  const ip = { ...employee.iProgress };
  ip.classroomCombinedScore = computeClassroomCombined(
    ip.classroomManualScore,
    ip.classroomAutoScore
  );

  if (ip.handoverDate) {
    ip.ojtDueDate45 = ip.ojtDueDate45 || addDaysIso(ip.handoverDate, 45);
    ip.ojtSubmissionDeadline55 =
      ip.ojtSubmissionDeadline55 || addDaysIso(ip.handoverDate, 55);
  }

  let autoPromotedToI = false;
  let triggeredStopWork = false;
  const skills = { ...employee.skills };

  if (
    (ip.stage === 'OJT_EXTENSION_SECOND_CHANCE' || ip.stage === 'OJT_FIRST_CHANCE') &&
    (ip.secondChance90Result === 'NO' ||
      ip.ojtDaysElapsed > CURRICULUM_THRESHOLDS.iOjtMaxExtensionDays)
  ) {
    ip.stage = 'STOP_WORK';
    ip.stopWorkReason =
      ip.secondChance90Result === 'NO'
        ? 'Failed 90-day 2nd chance OJT evaluation. Mandatory Stop Work enforced.'
        : `OJT duration exceeded 90 days (Day ${ip.ojtDaysElapsed}) without supervisor pass.`;
    triggeredStopWork = true;
  } else if (ip.stage === 'GURUKUL_CLASSROOM') {
    const gate = evaluateIGurukulGate(ip);
    if (gate.allPassed) {
      ip.stage = 'MF_HANDOVER_READY';
    }
  } else if (ip.stage === 'OJT_PASSED_PENDING_BOOK') {
    if (ip.recordBookSubmittedBySupervisor && ip.recordBookVerifiedByGurukul) {
      ip.stage = 'I_CERTIFIED';
      ip.autoUpdatedDate = ip.autoUpdatedDate || todayIso();
      if (SKILL_RANK[skills[employee.primaryStationId] || 'NONE'] < SKILL_RANK.I) {
        skills[employee.primaryStationId] = 'I';
        autoPromotedToI = true;
      }
    }
  }

  return {
    employee: {
      ...employee,
      skills,
      iProgress: ip,
    },
    autoPromotedToI,
    triggeredStopWork,
  };
}

export function reconcileLModuleState(employee: EmployeeRecord): {
  employee: EmployeeRecord;
  autoPromotedToL: boolean;
} {
  const lp: LModuleProgress = { ...employee.lProgress };
  const skills = { ...employee.skills };
  let autoPromotedToL = false;

  const hasILevel = SKILL_RANK[skills[employee.primaryStationId] || 'NONE'] >= SKILL_RANK.I;
  if (!hasILevel) {
    return { employee, autoPromotedToL: false };
  }

  if (
    lp.supervisorReviewApproved &&
    lp.returnedToShopfloor &&
    lp.oneWeekTrainingDays >= CURRICULUM_THRESHOLDS.lTrainingDays &&
    lp.examScore !== null &&
    lp.examScore >= CURRICULUM_THRESHOLDS.lExamMin
  ) {
    lp.stage = 'L_CERTIFIED';
    lp.autoUpdatedDate = lp.autoUpdatedDate || todayIso();
    if (SKILL_RANK[skills[employee.primaryStationId] || 'NONE'] < SKILL_RANK.L) {
      skills[employee.primaryStationId] = 'L';
      autoPromotedToL = true;
    }
  }

  return {
    employee: { ...employee, skills, lProgress: lp },
    autoPromotedToL,
  };
}

export function reconcileOModuleState(employee: EmployeeRecord): {
  employee: EmployeeRecord;
  autoPromotedToO: boolean;
} {
  const op: OModuleProgress = { ...employee.oProgress };
  const skills = { ...employee.skills };
  let autoPromotedToO = false;

  const targetStation = op.targetCriticalStationId || employee.primaryStationId;
  const hasLLevel = SKILL_RANK[skills[employee.primaryStationId] || 'NONE'] >= SKILL_RANK.L;
  if (!hasLLevel) {
    return { employee, autoPromotedToO: false };
  }

  if (
    op.examScore !== null &&
    op.examScore >= CURRICULUM_THRESHOLDS.oExamMin &&
    op.zeroDefectAuditDays >= CURRICULUM_THRESHOLDS.oZeroDefectDays &&
    op.practicalAuditPassed &&
    Boolean(op.supervisorSignOff)
  ) {
    op.stage = 'O_CERTIFIED';
    op.autoUpdatedDate = op.autoUpdatedDate || todayIso();
    if (SKILL_RANK[skills[targetStation] || 'NONE'] < SKILL_RANK.O) {
      skills[targetStation] = 'O';
      autoPromotedToO = true;
    }
    if (SKILL_RANK[skills[employee.primaryStationId] || 'NONE'] < SKILL_RANK.O) {
      skills[employee.primaryStationId] = 'O';
    }
  }

  return {
    employee: { ...employee, skills, oProgress: op },
    autoPromotedToO,
  };
}

export function reconcileUModuleState(employee: EmployeeRecord): {
  employee: EmployeeRecord;
  autoPromotedToU: boolean;
} {
  const up: UModuleProgress = { ...employee.uProgress };
  const skills = { ...employee.skills };
  let autoPromotedToU = false;

  const hasOLevel = Object.values(skills).some((lvl) => SKILL_RANK[lvl] >= SKILL_RANK.O);
  if (!hasOLevel) {
    return { employee, autoPromotedToU: false };
  }

  if (
    up.twiCompleted &&
    up.kaizenVerified &&
    up.masteryExamScore !== null &&
    up.masteryExamScore >= CURRICULUM_THRESHOLDS.uExamMin &&
    up.gurukulPanelApproved
  ) {
    up.stage = 'U_CERTIFIED';
    up.autoUpdatedDate = up.autoUpdatedDate || todayIso();
    if (SKILL_RANK[skills[employee.primaryStationId] || 'NONE'] < SKILL_RANK.U) {
      skills[employee.primaryStationId] = 'U';
      autoPromotedToU = true;
    }
  }

  return {
    employee: { ...employee, skills, uProgress: up },
    autoPromotedToU,
  };
}

export function getPassThresholdForModule(module: ModuleCode): number {
  switch (module) {
    case 'I':
      return CURRICULUM_THRESHOLDS.iClassroomMin;
    case 'L':
      return CURRICULUM_THRESHOLDS.lExamMin;
    case 'O':
      return CURRICULUM_THRESHOLDS.oExamMin;
    case 'U':
      return CURRICULUM_THRESHOLDS.uExamMin;
  }
}

export function getHighestSkillLevel(employee: EmployeeRecord): SkillLevel {
  let highest: SkillLevel = 'NONE';
  for (const level of Object.values(employee.skills)) {
    if (SKILL_RANK[level] > SKILL_RANK[highest]) {
      highest = level;
    }
  }
  return highest;
}

export function isClearedForStation(
  employee: EmployeeRecord,
  station: ManufacturingStation
): { cleared: boolean; reason: string } {
  if (employee.iProgress.stage === 'STOP_WORK') {
    return { cleared: false, reason: 'Stop Work Lockout (>90 Days OJT)' };
  }
  const current = employee.skills[station.id] || 'NONE';
  if (SKILL_RANK[current] >= SKILL_RANK[station.requiredMinLevel]) {
    return { cleared: true, reason: `Certified Level ${current}` };
  }
  return {
    cleared: false,
    reason: station.isCritical
      ? `Critical Station requires Level ${station.requiredMinLevel} (current: ${current})`
      : `Requires Level ${station.requiredMinLevel} (current: ${current})`,
  };
}
