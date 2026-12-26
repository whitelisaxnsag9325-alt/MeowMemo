import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Menu, Plus } from 'lucide-react';
import { MOOD_META, MoodId, Note } from '../types/memo';
import { formatDateKey, formatRelativeDate } from '../utils/storage';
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

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) {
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
    <main id="main-editor" className="calendar-workspace" aria-label="情绪日历与今日手帐">
      <div style={{ maxWidth: 960, margin: '0 auto 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {showSidebarToggle && (
            <button
              type="button"
              className="glass-btn liquid-glass-pill"
              onClick={onToggleSidebar}
              aria-label="打开或收起侧边栏"
            >
              <Menu size={17} />
            </button>
          )}
          <div>
            <h1
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.45rem, 2.4vw, 1.9rem)',
                fontWeight: 700,
                letterSpacing: '-0.02em',
              }}
            >
              情绪日历 · 今日手帐
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              用猫咪印章记录每一天的温度，让认真过日子的痕迹清晰可见
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
            setSelectedKey(todayKey);
          }}
        >
          回到今天
        </button>
      </div>

      <div className="calendar-container">
        {/* Left: Opaque Stationery Monthly Calendar Matrix */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className="calendar-card paper-surface paper-tone-cream paper-pattern-dot"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 18,
            }}
          >
            <button
              type="button"
              className="glass-btn"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              aria-label="上一个月"
            >
              <ChevronLeft size={18} />
            </button>
            <h2
              className="tabular-nums"
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: '1.2rem',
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
              <ChevronRight size={18} />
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
                <motion.button
                  key={key}
                  type="button"
                  whileTap={{ scale: 0.94 }}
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
                      fontWeight: isToday || isSelected ? 700 : 500,
                      color: isToday ? 'var(--accent)' : 'var(--ink-primary)',
                    }}
                  >
                    {date.getDate()}
                  </span>

                  {firstMood ? (
                    <CatMoodStamp mood={firstMood} size={20} />
                  ) : dayNotes.length > 0 ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        gap: 3,
                        height: 20,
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
                    <span style={{ height: 20 }} />
                  )}

                  {hasReminder && (
                    <span style={{ position: 'absolute', top: 4, right: 4, color: 'var(--signal-bell)' }}>
                      <GoldenBellIcon size={10} />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Monthly Mood Summary Strip */}
          <div
            style={{
              marginTop: 20,
              paddingTop: 16,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              justifyContent: 'space-between',
            }}
          >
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
                }}
              >
                <CatMoodStamp mood={m} size={18} />
                <span style={{ color: 'var(--ink-secondary)' }}>{MOOD_META[m].label}</span>
                <strong className="tabular-nums" style={{ color: 'var(--ink-primary)' }}>
                  {monthlyMoodCounts[m]}
                </strong>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right: Selected Day Detail Card */}
        <motion.div
          key={selectedKey}
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="calendar-card paper-surface paper-tone-cream"
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', fontWeight: 600 }}>
                选定日期
              </div>
              <h3
                className="tabular-nums"
                style={{
                  margin: '2px 0 0',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.15rem',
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
              style={{ minHeight: 34, padding: '6px 12px', fontSize: '0.82rem' }}
            >
              <Plus size={15} strokeWidth={2.2} />
              <span>记这一天</span>
            </button>
          </div>

          {selectedNotes.length === 0 ? (
            <div
              style={{
                padding: '36px 16px',
                textAlign: 'center',
                borderRadius: 'var(--radius-md)',
                background: 'var(--surface-secondary)',
                color: 'var(--ink-secondary)',
                fontSize: '0.86rem',
              }}
            >
              这一天还没有留下纸页，点击上方按钮补记一条心情或小事吧。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {selectedNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectNote(note.id)}
                  className={`note-card paper-surface paper-tone-${note.paperTone} paper-pattern-${note.paperPattern}`}
                  style={{ padding: 14, width: '100%' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.92rem', color: 'var(--ink-primary)' }}>
                      {note.title || '无标题备忘'}
                    </strong>
                    {note.mood && <CatMoodStamp mood={note.mood} size={19} />}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }} className="tabular-nums">
                    更新于 {formatRelativeDate(note.updatedAt)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </main>
  );
};
