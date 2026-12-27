import { AppSettings, Notebook, Note } from '../types/memo';

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: 'system',
  textScale: 'standard',
  soundEnabled: true,
  notificationsEnabled: false,
  defaultPaperTone: 'cream',
  defaultPaperPattern: 'plain',
  viewMode: 'list',
  sortOrder: 'updated',
  showCoilBinding: false,
};

export function createSeedNotebooks(): Notebook[] {
  const now = Date.now();
  return [
    { id: 'nb-daily', name: '日常灵感', icon: 'sparkles', createdAt: now - 86400000 * 14 },
    { id: 'nb-todo', name: '待办清单', icon: 'check', createdAt: now - 86400000 * 12 },
    { id: 'nb-diary', name: '心事手帐', icon: 'heart', createdAt: now - 86400000 * 10 },
    { id: 'nb-reading', name: '读书摘录', icon: 'book', createdAt: now - 86400000 * 8 },
  ];
}

export function createSeedNotes(): Note[] {
  const now = Date.now();
  const hour = 3600000;
  const day = 86400000;

  const upcomingReminder = now + hour * 2;
  const tomorrowMorning = new Date(now + day);
  tomorrowMorning.setHours(9, 30, 0, 0);

  return [
    {
      id: 'note-welcome',
      title: '欢迎来到喵喵备忘 · 轻松记下日常与提醒',
      content: `打开即可直接书写，没有繁杂干扰。

你可以直接在左侧顶部「一秒速记」输入如「今晚8点 买牛奶」，系统会自动为你挂上金色小铃铛提醒；也能在「待办与提醒」里集中勾选跨页面所有未完成事项。

想发给朋友或存进相册时，点击顶部「复制」即可一键粘贴到微信，或点击「分享」导出手帐插画卡片。`,
      checklist: [
        { id: 'chk-w1', text: '轻点大号勾选框，感受弹簧笔触完成动效', done: true, createdAt: now - hour * 5 },
        { id: 'chk-w2', text: '试试在顶部速记框输入「30分钟后 喝杯温水」', done: false, createdAt: now - hour * 4 },
        { id: 'chk-w3', text: '打开左侧「待办与提醒」，一站式处理全部待办', done: false, createdAt: now - hour * 3 },
      ],
      notebookId: 'nb-daily',
      tags: ['入门指南'],
      folded: true,
      paperTone: 'cream',
      paperPattern: 'dot',
      fontStyle: 'sans',
      mood: 'cozy',
      createdAt: now - day * 1,
      updatedAt: now - 60000 * 12,
    },
    {
      id: 'note-weekend',
      title: '周末慢生活与傍晚采买清单',
      content: `趁着天气正好，下午去转角烘焙店买刚出炉的海盐卷，顺便把书桌收拾清爽。

今晚八点给窗台上的迷迭香浇点水，再泡一壶热焙茶慢慢翻完手头那本杂志。`,
      checklist: [
        { id: 'chk-s1', text: '买海盐可颂和一束浅粉洋桔梗', done: true, createdAt: now - hour * 6 },
        { id: 'chk-s2', text: '给小猫咪补充冻干和主食罐头', done: true, createdAt: now - hour * 5 },
        { id: 'chk-s3', text: '整理桌面线材，擦拭显示器与键盘', done: false, createdAt: now - hour * 4 },
        { id: 'chk-s4', text: '取快递并核对下周日程', done: false, createdAt: now - hour * 3 },
      ],
      notebookId: 'nb-todo',
      tags: ['周末计划'],
      folded: true,
      paperTone: 'butter',
      paperPattern: 'plain',
      fontStyle: 'sans',
      mood: 'joy',
      reminder: {
        dueAt: upcomingReminder,
        repeat: 'none',
        completed: false,
      },
      createdAt: now - day * 2,
      updatedAt: now - hour * 1,
    },
    {
      id: 'note-rain-evening',
      title: '窗边听雨与热可可随笔',
      content: `傍晚突然落了一阵细雨，小猫窝在台灯旁的毛毯上打起均匀的小呼噜，粉色格纹蝴蝶结歪到一边，模样乖得让人忍不住想笑。

今天没有追赶任何进度表，只是把几件拖延已久的小事逐一划掉。原来让人安心的从来不是做完所有事，而是清楚地知道此刻正在认真生活。`,
      checklist: [],
      notebookId: 'nb-diary',
      tags: ['猫咪日记'],
      folded: false,
      paperTone: 'sakura',
      paperPattern: 'ruled',
      fontStyle: 'serif',
      mood: 'grateful',
      createdAt: now - day * 3,
      updatedAt: now - day * 1 - hour * 4,
    },
    {
      id: 'note-cat-care',
      title: '主子日常护理与体检提醒',
      content: `每次梳完毛奖励一颗蛋黄冻干，梳毛时轻柔避开脖子上的蕾丝小领结。下次带出门前提前在航空箱里铺上熟悉的旧毛巾。`,
      checklist: [
        { id: 'chk-c1', text: '每月体内外驱虫打卡', done: false, createdAt: now - day * 6 },
        { id: 'chk-c2', text: '修剪前爪指甲与清洁耳道', done: true, createdAt: now - day * 5 },
        { id: 'chk-c3', text: '预约下月年度体检复查', done: false, createdAt: now - day * 4 },
      ],
      notebookId: 'nb-daily',
      tags: ['猫咪护理'],
      folded: false,
      paperTone: 'mist',
      paperPattern: 'plain',
      fontStyle: 'sans',
      mood: 'dreamy',
      reminder: {
        dueAt: tomorrowMorning.getTime(),
        repeat: 'weekly',
        completed: false,
      },
      createdAt: now - day * 5,
      updatedAt: now - day * 2 - hour * 6,
    },
  ];
}
