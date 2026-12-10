import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { COLLEGE_CONFIG } from '../constants/college';
import type {
  DailyLabActivityReport,
  DailyLabBatchSummary,
  QuizVivaMarkRecord,
  StudentLabHistoryRecord,
  User,
} from '../types';

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  return `${mins}m ${secs}s`;
}

export function formatTimestampTime(iso: string | null | undefined): string {
  if (!iso) return 'Not Recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// Formula-injection neutralizer for spreadsheet string cells
function safeSpreadsheetText(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderStudentReportOnPdfPage(
  doc: jsPDF,
  report: DailyLabActivityReport,
  facultyUser: User | null
): void {
  const marginX = 14;
  let y = 14;

  // Institutional Title Strip
  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  doc.text(`${COLLEGE_CONFIG.shortName} · DAILY LAB ACTIVITY REPORT (INDIVIDUAL)`, marginX, y);
  y += 5;

  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`${report.studentName} (${report.usn || 'NO-USN'})`, marginX, y);
  y += 5;

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${COLLEGE_CONFIG.name} · ${COLLEGE_CONFIG.department}`,
    marginX,
    y
  );
  y += 4.5;
  doc.text(
    `Subject: ${report.subjectCode} — ${report.subjectName} | Lab: ${report.labName} | Date: ${report.labDate}`,
    marginX,
    y
  );
  y += 4.5;
  doc.text(
    `Cohort: Semester ${report.semesterNumber} · ${report.batch} | Prepared By: ${
      facultyUser?.name || 'Faculty'
    } (${facultyUser?.employeeCode || 'FAC'})`,
    marginX,
    y
  );
  y += 4;

  // Summary Metrics Table
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    head: [['Activity Metric', 'Recorded Value', 'Evaluation Metric', 'Recorded Value']],
    body: [
      [
        'Login Time',
        formatTimestampTime(report.loginTime),
        'Attendance Status',
        report.attendanceStatus,
      ],
      [
        'Logout Time',
        formatTimestampTime(report.logoutTime),
        'Performance Status',
        report.performanceStatus,
      ],
      [
        'Active Coding Time',
        formatDurationSeconds(report.activeCodingTimeSeconds),
        'Conduction & Coding (/18)',
        String(report.conductionMarks),
      ],
      [
        'Idle Time',
        formatDurationSeconds(report.idleTimeSeconds),
        'Record Evaluation (/7)',
        String(report.recordMarks),
      ],
      [
        'Typing & Editing Time',
        formatDurationSeconds(report.typingEditingTimeSeconds),
        report.selectedActivityType === 'viva' ? 'Viva (/5)' : 'Quiz (/5)',
        String(report.vivaOrQuizMarks),
      ],
      [
        'Programs Written / Modified',
        `${report.programsWrittenCount} written / ${report.programsModifiedCount} modified (${report.codeModificationEvents} edits)`,
        'Deductions Applied',
        `-${report.deductionMarks}`,
      ],
      [
        'Total RUN Attempts',
        `${report.totalRunAttempts} total (${report.runOnlyAttempts} Run, ${report.submitAttempts} Submit)`,
        `Final Marks (/${report.maxMarks})`,
        report.finalMarks !== null ? `${report.finalMarks} / ${report.maxMarks}` : `Pending (${report.resultStatus})`,
      ],
      [
        'First Correct Output Run #',
        report.firstCorrectRunNumber !== null
          ? `Run #${report.firstCorrectRunNumber} (${formatTimestampTime(report.firstCorrectRunTimestamp)})`
          : 'Not achieved yet',
        'Compilation Summary',
        `${report.successfulCompilations} passed / ${report.failedCompilations} failed`,
      ],
    ],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  // Questions Completed & Pending Table
  const questionRows = [
    ...report.completedQuestions.map((q) => [
      `#${q.experimentNumber} ${q.experimentTitle}`,
      'Completed',
      String(q.runAttempts),
      q.firstCorrectRunNumber ? `Run #${q.firstCorrectRunNumber}` : '—',
    ]),
    ...report.pendingQuestions.map((q) => [
      `#${q.experimentNumber} ${q.experimentTitle}`,
      q.status,
      String(q.runAttempts),
      q.firstCorrectRunNumber ? `Run #${q.firstCorrectRunNumber}` : '—',
    ]),
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    head: [['Lab Question / Experiment', 'Status', 'Runs', 'Correct Output Run #']],
    body:
      questionRows.length > 0
        ? questionRows
        : [['No experiments mapped to this subject yet', '—', '0', '—']],
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  // Execution & Error Log Table
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7, cellPadding: 1.8 },
    columnStyles: {
      0: { cellWidth: 12 },
      1: { cellWidth: 20 },
      2: { cellWidth: 15 },
      3: { cellWidth: 38 },
      4: { cellWidth: 24 },
      5: { cellWidth: 'auto' },
    },
    head: [['Run #', 'Time', 'Action', 'Question', 'Result', 'Output / Error Details']],
    body:
      report.executionHistory.length > 0
        ? report.executionHistory.map((run) => [
            `#${run.runNumber}${run.isCorrectOutput && run.runNumber === report.firstCorrectRunNumber ? ' ★' : ''}`,
            formatTimestampTime(run.timestamp),
            `${run.actionType.toUpperCase()} (${run.language})`,
            run.experimentTitle.slice(0, 34),
            run.status +
              (run.totalTestCases !== undefined
                ? ` (${run.testCasesPassed ?? 0}/${run.totalTestCases})`
                : ''),
            (run.errorMessage || run.outputSnippet || (run.isCorrectOutput ? 'Correct output matched' : 'Executed cleanly')).slice(0, 120),
          ])
        : [['—', '—', '—', 'No code runs recorded during this session', '—', '—']],
  });
}

export function downloadIndividualReportPDF(
  report: DailyLabActivityReport,
  facultyUser: User | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderStudentReportOnPdfPage(doc, report, facultyUser);
  doc.save(
    `Daily_Lab_Report_${report.usn || report.studentName.replace(/\s+/g, '_')}_${report.subjectCode}_${report.labDate}.pdf`
  );
}

export function downloadBatchSummaryPDF(
  reports: DailyLabActivityReport[],
  summary: DailyLabBatchSummary,
  facultyUser: User | null
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 12;

  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  doc.text(`${COLLEGE_CONFIG.shortName} · DAILY LAB ACTIVITY BATCH SUMMARY REPORT`, marginX, 13);

  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Semester ${summary.semesterNumber} · ${summary.batch} — ${summary.subjectCode}: ${summary.subjectName}`,
    marginX,
    19
  );

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Lab Date: ${summary.labDate} | Lab: ${summary.labName} | Generated by: ${facultyUser?.name || 'Faculty'} (${
      facultyUser?.employeeCode || 'FAC'
    })`,
    marginX,
    24
  );

  autoTable(doc, {
    startY: 28,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    head: [[
      'Total Students',
      'Active / Present',
      'Absent',
      'Completed',
      'Avg Active (min)',
      'Avg Idle (min)',
      'Avg Typing (min)',
      'Total Runs',
      'Avg 1st Correct Run',
      'Batch Avg Marks',
    ]],
    body: [[
      String(summary.totalStudents),
      String(summary.presentOrActiveStudents),
      String(summary.absentStudents),
      String(summary.completedStudents),
      String(summary.averageActiveMinutes),
      String(summary.averageIdleMinutes),
      String(summary.averageTypingMinutes),
      String(summary.totalRunAttempts),
      summary.averageFirstCorrectRun !== null ? `#${summary.averageFirstCorrectRun}` : '—',
      summary.averageMarks !== null ? `${summary.averageMarks} / 30` : 'Pending',
    ]],
  });

  const nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;

  autoTable(doc, {
    startY: nextY,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    head: [[
      'USN',
      'Student Name',
      'Login',
      'Logout',
      'Active',
      'Idle',
      'Typing',
      'Written/Mod',
      'Runs',
      '1st Correct #',
      'Done / Pending',
      'Marks (/30)',
      'Performance',
    ]],
    body: reports.map((r) => [
      r.usn,
      r.studentName,
      formatTimestampTime(r.loginTime),
      formatTimestampTime(r.logoutTime),
      formatDurationSeconds(r.activeCodingTimeSeconds),
      formatDurationSeconds(r.idleTimeSeconds),
      formatDurationSeconds(r.typingEditingTimeSeconds),
      `${r.programsWrittenCount}/${r.programsModifiedCount}`,
      String(r.totalRunAttempts),
      r.firstCorrectRunNumber !== null ? `#${r.firstCorrectRunNumber}` : '—',
      `${r.completedQuestions.length} / ${r.pendingQuestions.length}`,
      r.finalMarks !== null ? `${r.finalMarks} / ${r.maxMarks}` : 'Pending',
      r.performanceStatus,
    ]),
  });

  doc.save(
    `Daily_Lab_Batch_Summary_Sem${summary.semesterNumber}_${summary.batch.replace(/\s+/g, '')}_${summary.subjectCode}_${summary.labDate}.pdf`
  );
}

export function downloadAllIndividualReportsPDF(
  reports: DailyLabActivityReport[],
  summary: DailyLabBatchSummary,
  facultyUser: User | null
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const marginX = 14;

  // Page 1: Batch Cover Sheet
  doc.setFontSize(9.5);
  doc.setTextColor(37, 99, 235);
  doc.text(`${COLLEGE_CONFIG.shortName} · ALL INDIVIDUAL STUDENT LAB ACTIVITY REPORTS`, marginX, 16);

  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Semester ${summary.semesterNumber} · ${summary.batch} (${reports.length} Individual Reports)`,
    marginX,
    23
  );

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${summary.subjectCode} — ${summary.subjectName}`, marginX, 29);
  doc.text(`Lab: ${summary.labName} | Date: ${summary.labDate}`, marginX, 34);
  doc.text(`Faculty: ${facultyUser?.name || 'Faculty'} (${facultyUser?.employeeCode || 'FAC'})`, marginX, 39);

  autoTable(doc, {
    startY: 45,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    head: [['#', 'USN', 'Student Name', 'Runs', '1st Correct', 'Active Time', 'Final Marks', 'Performance']],
    body: reports.map((r, idx) => [
      String(idx + 1),
      r.usn,
      r.studentName,
      String(r.totalRunAttempts),
      r.firstCorrectRunNumber !== null ? `Run #${r.firstCorrectRunNumber}` : '—',
      formatDurationSeconds(r.activeCodingTimeSeconds),
      r.finalMarks !== null ? `${r.finalMarks}/${r.maxMarks}` : 'Pending',
      r.performanceStatus,
    ]),
  });

  // One full dedicated section starting on a fresh page per student
  for (const rep of reports) {
    doc.addPage();
    renderStudentReportOnPdfPage(doc, rep, facultyUser);
  }

  doc.save(
    `All_Individual_Daily_Lab_Reports_Sem${summary.semesterNumber}_${summary.batch.replace(/\s+/g, '')}_${summary.subjectCode}_${summary.labDate}.pdf`
  );
}

function populateStudentWorksheet(
  ws: ExcelJS.Worksheet,
  report: DailyLabActivityReport,
  facultyUser: User | null
): void {
  ws.columns = [
    { width: 26 },
    { width: 28 },
    { width: 20 },
    { width: 24 },
    { width: 18 },
    { width: 42 },
  ];

  const titleRow = ws.addRow([
    `${COLLEGE_CONFIG.shortName} — Daily Lab Activity Report (${report.studentName} · ${report.usn})`,
  ]);
  titleRow.font = { bold: true, size: 13, color: { argb: 'FF1E3A8A' } };
  ws.addRow([
    safeSpreadsheetText(`${COLLEGE_CONFIG.name} · ${COLLEGE_CONFIG.department}`),
  ]);
  ws.addRow([
    safeSpreadsheetText(
      `Sem ${report.semesterNumber} ${report.batch} | ${report.subjectCode} - ${report.subjectName} | Lab: ${report.labName} | Date: ${report.labDate}`
    ),
  ]);
  ws.addRow([
    safeSpreadsheetText(`Faculty: ${facultyUser?.name || 'Faculty'} (${facultyUser?.employeeCode || 'FAC'})`),
  ]);
  ws.addRow([]);

  const metaHeader = ws.addRow(['Metric', 'Value', 'Evaluation Metric', 'Value']);
  metaHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  metaHeader.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  });

  const metricRows: Array<[string, string, string, string]> = [
    ['Student Name', report.studentName, 'USN', report.usn],
    ['Semester & Batch', `Sem ${report.semesterNumber} · ${report.batch}`, 'Attendance Status', report.attendanceStatus],
    ['Login Time', formatTimestampTime(report.loginTime), 'Performance', report.performanceStatus],
    ['Logout Time', formatTimestampTime(report.logoutTime), 'Conduction Marks (/18)', String(report.conductionMarks)],
    ['Active Coding Time', formatDurationSeconds(report.activeCodingTimeSeconds), 'Record Marks (/7)', String(report.recordMarks)],
    ['Idle Time', formatDurationSeconds(report.idleTimeSeconds), report.selectedActivityType === 'viva' ? 'Viva Marks (/5)' : 'Quiz Marks (/5)', String(report.vivaOrQuizMarks)],
    ['Typing / Editing Time', formatDurationSeconds(report.typingEditingTimeSeconds), 'Deductions', `-${report.deductionMarks}`],
    ['Programs Written / Modified', `${report.programsWrittenCount} written / ${report.programsModifiedCount} modified (${report.codeModificationEvents} edits)`, `Final Marks (/${report.maxMarks})`, report.finalMarks !== null ? `${report.finalMarks} / ${report.maxMarks}` : 'Pending'],
    ['Total RUN Attempts', `${report.totalRunAttempts} (${report.runOnlyAttempts} Run / ${report.submitAttempts} Submit)`, 'First Correct Output Run #', report.firstCorrectRunNumber !== null ? `Run #${report.firstCorrectRunNumber}` : 'Not achieved'],
  ];

  for (const mr of metricRows) {
    ws.addRow(mr.map(safeSpreadsheetText));
  }

  ws.addRow([]);
  const qHeader = ws.addRow(['Question / Experiment', 'Status', 'Runs', 'First Correct Run #']);
  qHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  qHeader.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
  });
  const allQ = [...report.completedQuestions, ...report.pendingQuestions];
  if (allQ.length === 0) {
    ws.addRow(['No questions mapped for this subject', '—', '0', '—']);
  } else {
    for (const q of allQ) {
      ws.addRow([
        safeSpreadsheetText(`Exp #${q.experimentNumber}: ${q.experimentTitle}`),
        q.status,
        q.runAttempts,
        q.firstCorrectRunNumber ? `Run #${q.firstCorrectRunNumber}` : '—',
      ]);
    }
  }

  ws.addRow([]);
  const runHeader = ws.addRow([
    'Run #',
    'Timestamp',
    'Action / Language',
    'Question',
    'Result / Status',
    'Error / Output Summary',
  ]);
  runHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  runHeader.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
  });

  if (report.executionHistory.length === 0) {
    ws.addRow(['—', '—', '—', 'No runs recorded', '—', '—']);
  } else {
    for (const run of report.executionHistory) {
      ws.addRow([
        run.runNumber,
        formatTimestampTime(run.timestamp),
        `${run.actionType.toUpperCase()} (${run.language.toUpperCase()})`,
        safeSpreadsheetText(run.experimentTitle),
        safeSpreadsheetText(
          run.status +
            (run.totalTestCases !== undefined
              ? ` (${run.testCasesPassed ?? 0}/${run.totalTestCases})`
              : '')
        ),
        safeSpreadsheetText(
          run.errorMessage ||
            run.outputSnippet ||
            (run.isCorrectOutput ? 'Correct output obtained' : 'Executed')
        ),
      ]);
    }
  }
}

function populateBatchSummaryWorksheet(
  ws: ExcelJS.Worksheet,
  reports: DailyLabActivityReport[],
  summary: DailyLabBatchSummary,
  facultyUser: User | null
): void {
  ws.columns = [
    { width: 15 },
    { width: 22 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 10 },
    { width: 14 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
  ];

  const tRow = ws.addRow([
    `${COLLEGE_CONFIG.shortName} — Daily Lab Activity Batch Summary (${summary.subjectCode} · Sem ${summary.semesterNumber} ${summary.batch})`,
  ]);
  tRow.font = { bold: true, size: 13, color: { argb: 'FF1E3A8A' } };
  ws.addRow([
    safeSpreadsheetText(
      `Lab Date: ${summary.labDate} | Lab: ${summary.labName} | Faculty: ${facultyUser?.name || 'Faculty'} (${
        facultyUser?.employeeCode || 'FAC'
      })`
    ),
  ]);
  ws.addRow([
    `Total Students: ${summary.totalStudents}`,
    `Present/Active: ${summary.presentOrActiveStudents}`,
    `Absent: ${summary.absentStudents}`,
    `Completed: ${summary.completedStudents}`,
    `Avg Active: ${summary.averageActiveMinutes}m`,
    `Avg Idle: ${summary.averageIdleMinutes}m`,
    `Avg Typing: ${summary.averageTypingMinutes}m`,
    `Total Runs: ${summary.totalRunAttempts}`,
    `Batch Avg Marks: ${summary.averageMarks ?? 'Pending'}`,
  ]);
  ws.addRow([]);

  const header = ws.addRow([
    'USN',
    'Student Name',
    'Login Time',
    'Logout Time',
    'Active Time',
    'Idle Time',
    'Typing Time',
    'Written / Modified',
    'Total Runs',
    '1st Correct Run #',
    'Completed / Pending',
    'Conduction+Rec+V/Q',
    'Final Marks (/30)',
    'Performance',
  ]);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  });

  for (const r of reports) {
    ws.addRow([
      safeSpreadsheetText(r.usn),
      safeSpreadsheetText(r.studentName),
      formatTimestampTime(r.loginTime),
      formatTimestampTime(r.logoutTime),
      formatDurationSeconds(r.activeCodingTimeSeconds),
      formatDurationSeconds(r.idleTimeSeconds),
      formatDurationSeconds(r.typingEditingTimeSeconds),
      `${r.programsWrittenCount} / ${r.programsModifiedCount}`,
      r.totalRunAttempts,
      r.firstCorrectRunNumber !== null ? `Run #${r.firstCorrectRunNumber}` : '—',
      `${r.completedQuestions.length} done / ${r.pendingQuestions.length} pending`,
      `${r.conductionMarks}+${r.recordMarks}+${r.vivaOrQuizMarks}`,
      r.finalMarks !== null ? `${r.finalMarks} / ${r.maxMarks}` : 'Pending',
      r.performanceStatus,
    ]);
  }
}

export async function downloadIndividualReportExcel(
  report: DailyLabActivityReport,
  facultyUser: User | null
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const safeName = `${report.usn || 'Student'}`.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Report';
  const ws = wb.addWorksheet(safeName);
  populateStudentWorksheet(ws, report, facultyUser);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(
    blob,
    `Daily_Lab_Report_${report.usn || report.studentName.replace(/\s+/g, '_')}_${report.subjectCode}_${report.labDate}.xlsx`
  );
}

export async function downloadBatchSummaryExcel(
  reports: DailyLabActivityReport[],
  summary: DailyLabBatchSummary,
  facultyUser: User | null
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Batch Summary');
  populateBatchSummaryWorksheet(ws, reports, summary, facultyUser);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(
    blob,
    `Daily_Lab_Batch_Summary_Sem${summary.semesterNumber}_${summary.batch.replace(/\s+/g, '')}_${summary.subjectCode}_${summary.labDate}.xlsx`
  );
}

export async function downloadAllIndividualReportsExcel(
  reports: DailyLabActivityReport[],
  summary: DailyLabBatchSummary,
  facultyUser: User | null
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const summaryWs = wb.addWorksheet('Batch Summary');
  populateBatchSummaryWorksheet(summaryWs, reports, summary, facultyUser);

  const usedNames = new Set<string>(['Batch Summary']);
  reports.forEach((rep, idx) => {
    const raw = `${rep.usn || `S${idx + 1}`}_${rep.studentName.split(' ')[0]}`
      .replace(/[\\/*?:[\]]/g, '')
      .slice(0, 27);
    let sheetName = raw || `Student_${idx + 1}`;
    if (usedNames.has(sheetName)) {
      sheetName = `${sheetName.slice(0, 24)}_${idx + 1}`;
    }
    usedNames.add(sheetName);
    const ws = wb.addWorksheet(sheetName);
    populateStudentWorksheet(ws, rep, facultyUser);
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(
    blob,
    `All_Individual_Daily_Lab_Reports_Sem${summary.semesterNumber}_${summary.batch.replace(/\s+/g, '')}_${summary.subjectCode}_${summary.labDate}.xlsx`
  );
}

export function downloadLabHistoryPDF(
  records: StudentLabHistoryRecord[],
  subtitle: string,
  facultyUser: User | null,
  filenamePrefix = 'Student_Lab_History'
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 12;

  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  doc.text(`${COLLEGE_CONFIG.shortName} · STUDENT LAB HISTORY REPORT`, marginX, 13);

  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(subtitle || 'Laboratory Completion & Evaluation History', marginX, 19);

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Records: ${records.length} | Generated By: ${facultyUser?.name || 'SmartLab'} (${
      facultyUser?.employeeCode || facultyUser?.usn || 'SYSTEM'
    }) | ${new Date().toISOString().split('T')[0]}`,
    marginX,
    24
  );

  autoTable(doc, {
    startY: 29,
    margin: { left: marginX, right: marginX },
    theme: 'striped',
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 7.5 },
    bodyStyles: { fontSize: 7.5 },
    head: [[
      'Date',
      'USN',
      'Student Name',
      'Batch',
      'Subject',
      'Experiment',
      'Start Time',
      'Completion Time',
      'Status',
      'Marks',
      'Faculty',
    ]],
    body: records.map((r) => [
      r.labDate,
      r.usn,
      r.studentName,
      `Sem ${r.semesterNumber} ${r.batch}`,
      `${r.subjectCode} - ${r.subjectName}`,
      r.experimentName,
      r.startTime ? formatTimestampTime(r.startTime) : '—',
      r.completionTime ? formatTimestampTime(r.completionTime) : '—',
      r.status,
      r.marks !== null && r.marks !== undefined ? `${r.marks} / ${r.maxMarks}` : 'Pending',
      r.facultyName,
    ]),
  });

  doc.save(`${filenamePrefix}_${new Date().toISOString().split('T')[0]}.pdf`);
}

export async function downloadLabHistoryExcel(
  records: StudentLabHistoryRecord[],
  subtitle: string,
  facultyUser: User | null,
  filenamePrefix = 'Student_Lab_History'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Student Lab History');
  ws.columns = [
    { width: 13 },
    { width: 14 },
    { width: 22 },
    { width: 15 },
    { width: 24 },
    { width: 30 },
    { width: 15 },
    { width: 16 },
    { width: 13 },
    { width: 14 },
    { width: 20 },
  ];

  const tRow = ws.addRow([safeSpreadsheetText(`${COLLEGE_CONFIG.shortName} — ${subtitle}`)]);
  tRow.font = { bold: true, size: 13, color: { argb: 'FF1E3A8A' } };
  ws.addRow([
    safeSpreadsheetText(
      `Generated By: ${facultyUser?.name || 'Faculty'} | Total Records: ${records.length} | Date: ${
        new Date().toISOString().split('T')[0]
      }`
    ),
  ]);
  ws.addRow([]);

  const header = ws.addRow([
    'Date',
    'USN',
    'Student Name',
    'Semester & Batch',
    'Subject',
    'Experiment Name',
    'Start Time',
    'Completion Time',
    'Status',
    'Marks',
    'Faculty Name',
  ]);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  });

  for (const r of records) {
    ws.addRow([
      safeSpreadsheetText(r.labDate),
      safeSpreadsheetText(r.usn),
      safeSpreadsheetText(r.studentName),
      safeSpreadsheetText(`Sem ${r.semesterNumber} ${r.batch}`),
      safeSpreadsheetText(`${r.subjectCode} - ${r.subjectName}`),
      safeSpreadsheetText(r.experimentName),
      safeSpreadsheetText(r.startTime ? formatTimestampTime(r.startTime) : '—'),
      safeSpreadsheetText(r.completionTime ? formatTimestampTime(r.completionTime) : '—'),
      safeSpreadsheetText(r.status),
      safeSpreadsheetText(r.marks !== null && r.marks !== undefined ? `${r.marks} / ${r.maxMarks}` : 'Pending'),
      safeSpreadsheetText(r.facultyName),
    ]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${filenamePrefix}_${new Date().toISOString().split('T')[0]}.xlsx`);
}

export async function downloadQuizVivaMarksExcel(
  records: QuizVivaMarkRecord[],
  subtitle: string,
  facultyUser: User | null
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Quiz & Viva Marks');
  ws.columns = [
    { width: 15 },
    { width: 24 },
    { width: 15 },
    { width: 28 },
    { width: 15 },
    { width: 15 },
    { width: 16 },
    { width: 22 },
  ];

  const tRow = ws.addRow([safeSpreadsheetText(`${COLLEGE_CONFIG.shortName} — ${subtitle}`)]);
  tRow.font = { bold: true, size: 13, color: { argb: 'FF1E3A8A' } };
  ws.addRow([
    safeSpreadsheetText(
      `Faculty: ${facultyUser?.name || 'Assigned Faculty'} | Students: ${records.length} | Date: ${
        new Date().toISOString().split('T')[0]
      }`
    ),
  ]);
  ws.addRow([]);

  const header = ws.addRow([
    'Student USN',
    'Student Name',
    'Batch',
    'Quiz Title',
    'Quiz Marks (Auto)',
    'Viva Marks (Manual)',
    'Total (Quiz + Viva)',
    'Assigned Faculty',
  ]);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  });

  for (const r of records) {
    ws.addRow([
      safeSpreadsheetText(r.usn || r.studentId),
      safeSpreadsheetText(r.studentName),
      safeSpreadsheetText(`Sem ${r.semesterNumber} ${r.batch}`),
      safeSpreadsheetText(r.quizTitle),
      `${r.quizMarks} / ${r.quizMaxMarks}`,
      `${r.vivaMarks} / ${r.vivaMaxMarks}`,
      `${r.totalMarks}`,
      safeSpreadsheetText(r.facultyName),
    ]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `Quiz_Viva_Combined_Marks_${new Date().toISOString().split('T')[0]}.xlsx`);
}

