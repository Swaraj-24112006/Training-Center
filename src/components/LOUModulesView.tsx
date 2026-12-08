import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Mail,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import {
  EmailNotificationLog,
  EmployeeRecord,
  ManufacturingStation,
  ModuleCode,
} from '../types/training';
import { SKILL_RANK } from '../engine/evaluationEngine';
import { SkillQuadrantGlyph } from './SkillQuadrantGlyph';
import { MisPanel } from './MisPanel';

interface LOUModulesViewProps {
  employees: EmployeeRecord[];
  stations: ManufacturingStation[];
  emailLogs: EmailNotificationLog[];
  activeSubTab: 'L' | 'O' | 'U';
  onNominateL: (employeeId: string) => void;
  onApproveShiftSupervisorMailL: (employeeId: string) => void;
  onCompleteLOneWeekTpm: (employeeId: string, topics: string[]) => void;
  onNominateO: (employeeId: string, criticalStationId: string) => void;
  onCompleteOCurriculumAndAudit: (
    employeeId: string,
    zeroDefectDays: number,
    signOffSupervisor: string
  ) => void;
  onNominateU: (employeeId: string, kaizenTitle: string) => void;
  onCompleteUTwiAndPanel: (employeeId: string) => void;
  onLaunchExam: (employeeId: string, module: ModuleCode) => void;
}

const DEFAULT_TPM_TOPICS = [
  'Jishu Hozen (CLIT)',
  'Red/White Tagging',
  'OEE Loss Tree',
  'Poka-Yoke Check',
];

export function LOUModulesView({
  employees,
  stations,
  emailLogs,
  activeSubTab,
  onNominateL,
  onApproveShiftSupervisorMailL,
  onCompleteLOneWeekTpm,
  onNominateO,
  onCompleteOCurriculumAndAudit,
  onNominateU,
  onCompleteUTwiAndPanel,
  onLaunchExam,
}: LOUModulesViewProps) {
  const [selectedCriticalStation, setSelectedCriticalStation] = useState<string>(
    stations.find((s) => s.isCritical)?.id || stations[0]?.id || ''
  );
  const [kaizenDraft, setKaizenDraft] = useState<string>(
    'Standardized Changeover Shadow-Board & TWI Guide'
  );

  const criticalStations = stations.filter((s) => s.isCritical);

  const lCandidates = employees.filter(
    (e) =>
      SKILL_RANK[e.skills[e.primaryStationId] || 'NONE'] >= SKILL_RANK.I &&
      e.iProgress.stage === 'I_CERTIFIED'
  );

  const oCandidates = employees.filter(
    (e) => SKILL_RANK[e.skills[e.primaryStationId] || 'NONE'] >= SKILL_RANK.L
  );

  const uCandidates = employees.filter((e) =>
    Object.values(e.skills).some((lvl) => SKILL_RANK[lvl] >= SKILL_RANK.O)
  );

  return (
    <div className="space-y-2">
      {/* L-LEVEL MODULE */}
      {activeSubTab === 'L' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-start">
          <MisPanel
            title="L-LEVEL TRAINING PIPELINE (NOMINATION → MAIL REVIEW → 1-WK TPM → 60% IMMEDIATE)"
            badge={
              <span className="mis-badge mis-badge-cyan tabular-nums">
                {lCandidates.length} ELIGIBLE
              </span>
            }
            className="xl:col-span-8"
          >
            <div className="max-h-[580px] overflow-auto">
              <table className="mis-table">
                <thead>
                  <tr>
                    <th>Operator / Line</th>
                    <th>1. Nomination</th>
                    <th>2. Mail Review</th>
                    <th>3. 1-Wk TPM</th>
                    <th className="text-right">4. Exam (&gt;=60%)</th>
                    <th className="text-right">Matrix</th>
                    <th className="text-right">Next Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center text-[var(--text-muted)] py-8">
                        No I-Level certified operators in current filter. Complete an operator&apos;s I-Level Record Book [Y] first.
                      </td>
                    </tr>
                  ) : (
                    lCandidates.map((emp) => {
                      const lp = emp.lProgress;
                      return (
                        <tr key={emp.id}>
                          <td>
                            <div className="font-bold">
                              {emp.code} · {emp.name}
                            </div>
                            <div className="text-[9.5px] text-[var(--text-muted)]">
                              {emp.line} · Sup: {emp.supervisorName}
                            </div>
                          </td>
                          <td>
                            {lp.nominatedBy ? (
                              <span className="mis-badge mis-badge-blue">
                                {lp.nominatedBy}
                              </span>
                            ) : (
                              <span className="mis-badge mis-badge-muted">NOT NOMINATED</span>
                            )}
                          </td>
                          <td>
                            <span
                              className={`mis-badge ${
                                lp.supervisorReviewApproved
                                  ? 'mis-badge-green'
                                  : lp.supervisorReviewMailSent
                                    ? 'mis-badge-amber'
                                    : 'mis-badge-muted'
                              }`}
                            >
                              {lp.supervisorReviewApproved
                                ? 'APPROVED'
                                : lp.supervisorReviewMailSent
                                  ? 'MAIL SENT'
                                  : 'PENDING'}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`mis-badge tabular-nums ${
                                lp.returnedToShopfloor
                                  ? 'mis-badge-green'
                                  : lp.oneWeekTrainingDays > 0
                                    ? 'mis-badge-cyan'
                                    : 'mis-badge-muted'
                              }`}
                            >
                              {lp.returnedToShopfloor
                                ? 'RECORDED & BACK'
                                : `${lp.oneWeekTrainingDays}/6 DAYS`}
                            </span>
                          </td>
                          <td className="text-right tabular-nums">
                            {lp.examScore !== null ? (
                              <span
                                className={`mis-badge ${
                                  lp.examScore >= 60 ? 'mis-badge-green' : 'mis-badge-red'
                                }`}
                              >
                                {lp.examScore}%
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">—</span>
                            )}
                          </td>
                          <td className="text-right">
                            <SkillQuadrantGlyph
                              level={emp.skills[emp.primaryStationId] || 'I'}
                              size={16}
                            />
                          </td>
                          <td className="text-right whitespace-nowrap">
                            {lp.stage === 'NOT_STARTED' && (
                              <button
                                type="button"
                                onClick={() => onNominateL(emp.id)}
                                className="mis-btn mis-grad-blue"
                              >
                                <UserPlus className="w-3 h-3" />
                                Nominate &amp; Mail
                              </button>
                            )}
                            {lp.stage === 'SUPERVISOR_MAIL_REVIEW' && (
                              <button
                                type="button"
                                onClick={() => onApproveShiftSupervisorMailL(emp.id)}
                                className="mis-btn mis-grad-blue"
                              >
                                <Mail className="w-3 h-3" />
                                Approve Mail
                              </button>
                            )}
                            {lp.stage === 'GURUKUL_TPM_TRAINING' && (
                              <button
                                type="button"
                                onClick={() => onCompleteLOneWeekTpm(emp.id, DEFAULT_TPM_TOPICS)}
                                className="mis-btn mis-grad-blue"
                              >
                                <ClipboardList className="w-3 h-3" />
                                Record 1-Wk Back
                              </button>
                            )}
                            {lp.stage === 'EXAM_PENDING' && (
                              <button
                                type="button"
                                onClick={() => onLaunchExam(emp.id, 'L')}
                                className="mis-btn mis-grad-green"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Launch 60% Exam
                              </button>
                            )}
                            {lp.stage === 'L_CERTIFIED' && (
                              <span className="mis-badge mis-badge-green tabular-nums">
                                L-CERT {lp.autoUpdatedDate}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </MisPanel>

          <MisPanel
            title="SHIFT SUPERVISOR REVIEW MAIL DISPATCH"
            badge={<span className="mis-badge mis-badge-purple tabular-nums">{emailLogs.length}</span>}
            className="xl:col-span-4"
          >
            <div className="divide-y divide-[var(--border)] max-h-[580px] overflow-auto">
              {emailLogs.map((mail) => (
                <div key={mail.id} className="p-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
                      {mail.sentAt}
                    </span>
                    <span
                      className={`mis-badge ${
                        mail.status === 'REVIEWED' ? 'mis-badge-green' : 'mis-badge-amber'
                      }`}
                    >
                      {mail.status === 'REVIEWED' ? 'APPROVED' : 'AWAITING REVIEW'}
                    </span>
                  </div>
                  <div className="text-[10.5px] font-bold">{mail.subject}</div>
                  <div className="text-[9.5px] text-[var(--text-muted)]">To: {mail.to}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{mail.body}</div>
                </div>
              ))}
            </div>
          </MisPanel>
        </div>
      )}

      {/* O-LEVEL MODULE (CRITICAL STATION) */}
      {activeSubTab === 'O' && (
        <MisPanel
          title="O-LEVEL CRITICAL STATION CERTIFICATION (EXAM >= 75% + 30D ZERO-DEFECT AUDIT)"
          badge={
            <span className="mis-badge mis-badge-purple tabular-nums">
              {oCandidates.length} ELIGIBLE
            </span>
          }
          tools={
            <div className="flex items-center gap-1.5">
              <span className="mis-micro-label">Target Critical Station:</span>
              <select
                value={selectedCriticalStation}
                onChange={(e) => setSelectedCriticalStation(e.target.value)}
                className="mis-slicer"
              >
                {criticalStations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.code} — {st.name}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <div className="overflow-auto">
            <table className="mis-table">
              <thead>
                <tr>
                  <th>Operator / Line</th>
                  <th>Target Critical Station</th>
                  <th className="text-right">O-Exam (&gt;=75%)</th>
                  <th className="text-right">Zero-Defect Days</th>
                  <th className="text-right">Matrix</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {oCandidates.map((emp) => {
                  const op = emp.oProgress;
                  const targetStation = stations.find(
                    (s) => s.id === (op.targetCriticalStationId || selectedCriticalStation)
                  );
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div className="font-bold">
                          {emp.code} · {emp.name}
                        </div>
                        <div className="text-[9.5px] text-[var(--text-muted)]">{emp.line}</div>
                      </td>
                      <td>
                        <span className="mis-badge mis-badge-amber">
                          <ShieldAlert className="w-3 h-3" />
                          {targetStation?.code} · {targetStation?.name}
                        </span>
                      </td>
                      <td className="text-right tabular-nums font-bold">
                        {op.examScore !== null ? (
                          <span
                            className={`mis-badge ${
                              op.examScore >= 75 ? 'mis-badge-green' : 'mis-badge-red'
                            }`}
                          >
                            {op.examScore}%
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td className="text-right tabular-nums font-bold">
                        {op.zeroDefectAuditDays}/30d
                      </td>
                      <td className="text-right">
                        <SkillQuadrantGlyph
                          level={emp.skills[emp.primaryStationId] || 'L'}
                          size={16}
                        />
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {op.stage === 'NOT_STARTED' && (
                            <button
                              type="button"
                              onClick={() => onNominateO(emp.id, selectedCriticalStation)}
                              className="mis-btn mis-grad-blue"
                            >
                              Nominate Critical O-Level
                            </button>
                          )}
                          {(op.stage === 'CRITICAL_STATION_CURRICULUM' ||
                            op.stage === 'EXAM_AND_AUDIT') && (
                            <>
                              <button
                                type="button"
                                onClick={() => onLaunchExam(emp.id, 'O')}
                                className="mis-btn mis-btn-secondary"
                              >
                                Exam (&gt;=75%)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onCompleteOCurriculumAndAudit(emp.id, 30, emp.supervisorName)
                                }
                                className="mis-btn mis-grad-green"
                              >
                                Sign-Off 30d Audit
                              </button>
                            </>
                          )}
                          {op.stage === 'O_CERTIFIED' && (
                            <span className="mis-badge mis-badge-green tabular-nums">
                              O-CERT {op.autoUpdatedDate}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </MisPanel>
      )}

      {/* U-LEVEL MODULE (MASTER TRAINER & KAIZEN) */}
      {activeSubTab === 'U' && (
        <MisPanel
          title="U-LEVEL MASTER TRAINER & KAIZEN CERTIFICATION (EXAM >= 80% + TWI + PANEL)"
          badge={
            <span className="mis-badge mis-badge-green tabular-nums">
              {uCandidates.length} ELIGIBLE
            </span>
          }
          tools={
            <div className="flex items-center gap-1.5">
              <span className="mis-micro-label">Kaizen Title:</span>
              <input
                type="text"
                value={kaizenDraft}
                onChange={(e) => setKaizenDraft(e.target.value)}
                className="px-2 py-1 text-[10px] w-60"
              />
            </div>
          }
        >
          <div className="overflow-auto">
            <table className="mis-table">
              <thead>
                <tr>
                  <th>Operator / Line</th>
                  <th>Kaizen Project</th>
                  <th className="text-right">U-Exam (&gt;=80%)</th>
                  <th>Gurukul Panel</th>
                  <th className="text-right">Matrix</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {uCandidates.map((emp) => {
                  const up = emp.uProgress;
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div className="font-bold">
                          {emp.code} · {emp.name}
                        </div>
                        <div className="text-[9.5px] text-[var(--text-muted)]">{emp.line}</div>
                      </td>
                      <td>{up.kaizenProjectTitle || 'Not registered'}</td>
                      <td className="text-right tabular-nums">
                        {up.masteryExamScore !== null ? (
                          <span
                            className={`mis-badge ${
                              up.masteryExamScore >= 80 ? 'mis-badge-green' : 'mis-badge-red'
                            }`}
                          >
                            {up.masteryExamScore}%
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">—</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`mis-badge ${
                            up.gurukulPanelApproved ? 'mis-badge-green' : 'mis-badge-muted'
                          }`}
                        >
                          {up.gurukulPanelApproved ? 'APPROVED' : 'PENDING'}
                        </span>
                      </td>
                      <td className="text-right">
                        <SkillQuadrantGlyph
                          level={emp.skills[emp.primaryStationId] || 'O'}
                          size={16}
                        />
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {up.stage === 'NOT_STARTED' && (
                            <button
                              type="button"
                              onClick={() => onNominateU(emp.id, kaizenDraft)}
                              className="mis-btn mis-grad-blue"
                            >
                              Nominate U-Level
                            </button>
                          )}
                          {(up.stage === 'TWI_AND_KAIZEN' ||
                            up.stage === 'MASTERY_EXAM_AND_PANEL') && (
                            <>
                              <button
                                type="button"
                                onClick={() => onLaunchExam(emp.id, 'U')}
                                className="mis-btn mis-btn-secondary"
                              >
                                Exam (&gt;=80%)
                              </button>
                              <button
                                type="button"
                                onClick={() => onCompleteUTwiAndPanel(emp.id)}
                                className="mis-btn mis-grad-green"
                              >
                                <Award className="w-3 h-3" />
                                Approve TWI &amp; Panel
                              </button>
                            </>
                          )}
                          {up.stage === 'U_CERTIFIED' && (
                            <span className="mis-badge mis-badge-green tabular-nums">
                              U-MASTER {up.autoUpdatedDate}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </MisPanel>
      )}
    </div>
  );
}
