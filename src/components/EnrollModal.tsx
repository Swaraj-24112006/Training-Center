import { FormEvent, useMemo, useState } from 'react';
import { Plus, Trash2, Users, X } from 'lucide-react';
import { EmployeeRecord } from '../types/training';
import { addDaysIso, generateNextBatchNumber, todayIso } from '../engine/evaluationEngine';

interface TraineeDraftRow {
  id: string;
  code: string;
  name: string;
  sex: 'Male' | 'Female' | 'Other';
  age: string;
  qualification: string;
  experienceYears: string;
}

interface EnrollModalProps {
  employees: EmployeeRecord[];
  onClose: () => void;
  onCreateBatch: (payload: {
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
  }) => void;
}

function getNextCode(employees: EmployeeRecord[], offset: number): string {
  let maxCode = 6020;
  for (const emp of employees) {
    const n = parseInt(emp.code, 10);
    if (!Number.isNaN(n) && n > maxCode) maxCode = n;
  }
  return String(maxCode + 1 + offset);
}

export function EnrollModal({ employees, onClose, onCreateBatch }: EnrollModalProps) {
  const defaultStart = todayIso();
  const [batchStartDate, setBatchStartDate] = useState(defaultStart);
  const [batchEndDate, setBatchEndDate] = useState(addDaysIso(defaultStart, 4));
  const [rows, setRows] = useState<TraineeDraftRow[]>([
    {
      id: 'row-1',
      code: getNextCode(employees, 0),
      name: '',
      sex: 'Male',
      age: '21',
      qualification: 'ITI Fitter',
      experienceYears: '0',
    },
  ]);

  const autoBatchNo = useMemo(
    () => generateNextBatchNumber(employees, batchStartDate),
    [employees, batchStartDate]
  );

  const handleStartDateChange = (newStart: string) => {
    setBatchStartDate(newStart);
    setBatchEndDate(addDaysIso(newStart, 4));
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length}`,
        code: getNextCode(employees, prev.length),
        name: '',
        sex: 'Male',
        age: '21',
        qualification: 'ITI Fitter',
        experienceYears: '0',
      },
    ]);
  };

  const handleUpdateRow = (
    id: string,
    field: keyof Omit<TraineeDraftRow, 'id'>,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleRemoveRow = (id: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validTrainees = rows
      .filter((r) => r.name.trim().length > 0 && r.code.trim().length > 0)
      .map((r) => ({
        code: r.code.trim(),
        name: r.name.trim(),
        sex: r.sex,
        age: Math.max(18, Math.min(65, parseInt(r.age, 10) || 21)),
        qualification: r.qualification.trim() || 'ITI',
        experienceYears: Math.max(0, parseFloat(r.experienceYears) || 0),
      }));
    if (validTrainees.length === 0) return;

    onCreateBatch({
      batchNo: autoBatchNo,
      batchStartDate,
      batchEndDate,
      trainees: validTrainees,
    });
    onClose();
  };

  return (
    <div className="mis-modal-backdrop" onClick={onClose}>
      <div
        className="mis-modal w-full max-w-4xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mis-modal-header">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: 'var(--blue)' }} />
            <div>
              <div className="mis-panel-title">
                NEW GURUKUL TRAINEE BATCH INTAKE (5-DAY TRAINING)
              </div>
              <div className="text-[9.5px] text-[var(--text-muted)]">
                Enter batch dates and trainee profile details (Name, Sex, Age, Qualification, Experience). Minifactory &amp; Shift are assigned post-test.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close batch intake dialog"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-3 space-y-3">
            {/* Batch Header Strip */}
            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-[5px] border"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}
            >
              <div>
                <label className="block mis-micro-label mb-1">
                  Auto-Assigned Batch No.
                </label>
                <div
                  className="px-2 py-1.5 rounded-[4px] border text-[11px] font-extrabold tabular-nums flex items-center justify-between"
                  style={{
                    backgroundColor: 'rgba(37, 99, 235, 0.14)',
                    borderColor: 'var(--blue)',
                    color: 'var(--text-main)',
                  }}
                >
                  <span>{autoBatchNo}</span>
                  <span className="mis-badge mis-badge-blue">AUTO</span>
                </div>
              </div>
              <div>
                <label className="block mis-micro-label mb-1">
                  Batch Start Date
                </label>
                <input
                  type="date"
                  required
                  value={batchStartDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full px-2 py-1.5 text-[11px] tabular-nums"
                />
              </div>
              <div>
                <label className="block mis-micro-label mb-1">
                  Batch End Date (5-Day Training)
                </label>
                <input
                  type="date"
                  required
                  value={batchEndDate}
                  onChange={(e) => setBatchEndDate(e.target.value)}
                  className="w-full px-2 py-1.5 text-[11px] tabular-nums"
                />
              </div>
            </div>

            {/* Trainees Demographic & Profile Table (No Shift Assigned at Intake) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="mis-micro-label">
                  BATCH TRAINEES ({rows.length} STUDENT{rows.length > 1 ? 'S' : ''})
                </span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="mis-btn mis-btn-secondary"
                >
                  <Plus className="w-3 h-3" />
                  Add Another Trainee
                </button>
              </div>

              <div
                className="border rounded-[4px] overflow-x-auto max-h-[280px] overflow-y-auto"
                style={{ borderColor: 'var(--border)' }}
              >
                <table className="mis-table">
                  <thead>
                    <tr>
                      <th style={{ width: '80px' }}>Code</th>
                      <th style={{ minWidth: '170px' }}>Trainee Name</th>
                      <th style={{ width: '92px' }}>Sex</th>
                      <th style={{ width: '68px' }}>Age</th>
                      <th style={{ width: '135px' }}>Qualification</th>
                      <th style={{ width: '92px' }}>Exp (Yrs)</th>
                      <th style={{ width: '36px' }} className="text-right">
                        Del
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="text"
                            required
                            value={row.code}
                            onChange={(e) =>
                              handleUpdateRow(row.id, 'code', e.target.value)
                            }
                            className="w-full px-1.5 py-1 text-[10.5px] font-bold tabular-nums"
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            required
                            value={row.name}
                            onChange={(e) =>
                              handleUpdateRow(row.id, 'name', e.target.value)
                            }
                            placeholder="Enter full name..."
                            className="w-full px-2 py-1 text-[10.5px]"
                          />
                        </td>
                        <td>
                          <select
                            value={row.sex}
                            onChange={(e) =>
                              handleUpdateRow(
                                row.id,
                                'sex',
                                e.target.value as 'Male' | 'Female' | 'Other'
                              )
                            }
                            className="w-full px-1.5 py-1 text-[10.5px]"
                          >
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            required
                            min={18}
                            max={65}
                            value={row.age}
                            onChange={(e) =>
                              handleUpdateRow(row.id, 'age', e.target.value)
                            }
                            className="w-full px-1.5 py-1 text-[10.5px] tabular-nums"
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            value={row.qualification}
                            onChange={(e) =>
                              handleUpdateRow(row.id, 'qualification', e.target.value)
                            }
                            placeholder="ITI / Diploma / HSC"
                            className="w-full px-1.5 py-1 text-[10.5px]"
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={40}
                            step={0.5}
                            value={row.experienceYears}
                            onChange={(e) =>
                              handleUpdateRow(row.id, 'experienceYears', e.target.value)
                            }
                            placeholder="0 = Fresher"
                            className="w-full px-1.5 py-1 text-[10.5px] tabular-nums"
                          />
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            disabled={rows.length <= 1}
                            onClick={() => handleRemoveRow(row.id)}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--red)] disabled:opacity-30 cursor-pointer"
                            aria-label="Remove trainee row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="mis-modal-footer">
            <span className="text-[9.5px] text-[var(--text-muted)] mr-auto">
              Shift &amp; Minifactory remain unassigned during Gurukul intake and are assigned after passing the 5-day test.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="mis-btn mis-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="mis-btn mis-grad-blue">
              Create Batch {autoBatchNo} ({rows.filter((r) => r.name.trim()).length || rows.length})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
