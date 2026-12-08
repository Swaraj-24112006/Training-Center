import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  Plus,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  EmployeeRecord,
  ExamAttempt,
  ModuleCode,
  QuestionItem,
} from '../types/training';
import { getPassThresholdForModule } from '../engine/evaluationEngine';
import {
  downloadQuestionTemplateExcel,
  parseQuestionPaperExcel,
} from '../utils/excelUtils';
import { MisPanel } from './MisPanel';

interface ExamAndExcelViewProps {
  employees: EmployeeRecord[];
  questions: QuestionItem[];
  examAttempts: ExamAttempt[];
  subMode: 'SIMULATOR' | 'BANK';
  onChangeSubMode: (mode: 'SIMULATOR' | 'BANK') => void;
  preselectedTarget: { employeeId: string; module: ModuleCode } | null;
  onAddQuestions: (newQuestions: QuestionItem[], sourceLabel: string) => void;
  onDeleteQuestion: (questionId: string) => void;
  onSubmitExamResult: (
    employeeId: string,
    module: ModuleCode,
    scorePercent: number,
    correctCount: number,
    totalCount: number
  ) => void;
}

export function ExamAndExcelView({
  employees,
  questions,
  examAttempts,
  subMode,
  onChangeSubMode,
  preselectedTarget,
  onAddQuestions,
  onDeleteQuestion,
  onSubmitExamResult,
}: ExamAndExcelViewProps) {
  const [selectedModule, setSelectedModule] = useState<ModuleCode>(
    preselectedTarget?.module || 'L'
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    preselectedTarget?.employeeId || employees[0]?.id || ''
  );

  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [showManualAdd, setShowManualAdd] = useState(false);
  const [qTopic, setQTopic] = useState('TPM Autonomous Maintenance');
  const [qText, setQText] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [lastResult, setLastResult] = useState<{
    employeeName: string;
    module: ModuleCode;
    scorePercent: number;
    correctCount: number;
    totalCount: number;
    passed: boolean;
    threshold: number;
  } | null>(null);

  useEffect(() => {
    if (preselectedTarget) {
      onChangeSubMode('SIMULATOR');
      setSelectedModule(preselectedTarget.module);
      setSelectedEmployeeId(preselectedTarget.employeeId);
      setAnswers({});
      setLastResult(null);
    }
  }, [preselectedTarget, onChangeSubMode]);

  const moduleQuestions = useMemo(
    () => questions.filter((q) => q.module === selectedModule),
    [questions, selectedModule]
  );

  const selectedEmployee =
    employees.find((e) => e.id === selectedEmployeeId) || employees[0];
  const passThreshold = getPassThresholdForModule(selectedModule);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { questions: parsed, errors } = await parseQuestionPaperExcel(
        file,
        selectedModule
      );
      if (parsed.length === 0) {
        setUploadStatus({
          type: 'error',
          message:
            errors[0] ||
            'No valid rows found. Download the .xlsx template to verify columns (Module, Topic, Question, OptionA..D, CorrectOption).',
        });
      } else {
        onAddQuestions(parsed, file.name);
        setUploadStatus({
          type: 'success',
          message: `Imported ${parsed.length} question(s) from ${file.name}${
            errors.length > 0 ? ` (${errors.length} skipped)` : ''
          }. Ready for immediate evaluation.`,
        });
      }
    } catch {
      setUploadStatus({
        type: 'error',
        message: 'Could not read file. Use .xlsx, .xls, or .csv format.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleManualAdd = () => {
    if (!qText.trim() || !optA.trim() || !optB.trim()) return;
    const item: QuestionItem = {
      id: `q-man-${Date.now()}`,
      module: selectedModule,
      topic: qTopic.trim() || 'Shopfloor Standard',
      question: qText.trim(),
      options: [
        optA.trim(),
        optB.trim(),
        optC.trim() || 'None of the above',
        optD.trim() || 'All of the above',
      ],
      correctIndex: correctIdx,
      sourceFile: 'Manual Entry',
    };
    onAddQuestions([item], 'Manual Entry');
    setQText('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setShowManualAdd(false);
  };

  const handleEvaluateImmediately = () => {
    if (!selectedEmployee || moduleQuestions.length === 0) return;
    let correct = 0;
    moduleQuestions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) {
        correct += 1;
      }
    });
    const scorePercent = Math.round((correct / moduleQuestions.length) * 100);
    const passed = scorePercent >= passThreshold;

    onSubmitExamResult(
      selectedEmployee.id,
      selectedModule,
      scorePercent,
      correct,
      moduleQuestions.length
    );

    setLastResult({
      employeeName: `${selectedEmployee.code} · ${selectedEmployee.name}`,
      module: selectedModule,
      scorePercent,
      correctCount: correct,
      totalCount: moduleQuestions.length,
      passed,
      threshold: passThreshold,
    });
  };

  return (
    <div className="space-y-2">
      {/* Compact Module Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-[5px] border"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-1">
          <span className="mis-micro-label mr-1">MODULE BANK:</span>
          {(['I', 'L', 'O', 'U'] as ModuleCode[]).map((mod) => {
            const count = questions.filter((q) => q.module === mod).length;
            const active = selectedModule === mod;
            return (
              <button
                key={mod}
                type="button"
                onClick={() => {
                  setSelectedModule(mod);
                  setAnswers({});
                  setLastResult(null);
                }}
                className={`mis-btn tabular-nums ${
                  active ? 'mis-grad-blue' : 'mis-btn-secondary'
                }`}
              >
                {mod}-Level ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="mis-badge mis-badge-green tabular-nums">
            PASS THRESHOLD &gt;= {passThreshold}%
          </span>
          <span className="mis-badge mis-badge-cyan">
            {selectedModule === 'I' ? 'GURUKUL AUTO EVAL' : 'EXCEL IMMEDIATE EVAL'}
          </span>
        </div>
      </div>

      {/* EXCEL QUESTION PAPER UPLOAD & BANK */}
      {subMode === 'BANK' && (
        <div className="space-y-2">
          <MisPanel
            title={`EXCEL QUESTION PAPER UPLOADER — ${selectedModule}-LEVEL`}
            subtitle="Columns: Module, Topic, Question, OptionA..D, CorrectOption"
            badge={
              <span className="mis-badge mis-badge-blue">
                <FileSpreadsheet className="w-3 h-3" />
                XLSX / CSV
              </span>
            }
            tools={
              <>
                <button
                  type="button"
                  onClick={() => downloadQuestionTemplateExcel(selectedModule)}
                  className="mis-btn mis-btn-secondary"
                >
                  <Download className="w-3 h-3" />
                  Template .xlsx
                </button>
                <label className="mis-btn mis-grad-green cursor-pointer">
                  <Upload className="w-3 h-3" />
                  Upload Excel Paper
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowManualAdd((prev) => !prev)}
                  className="mis-btn mis-grad-blue"
                >
                  <Plus className="w-3 h-3" />
                  Add Question
                </button>
              </>
            }
            bodyClassName="p-2.5 space-y-2"
          >
            {uploadStatus && (
              <div
                className="px-2.5 py-1.5 rounded-[4px] border text-[10.5px] font-bold"
                style={{
                  backgroundColor:
                    uploadStatus.type === 'success'
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(239, 68, 68, 0.14)',
                  borderColor:
                    uploadStatus.type === 'success'
                      ? 'rgba(16, 185, 129, 0.45)'
                      : 'rgba(239, 68, 68, 0.45)',
                  color: uploadStatus.type === 'success' ? 'var(--green)' : 'var(--red)',
                }}
              >
                {uploadStatus.message}
              </div>
            )}

            {showManualAdd && (
              <div
                className="p-2.5 rounded-[4px] border space-y-2"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block mis-micro-label mb-0.5">Topic</label>
                    <input
                      type="text"
                      value={qTopic}
                      onChange={(e) => setQTopic(e.target.value)}
                      className="w-full px-2 py-1 text-[10.5px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block mis-micro-label mb-0.5">Question Text</label>
                    <input
                      type="text"
                      value={qText}
                      onChange={(e) => setQText(e.target.value)}
                      placeholder="Enter shopfloor MCQ question..."
                      className="w-full px-2 py-1 text-[10.5px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
                  <input
                    type="text"
                    value={optA}
                    onChange={(e) => setOptA(e.target.value)}
                    placeholder="Option A"
                    className="px-2 py-1 text-[10.5px]"
                  />
                  <input
                    type="text"
                    value={optB}
                    onChange={(e) => setOptB(e.target.value)}
                    placeholder="Option B"
                    className="px-2 py-1 text-[10.5px]"
                  />
                  <input
                    type="text"
                    value={optC}
                    onChange={(e) => setOptC(e.target.value)}
                    placeholder="Option C"
                    className="px-2 py-1 text-[10.5px]"
                  />
                  <input
                    type="text"
                    value={optD}
                    onChange={(e) => setOptD(e.target.value)}
                    placeholder="Option D"
                    className="px-2 py-1 text-[10.5px]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="mis-micro-label mr-1">Correct Option:</span>
                    {(['A', 'B', 'C', 'D'] as const).map((lbl, idx) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setCorrectIdx(idx)}
                        className={`mis-btn ${
                          correctIdx === idx ? 'mis-grad-blue' : 'mis-btn-secondary'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleManualAdd}
                    className="mis-btn mis-grad-green"
                  >
                    Save to {selectedModule}-Level Bank
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[470px] overflow-auto border rounded-[4px]" style={{ borderColor: 'var(--border)' }}>
              <table className="mis-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Topic / Source</th>
                    <th>Question &amp; Options</th>
                    <th className="text-right">Key</th>
                    <th className="text-right">Del</th>
                  </tr>
                </thead>
                <tbody>
                  {moduleQuestions.map((q, idx) => (
                    <tr key={q.id}>
                      <td className="font-bold tabular-nums whitespace-nowrap">Q{idx + 1}</td>
                      <td className="whitespace-nowrap">
                        <div className="font-bold">{q.topic}</div>
                        <div className="text-[9.5px] text-[var(--text-muted)]">
                          {q.sourceFile || 'Gurukul Bank'}
                        </div>
                      </td>
                      <td>
                        <div className="font-bold mb-1">{q.question}</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[10px]">
                          {q.options.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              style={{
                                color:
                                  oIdx === q.correctIndex
                                    ? 'var(--green)'
                                    : 'var(--text-muted)',
                                fontWeight: oIdx === q.correctIndex ? 700 : 400,
                              }}
                            >
                              {String.fromCharCode(65 + oIdx)}. {opt}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="text-right">
                        <span className="mis-badge mis-badge-green">
                          {String.fromCharCode(65 + q.correctIndex)}
                        </span>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteQuestion(q.id)}
                          aria-label="Delete question"
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--red)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>
                      ACTIVE {selectedModule}-LEVEL PAPER: {moduleQuestions.length} QUESTIONS
                    </td>
                    <td colSpan={2} className="text-right">
                      <button
                        type="button"
                        onClick={() => onChangeSubMode('SIMULATOR')}
                        className="mis-btn mis-grad-blue"
                      >
                        <Play className="w-3 h-3" />
                        Run Immediate Exam
                      </button>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </MisPanel>
        </div>
      )}

      {/* IMMEDIATE AUTO-EVALUATION EXAM SIMULATOR */}
      {subMode === 'SIMULATOR' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 items-start">
          <MisPanel
            title={`${selectedModule}-LEVEL IMMEDIATE AUTO-EVALUATION EXAM (PASS >= ${passThreshold}%)`}
            tools={
              <div className="flex items-center gap-1.5">
                <span className="mis-micro-label">Examinee:</span>
                <select
                  value={selectedEmployee?.id || ''}
                  onChange={(e) => {
                    setSelectedEmployeeId(e.target.value);
                    setLastResult(null);
                  }}
                  className="mis-slicer"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.code} — {emp.name} ({emp.line})
                    </option>
                  ))}
                </select>
              </div>
            }
            className="xl:col-span-8"
          >
            {lastResult && (
              <div
                className="px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2"
                style={{
                  backgroundColor: lastResult.passed
                    ? 'rgba(16, 185, 129, 0.14)'
                    : 'rgba(239, 68, 68, 0.14)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center gap-2">
                  {lastResult.passed ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--green)' }} />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--red)' }} />
                  )}
                  <div>
                    <span
                      className="font-extrabold text-[11px]"
                      style={{ color: lastResult.passed ? 'var(--green)' : 'var(--red)' }}
                    >
                      {lastResult.passed ? 'IMMEDIATE PASS' : 'RETEST REQUIRED'} —{' '}
                      {lastResult.employeeName}
                    </span>
                    <span className="ml-2 text-[10.5px] tabular-nums">
                      Score: <strong>{lastResult.scorePercent}%</strong> ({lastResult.correctCount}/
                      {lastResult.totalCount} · Threshold &gt;= {lastResult.threshold}%)
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setLastResult(null);
                  }}
                  className="mis-btn mis-btn-secondary"
                >
                  Reset Paper
                </button>
              </div>
            )}

            <div className="divide-y divide-[var(--border)] max-h-[500px] overflow-auto">
              {moduleQuestions.map((q, idx) => (
                <div key={q.id} className="p-2.5 space-y-1.5">
                  <div className="text-[11px]">
                    <span className="mis-badge mis-badge-blue mr-1.5">Q{idx + 1}</span>
                    <span className="font-bold">{q.question}</span>
                    <span className="ml-1.5 text-[9.5px] text-[var(--text-muted)]">
                      · {q.topic}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {q.options.map((opt, oIdx) => {
                      const chosen = answers[q.id] === oIdx;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: oIdx,
                            }))
                          }
                          className="text-left px-2.5 py-1.5 rounded-[4px] border text-[10.5px] cursor-pointer transition-colors"
                          style={{
                            backgroundColor: chosen
                              ? 'rgba(37, 99, 235, 0.2)'
                              : 'var(--bg-input)',
                            borderColor: chosen ? 'var(--blue)' : 'var(--border)',
                            color: 'var(--text-main)',
                            fontWeight: chosen ? 700 : 400,
                          }}
                        >
                          <span className="font-bold mr-1.5 text-[var(--text-muted)]">
                            {String.fromCharCode(65 + oIdx)}.
                          </span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div
              className="px-3 py-2 border-t flex items-center justify-between"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
            >
              <span className="mis-micro-label tabular-nums">
                ANSWERED {Object.keys(answers).length} / {moduleQuestions.length}
              </span>
              <button
                type="button"
                onClick={handleEvaluateImmediately}
                disabled={moduleQuestions.length === 0}
                className="mis-btn mis-grad-green px-3 py-1.5 disabled:opacity-50"
              >
                Submit &amp; Evaluate Immediately
              </button>
            </div>
          </MisPanel>

          <MisPanel
            title="RECENT AUTO-EVALUATED ATTEMPTS"
            badge={
              <span className="mis-badge mis-badge-muted tabular-nums">
                {examAttempts.length}
              </span>
            }
            className="xl:col-span-4"
          >
            <div className="max-h-[540px] overflow-auto">
              <table className="mis-table">
                <thead>
                  <tr>
                    <th>Operator</th>
                    <th>Mod</th>
                    <th className="text-right">Score</th>
                    <th className="text-right">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {examAttempts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center text-[var(--text-muted)] py-8">
                        Submit an exam to record immediate auto-grading results.
                      </td>
                    </tr>
                  ) : (
                    examAttempts.map((att) => {
                      const emp = employees.find((e) => e.code === att.employeeCode);
                      return (
                        <tr key={att.id}>
                          <td>
                            <div className="font-bold">
                              {att.employeeCode} · {emp?.name || 'Operator'}
                            </div>
                            <div className="text-[9.5px] text-[var(--text-muted)] tabular-nums">
                              {att.date} · {att.correctCount}/{att.totalCount}
                            </div>
                          </td>
                          <td>
                            <span className="mis-badge mis-badge-blue">{att.module}</span>
                          </td>
                          <td className="text-right tabular-nums font-bold">
                            {att.scorePercent}%
                          </td>
                          <td className="text-right">
                            <span
                              className={`mis-badge ${
                                att.passed ? 'mis-badge-green' : 'mis-badge-red'
                              }`}
                            >
                              {att.passed ? 'PASS' : 'RETEST'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </MisPanel>
        </div>
      )}
    </div>
  );
}
