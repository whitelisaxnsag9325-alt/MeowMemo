/* ==========================================================================
   Smart Natural-Language Chinese Quick Capture Parser
   Parses phrases like "今晚8点 买牛奶", "明天9:30 开会", "30分钟后 喝水"
   into clean text + automatic Golden Bell reminder timestamp!
   ========================================================================== */

export interface QuickParseResult {
  cleanText: string;
  dueAt?: number;
  timeLabel?: string;
}

export function parseQuickCapture(raw: string): QuickParseResult {
  const text = raw.trim();
  if (!text) return { cleanText: '' };

  const now = new Date();

  // 1. "XX分钟后" / "XX小时后"
  const relMin = text.match(/(\d+)\s*分钟后/);
  if (relMin) {
    const mins = Math.min(1440, Math.max(1, parseInt(relMin[1], 10)));
    const target = new Date(now.getTime() + mins * 60000);
    const cleaned = text.replace(relMin[0], '').trim() || text;
    return { cleanText: cleaned, dueAt: target.getTime(), timeLabel: `${mins}分钟后` };
  }

  const relHr = text.match(/(\d+)\s*小时后/);
  if (relHr) {
    const hrs = Math.min(72, Math.max(1, parseInt(relHr[1], 10)));
    const target = new Date(now.getTime() + hrs * 3600000);
    const cleaned = text.replace(relHr[0], '').trim() || text;
    return { cleanText: cleaned, dueAt: target.getTime(), timeLabel: `${hrs}小时后` };
  }

  // 2. "今天/今晚/明天/明早/后天 + 8点/20:30/下午3点"
  const dayTimeMatch = text.match(
    /(今天|今晚|今早|明天|明早|明晚|后天)\s*(上午|早上|下午|晚上|傍晚)?\s*(\d{1,2})(?:[:：点](\d{1,2})?)?(?:点半|半)?/
  );
  if (dayTimeMatch) {
    const [full, dayWord, periodWord, hourRaw, minRaw] = dayTimeMatch;
    let hour = parseInt(hourRaw, 10);
    let minute = minRaw ? parseInt(minRaw, 10) : full.includes('半') ? 30 : 0;

    if ((dayWord === '今晚' || dayWord === '明晚' || periodWord === '晚上' || periodWord === '下午' || periodWord === '傍晚') && hour < 12) {
      hour += 12;
    }
    hour = Math.min(23, Math.max(0, hour));
    minute = Math.min(59, Math.max(0, minute));

    const target = new Date(now);
    if (dayWord.startsWith('明')) target.setDate(target.getDate() + 1);
    else if (dayWord === '后天') target.setDate(target.getDate() + 2);
    target.setHours(hour, minute, 0, 0);

    if (dayWord.startsWith('今') && target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }

    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    const cleaned = text.replace(full, '').trim() || text;
    const prefix = dayWord.startsWith('明') ? '明天' : dayWord === '后天' ? '后天' : '今天';
    return { cleanText: cleaned, dueAt: target.getTime(), timeLabel: `${prefix} ${hh}:${mm}` };
  }

  // 3. Standalone "今晚" / "明天" without explicit clock
  if (/^(今晚|今天晚上)/.test(text)) {
    const target = new Date(now);
    target.setHours(20, 0, 0, 0);
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    return {
      cleanText: text.replace(/^(今晚|今天晚上)\s*/, '').trim() || text,
      dueAt: target.getTime(),
      timeLabel: '今晚 20:00',
    };
  }

  if (/^(明天|明早)/.test(text)) {
    const target = new Date(now);
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
    return {
      cleanText: text.replace(/^(明天|明早)\s*/, '').trim() || text,
      dueAt: target.getTime(),
      timeLabel: '明早 09:00',
    };
  }

  return { cleanText: text };
}
