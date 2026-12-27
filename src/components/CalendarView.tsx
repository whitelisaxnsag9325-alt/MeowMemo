import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, Plus } from 'lucide-react';
import { MOOD_META, MoodId, Note } from '../types/memo';
import { formatDateKey, formatRelativeDate, getNoteDisplayTitle } from '../utils/storage';
import { CatMoodStamp, GoldenBellIcon } from './icons/MeowArtwork';

interface CalendarViewProps {
  notes: Note[];
  showSidebarToggle: boolean;
  onToggleSidebar: () => void;
  onSelectNote: (noteId: string) => void;
  onCreateNoteForDate: (date: Date) => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const MOOD_LIST: MoodId[] = ['cozy', 'joy', 'focus', 'dreamy', 'grateful', 'blue'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  notes,
  showSidebarToggle,
  onToggleSidebar,
  onSelectNote,
  onCreateNoteForDate,
}) => {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedKey, setSelectedKey] = useState(() => formatDateKey(today));

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashedAt), [notes]);

  const notesByDate = useMemo(() => {
    const map: Record<string, Note[]> = {};
    for (const note of activeNotes) {
      const key = formatDateKey(new Date(note.createdAt));
      if (!map[key]) map[key] = [];
      map[key].push(note);
    }
    return map;
  }, [activeNotes]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  // Compute exact weeks needed (35 cells for 5-week months, 42 only when 6th week is needed)
  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay.getDay();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;
    const startDate = new Date(year, month, 1 - startOffset);
    const cells: Date[] = [];
    for (let i = 0; i < totalCells; i++) {
      cells.push(new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i));
    }
    return cells;
  }, [year, month]);

  const monthlyMoodCounts = useMemo(() => {
    const counts: Record<MoodId, number> = {
      cozy: 0,
      joy: 0,
      focus: 0,
      dreamy: 0,
      grateful: 0,
      blue: 0,
    };
    for (const note of activeNotes) {
      const d = new Date(note.createdAt);
      if (d.getFullYear() === year && d.getMonth() === month && note.mood) {
        counts[note.mood]++;
      }
    }
    return counts;
  }, [activeNotes, year, month]);

  const selectedNotes = notesByDate[selectedKey] ?? [];
  const todayKey = formatDateKey(today);

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedKey.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }, [selectedKey]);

  return (
    <main id="main-editor" className="calendar-workspace" aria-label="手帐日历与情绪记录">
      <div className="calendar-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {showSidebarToggle && (
            <button
              type="button"
              className="glass-btn liquid-glass-pill"
              onClick={onToggleSidebar}
              aria-label="打开或收起侧边栏"
            >
              <Menu size={20} />
            </button>
          )}
          <div style={{ minWidth: 0 }}>
            <h1
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.25rem, 2.2vw, 1.8rem)',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
              }}
            >
              手帐日历
            </h1>
            <p className="calendar-subtitle">
              按日期回看每天的记录与猫咪心情印章
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn-secondary"
          style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.86rem' }}
          onClick={() => {
            setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            setSelectedKey(todayKey);
          }}
        >
          回到今天
        </button>
      </div>

      <div className="calendar-container">
        {/* Monthly Calendar Grid — Full-width responsive, zero horizontal overflow */}
        <section className="calendar-card paper-surface paper-tone-cream">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <button
              type="button"
              className="glass-btn"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              aria-label="上一个月"
            >
              <ChevronLeft size={20} />
            </button>
            <h2
              className="tabular-nums"
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: '1.12rem',
                fontWeight: 700,
              }}
            >
              {year} 年 {month + 1} 月
            </h2>
            <button
              type="button"
              className="glass-btn"
              onClick={() => setViewMonth(new Date(year, month + 1, 1))}
              aria-label="下一个月"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="calendar-weekdays" aria-hidden="true">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="calendar-days-grid" role="grid" aria-label={`${year}年${month + 1}月日历`}>
            {calendarDays.map((date) => {
              const key = formatDateKey(date);
              const isOther = date.getMonth() !== month;
              const isToday = key === todayKey;
              const isSelected = key === selectedKey;
              const dayNotes = notesByDate[key] ?? [];
              const firstMood = dayNotes.find((n) => n.mood)?.mood;
              const hasReminder = dayNotes.some((n) => n.reminder && !n.reminder.completed);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedKey(key)}
                  className={`calendar-day-cell ${isOther ? 'is-other-month' : ''} ${
                    isToday ? 'is-today' : ''
                  } ${isSelected ? 'is-selected' : ''}`}
                  aria-label={`${date.getMonth() + 1}月${date.getDate()}日，${dayNotes.length} 条记录`}
                  aria-pressed={isSelected}
                >
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: '0.84rem',
                      fontWeight: isToday || isSelected ? 700 : 550,
                      color: isToday ? 'var(--accent)' : 'var(--ink-primary)',
                      lineHeight: 1.15,
                    }}
                  >
                    {date.getDate()}
                  </span>

                  {firstMood ? (
                    <CatMoodStamp mood={firstMood} size={17} />
                  ) : dayNotes.length > 0 ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        gap: 3,
                        height: 17,
                        alignItems: 'center',
                      }}
                    >
                      {dayNotes.slice(0, 3).map((n) => (
                        <span
                          key={n.id}
                          style={{
                            width: 5,
                            height: 5,
                            borderRadius: '50%',
                            background: 'var(--accent)',
                          }}
                        />
                      ))}
                    </span>
                  ) : (
                    <span style={{ height: 17 }} />
                  )}

                  {hasReminder && (
                    <span style={{ position: 'absolute', top: 3, right: 3, color: 'var(--signal-bell)' }}>
                      <GoldenBellIcon size={10} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Compact Single-Row Scrollable Mood Strip */}
          <div className="calendar-mood-strip" aria-label="本月心情统计">
            {MOOD_LIST.map((m) => (
              <div
                key={m}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--surface-secondary)',
                  fontSize: '0.78rem',
                  flexShrink: 0,
                }}
              >
                <CatMoodStamp mood={m} size={17} />
                <span style={{ color: 'var(--ink-secondary)' }}>{MOOD_META[m].label}</span>
                <strong className="tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                  {monthlyMoodCounts[m]}
                </strong>
              </div>
            ))}
          </div>
        </section>

        {/* Selected Day Detail Card */}
        <section
          className="calendar-card paper-surface paper-tone-cream"
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          aria-label="选定日期的记录"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', fontWeight: 600 }}>
                选定日期
              </div>
              <h3
                className="tabular-nums"
                style={{
                  margin: '2px 0 0',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.1rem',
                }}
              >
                {selectedDateObj.toLocaleDateString('zh-CN', {
                  month: 'long',
                  day: 'numeric',
                  weekday: 'short',
                })}
              </h3>
            </div>
            <button
              type="button"
              className="btn-prominent"
              onClick={() => onCreateNoteForDate(selectedDateObj)}
              style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.86rem' }}
            >
              <Plus size={16} strokeWidth={2.3} />
              <span>记这一天</span>
            </button>
          </div>

          {selectedNotes.length === 0 ? (
            <div
              style={{
                padding: '24px 16px',
                textAlign: 'center',
                borderRadius: 'var(--radius-md)',
                background: 'var(--surface-secondary)',
                color: 'var(--ink-secondary)',
                fontSize: '0.88rem',
              }}
            >
              这一天还没有记录，点右上角「记这一天」随时补记。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {selectedNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  className={`note-card paper-surface paper-tone-${note.paperTone}`}
                  style={{ padding: '14px 16px', width: '100%' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.96rem', color: 'var(--ink-primary)' }}>
                      {getNoteDisplayTitle(note)}
                    </strong>
                    {note.mood && <CatMoodStamp mood={note.mood} size={19} />}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }} className="tabular-nums">
                    更新于 {formatRelativeDate(note.updatedAt)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
