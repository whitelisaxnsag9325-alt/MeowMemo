import { AppSettings, Notebook, Note } from '../types/memo';

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: 'system',
  textScale: 'standard',
  soundEnabled: true,
  notificationsEnabled: false,
  defaultPaperTone: 'cream',
  defaultPaperPattern: 'grid',
  viewMode: 'list',
  sortOrder: 'updated',
  showCoilBinding: true,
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

  // Set a near-future reminder for demo feel (tonight or +2 hours)
  const upcomingReminder = now + hour * 2;
  const tomorrowMorning = new Date(now + day);
  tomorrowMorning.setHours(9, 30, 0, 0);

  return [
    {
      id: 'note-welcome',
      title: '欢迎来到喵喵备忘 · 纸感与秩序的温柔一隅',
      content: `这里是一张随时展开的手帐方格纸。你可以像翻开实体线圈本那样，轻松记下灵光一现、日常待办，或挂上一枚准时轻响的金色小铃铛。

> 好的记录工具不该催促你，而该轻轻接住你每一个珍贵的念头。

### 试试这些顺手的小细节
- 点击卡片右上角的 **猫耳折角**，可以把重要备忘优雅置顶收藏
- 按下 \`Ctrl + K\`（Mac 为 \`⌘K\`）随时唤起液态玻璃全局搜索面板
- 点击顶部 **导出画报**，将任意一页生成适合收藏与分享的手帐插画卡片
- 在右上角切换 5 种柔和纸色与 4 种手帐底纹，并自动跟随系统浅色/深色外观`,
      checklist: [
        { id: 'chk-w1', text: '轻点这里勾选已完成项，感受弹簧笔触动效', done: true, createdAt: now - hour * 5 },
        { id: 'chk-w2', text: '点击右上角“铃铛”为一条事项设定温柔提醒', done: false, createdAt: now - hour * 4 },
        { id: 'chk-w3', text: '打开左侧「情绪日历」，看看本月的心情印章矩阵', done: false, createdAt: now - hour * 3 },
      ],
      notebookId: 'nb-daily',
      tags: ['入门指南', '手帐美学'],
      folded: true,
      paperTone: 'cream',
      paperPattern: 'grid',
      fontStyle: 'serif',
      mood: 'cozy',
      createdAt: now - day * 1,
      updatedAt: now - 60000 * 12,
    },
    {
      id: 'note-weekend',
      title: '周末慢生活与傍晚小采购',
      content: `趁着微风不燥，下午去转角那家烘焙店买刚出炉的海盐卷，顺便把书桌重新收拾一遍。

今晚八点别忘了给窗台上的迷迭香浇点水，再泡一壶热焙茶慢慢翻完手头那本杂志。`,
      checklist: [
        { id: 'chk-s1', text: '买海盐可颂和一束浅粉洋桔梗', done: true, createdAt: now - hour * 6 },
        { id: 'chk-s2', text: '给小猫咪补充冻干和主食罐头', done: true, createdAt: now - hour * 5 },
        { id: 'chk-s3', text: '整理桌面线材，擦拭显示器与键盘', done: false, createdAt: now - hour * 4 },
        { id: 'chk-s4', text: '挑一张喜欢的黑胶专辑当晚间背景音', done: false, createdAt: now - hour * 3 },
      ],
      notebookId: 'nb-todo',
      tags: ['周末计划', '生活清单'],
      folded: true,
      paperTone: 'butter',
      paperPattern: 'dot',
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
      content: `傍晚突然落了一阵细雨，猫窝在台灯旁的毛毯上打起均匀的小呼噜，粉色格纹蝴蝶结歪到一边，模样乖得让人忍不住想笑。

今天没有追赶任何进度表，只是把几件拖延已久的小事逐一划掉。原来让人安心的从来不是“做完所有事”，而是清楚地知道**此刻的自己正在认真生活**。`,
      checklist: [],
      notebookId: 'nb-diary',
      tags: ['日常随笔', '猫咪日记'],
      folded: false,
      paperTone: 'sakura',
      paperPattern: 'ruled',
      fontStyle: 'serif',
      mood: 'grateful',
      createdAt: now - day * 3,
      updatedAt: now - day * 1 - hour * 4,
    },
    {
      id: 'note-reading-hara',
      title: '读《设计中的设计》边注摘录',
      content: `> 真正打动人的设计，往往不是堆砌装饰，而是把日常器物打磨到与指尖、视线和呼吸严丝合缝。

### 触动我的三个观察
1. **留白不是空无一物**，而是容纳情绪、想象与专注力的呼吸空间。
2. **材质与触感**会先于文字传达温度——纸张的细微纹路、按钮回弹的克制阻尼，都是无声的礼貌。
3. **克制的高光**：把浓烈色彩留给真正需要行动的焦点，其余界面安静退后，内容才会自己发光。`,
      checklist: [
        { id: 'chk-r1', text: '整理第 3 章关于触觉与日常器物的书摘', done: true, createdAt: now - day * 4 },
        { id: 'chk-r2', text: '写一段自己的界面设计反思笔记', done: false, createdAt: now - day * 3 },
      ],
      notebookId: 'nb-reading',
      tags: ['设计思考', '读书笔记'],
      folded: false,
      paperTone: 'sage',
      paperPattern: 'grid',
      fontStyle: 'serif',
      mood: 'focus',
      createdAt: now - day * 5,
      updatedAt: now - day * 2 - hour * 2,
    },
    {
      id: 'note-cat-care',
      title: '主子护理与季度体检备忘',
      content: `记录一下小银渐层虎斑的日常照料节奏：每次梳完毛奖励一颗蛋黄冻干，梳毛时轻柔避开脖子上的蕾丝小领结。

下次带它出门前提前把航空箱铺上熟悉的旧毛巾，减少陌生环境的紧张感。`,
      checklist: [
        { id: 'chk-c1', text: '每月体内外驱虫打卡', done: false, createdAt: now - day * 6 },
        { id: 'chk-c2', text: '修剪前爪指甲与清洁耳道', done: true, createdAt: now - day * 5 },
        { id: 'chk-c3', text: '预约下月年度体检与疫苗复查', done: false, createdAt: now - day * 4 },
      ],
      notebookId: 'nb-daily',
      tags: ['猫咪护理', '周期提醒'],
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
      createdAt: now - day * 7,
      updatedAt: now - day * 3 - hour * 6,
    },
  ];
}
