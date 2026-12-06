import React from 'react';
import { APP_INFO } from '@/src/config/appInfo';
import { resolveAssetUrl } from '@/src/services/assetUrl';
import { buildResultReportModel } from '@/src/services/pdfReportData';
import type { ExamResult, StudentProfile } from '@/src/types/cbt';

interface ExamReportDocumentProps {
  result: ExamResult;
  profileOverride?: StudentProfile;
  logoSrc?: string;
}

const FONT_STACK =
  "'Noto Sans Gujarati', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
const MONO_STACK =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

const NAVY = '#0F294A';
const BORDER = '#CBD5E1';
const HEADER_BG = '#F1F5F9';
const TEXT_MAIN = '#0F172A';
const TEXT_MUTED = '#475569';

const sectionTitleStyle: React.CSSProperties = {
  fontSize: '10.5px',
  fontWeight: 700,
  color: NAVY,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  margin: '0 0 5px 0',
  borderLeft: `3px solid ${NAVY}`,
  paddingLeft: '7px',
  lineHeight: 1.3,
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  tableLayout: 'fixed',
  fontSize: '10px',
  marginBottom: '10px',
};

const thStyle: React.CSSProperties = {
  backgroundColor: HEADER_BG,
  color: NAVY,
  fontWeight: 700,
  textAlign: 'left',
  padding: '5px 8px',
  border: `1px solid ${BORDER}`,
  lineHeight: 1.35,
};

const tdLabelStyle: React.CSSProperties = {
  width: '36%',
  color: TEXT_MUTED,
  fontWeight: 600,
  padding: '4.5px 8px',
  border: `1px solid ${BORDER}`,
  verticalAlign: 'top',
  lineHeight: 1.4,
};

const tdValueStyle: React.CSSProperties = {
  width: '64%',
  color: TEXT_MAIN,
  fontWeight: 600,
  padding: '4.5px 8px',
  border: `1px solid ${BORDER}`,
  verticalAlign: 'top',
  wordBreak: 'break-word',
  overflowWrap: 'anywhere',
  lineHeight: 1.45,
};

export const ExamReportDocument: React.FC<ExamReportDocumentProps> = ({
  result,
  profileOverride,
  logoSrc,
}) => {
  const model = buildResultReportModel(result, profileOverride);
  const resolvedLogo = logoSrc || resolveAssetUrl('/branding/icon.png');

  return (
    <div
      style={{
        width: '794px',
        minHeight: '1123px',
        backgroundColor: '#FFFFFF',
        color: TEXT_MAIN,
        fontFamily: FONT_STACK,
        padding: '45px', // ~12mm margins on 210mm x 297mm A4 at 96dpi
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        margin: '0 auto',
      }}
    >
      <div>
        {/* HEADER */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            paddingBottom: '10px',
            borderBottom: `2px solid ${NAVY}`,
            marginBottom: '12px',
          }}
        >
          <img
            src={resolvedLogo}
            alt="Welder CBT Logo"
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '10px',
              objectFit: 'contain',
              flexShrink: 0,
              border: `1px solid ${BORDER}`,
              backgroundColor: '#FFFFFF',
            }}
          />
          <div style={{ flex: 1, textAlign: 'center', paddingRight: '56px' }}>
            <div
              style={{
                fontSize: '15px',
                fontWeight: 700,
                color: NAVY,
                letterSpacing: '0.03em',
                lineHeight: 1.25,
              }}
            >
              GUJARAT ITI – WELDER CBT
            </div>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 700,
                color: '#1E293B',
                letterSpacing: '0.05em',
                marginTop: '2px',
                lineHeight: 1.25,
              }}
            >
              EXAM PERFORMANCE REPORT
            </div>
            <div
              style={{
                fontSize: '10px',
                fontWeight: 600,
                color: TEXT_MUTED,
                marginTop: '2px',
                lineHeight: 1.3,
              }}
            >
              Welder Trade | CBT 2026
            </div>
          </div>
        </header>

        {/* SECTION A — TRAINEE DETAILS */}
        <section>
          <h2 style={sectionTitleStyle}>Section A — Trainee Details</h2>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: '36%' }}>Particulars</th>
                <th style={{ ...thStyle, width: '64%' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tdLabelStyle}>Trainee Name</td>
                <td style={tdValueStyle}>{model.trainee.name}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Institute Name</td>
                <td style={tdValueStyle}>{model.trainee.institute}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Enrollment Number</td>
                <td style={{ ...tdValueStyle, fontFamily: MONO_STACK }}>
                  {model.trainee.enrollmentNumber}
                </td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Batch</td>
                <td style={tdValueStyle}>{model.trainee.batch}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Trade</td>
                <td style={tdValueStyle}>{model.trainee.trade}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* SECTION B — EXAMINATION DETAILS */}
        <section>
          <h2 style={sectionTitleStyle}>Section B — Examination Details</h2>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: '36%' }}>Particulars</th>
                <th style={{ ...thStyle, width: '64%' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tdLabelStyle}>Examination Type</td>
                <td style={tdValueStyle}>{model.examDetails.examType}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Examination Mode</td>
                <td style={tdValueStyle}>{model.examDetails.examMode}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Subject(s)</td>
                <td style={tdValueStyle}>{model.examDetails.subjectsLabel}</td>
              </tr>
              {result.qidRange && (
                <tr>
                  <td style={tdLabelStyle}>QID Range</td>
                  <td style={{ ...tdValueStyle, fontFamily: MONO_STACK }}>
                    {model.examDetails.qidRangeLabel}
                  </td>
                </tr>
              )}
              <tr>
                <td style={tdLabelStyle}>Examination Date</td>
                <td style={{ ...tdValueStyle, fontFamily: MONO_STACK }}>
                  {model.examDetails.examDate}
                </td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Examination Time</td>
                <td style={{ ...tdValueStyle, fontFamily: MONO_STACK }}>
                  {model.examDetails.examTime}
                </td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Time Taken</td>
                <td style={{ ...tdValueStyle, fontFamily: MONO_STACK }}>
                  {model.examDetails.timeTaken}
                </td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Total Questions</td>
                <td style={{ ...tdValueStyle, fontFamily: MONO_STACK }}>
                  {model.examDetails.totalQuestions}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* SECTION C — PERFORMANCE SUMMARY */}
        <section>
          <h2 style={sectionTitleStyle}>Section C — Performance Summary</h2>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: '58%' }}>Particulars</th>
                <th style={{ ...thStyle, width: '42%', textAlign: 'right' }}>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Total Questions</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                  }}
                >
                  {model.summary.totalQuestions}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Attempted Questions</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                  }}
                >
                  {model.summary.attempted}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Correct Answers</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                    color: '#15803D',
                  }}
                >
                  {model.summary.correct}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Incorrect Answers</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                    color: '#B91C1C',
                  }}
                >
                  {model.summary.wrong}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Unanswered Questions</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                  }}
                >
                  {model.summary.unanswered}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Maximum Marks</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                  }}
                >
                  {model.summary.maxMarks}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Obtained Marks</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                    color: NAVY,
                    fontWeight: 700,
                  }}
                >
                  {model.summary.obtainedMarks}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Percentage</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                    color: NAVY,
                    fontWeight: 700,
                  }}
                >
                  {model.summary.percentageFormatted}
                </td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: '58%' }}>Attempt Accuracy</td>
                <td
                  style={{
                    ...tdValueStyle,
                    width: '42%',
                    textAlign: 'right',
                    fontFamily: MONO_STACK,
                  }}
                >
                  {model.summary.attemptAccuracyFormatted}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* SECTION D — SUBJECT-WISE PERFORMANCE */}
        <section>
          <h2 style={sectionTitleStyle}>Section D — Subject-Wise Performance</h2>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: '32%' }}>Subject</th>
                <th style={{ ...thStyle, width: '13%', textAlign: 'right' }}>Total</th>
                <th style={{ ...thStyle, width: '13%', textAlign: 'right' }}>Correct</th>
                <th style={{ ...thStyle, width: '13%', textAlign: 'right' }}>Wrong</th>
                <th style={{ ...thStyle, width: '14%', textAlign: 'right' }}>Unanswered</th>
                <th style={{ ...thStyle, width: '15%', textAlign: 'right' }}>Marks</th>
              </tr>
            </thead>
            <tbody>
              {model.subjectBreakdownAvailable ? (
                model.subjectRows.map((row) => (
                  <tr key={row.code}>
                    <td style={{ ...tdValueStyle, width: '32%', fontWeight: 600 }}>
                      {row.name}
                    </td>
                    <td
                      style={{
                        ...tdValueStyle,
                        width: '13%',
                        textAlign: 'right',
                        fontFamily: MONO_STACK,
                      }}
                    >
                      {row.total}
                    </td>
                    <td
                      style={{
                        ...tdValueStyle,
                        width: '13%',
                        textAlign: 'right',
                        fontFamily: MONO_STACK,
                        color: '#15803D',
                      }}
                    >
                      {row.correct}
                    </td>
                    <td
                      style={{
                        ...tdValueStyle,
                        width: '13%',
                        textAlign: 'right',
                        fontFamily: MONO_STACK,
                        color: '#B91C1C',
                      }}
                    >
                      {row.wrong}
                    </td>
                    <td
                      style={{
                        ...tdValueStyle,
                        width: '14%',
                        textAlign: 'right',
                        fontFamily: MONO_STACK,
                      }}
                    >
                      {row.unanswered}
                    </td>
                    <td
                      style={{
                        ...tdValueStyle,
                        width: '15%',
                        textAlign: 'right',
                        fontFamily: MONO_STACK,
                      }}
                    >
                      {row.marks}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      ...tdValueStyle,
                      textAlign: 'center',
                      color: TEXT_MUTED,
                      fontWeight: 500,
                    }}
                  >
                    Subject-wise breakdown unavailable for this historical examination record.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* SECTION E — VISUAL PERFORMANCE ANALYSIS */}
        <section>
          <h2 style={sectionTitleStyle}>Section E — Visual Performance Analysis</h2>
          <div
            style={{
              border: `1px solid ${BORDER}`,
              padding: '9px 11px',
              backgroundColor: '#F8FAFC',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '7px',
              }}
            >
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  color: TEXT_MUTED,
                }}
              >
                Score Summary
              </span>
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  fontFamily: MONO_STACK,
                  color: NAVY,
                }}
              >
                {model.visual.marksBanner}
              </span>
            </div>

            {/* Stacked Horizontal Performance Bar */}
            <div
              style={{
                width: '100%',
                height: '14px',
                backgroundColor: '#E2E8F0',
                display: 'flex',
                overflow: 'hidden',
                border: `1px solid ${BORDER}`,
              }}
            >
              {model.visual.correctPct > 0 && (
                <div
                  style={{
                    width: `${model.visual.correctPct}%`,
                    height: '100%',
                    backgroundColor: '#16A34A',
                  }}
                />
              )}
              {model.visual.wrongPct > 0 && (
                <div
                  style={{
                    width: `${model.visual.wrongPct}%`,
                    height: '100%',
                    backgroundColor: '#DC2626',
                  }}
                />
              )}
              {model.visual.unansweredPct > 0 && (
                <div
                  style={{
                    width: `${model.visual.unansweredPct}%`,
                    height: '100%',
                    backgroundColor: '#94A3B8',
                  }}
                />
              )}
            </div>

            {/* Legend */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '16px',
                marginTop: '7px',
                fontSize: '9.5px',
                color: TEXT_MAIN,
                fontWeight: 600,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '9px',
                    height: '9px',
                    backgroundColor: '#16A34A',
                  }}
                />
                <span>
                  Correct: {model.summary.correct} ({model.visual.correctPctLabel})
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '9px',
                    height: '9px',
                    backgroundColor: '#DC2626',
                  }}
                />
                <span>
                  Incorrect: {model.summary.wrong} ({model.visual.wrongPctLabel})
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '9px',
                    height: '9px',
                    backgroundColor: '#94A3B8',
                  }}
                />
                <span>
                  Unanswered: {model.summary.unanswered} ({model.visual.unansweredPctLabel})
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* FOOTER */}
      <footer
        style={{
          borderTop: `1.5px solid ${NAVY}`,
          paddingTop: '8px',
          marginTop: '10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '12px',
          fontSize: '9px',
          color: TEXT_MUTED,
          lineHeight: 1.4,
        }}
      >
        <div>
          <div style={{ fontWeight: 600, color: TEXT_MAIN }}>
            Computer-generated practice examination report.
          </div>
          <div>This is not an official NCVT examination certificate.</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div>
            Developed by: <strong style={{ color: NAVY }}>Gaurav Dodiya, ITI Porbandar</strong>
          </div>
          <div style={{ fontFamily: MONO_STACK }}>
            {APP_INFO.appName} v{APP_INFO.versionName} | Offline Examination System
          </div>
        </div>
      </footer>
    </div>
  );
};
