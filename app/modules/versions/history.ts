export type Copy = [string, ...string[]];
export type Change = { version: string; date: string; zh: Copy; en: Copy; focus: string };
export type Picture = { key: string; title: string; w: number; h: number; file: string };
export type Edition = Change & { pictures: Picture[]; rebuilt?: boolean; stamp?: string };

function change(version: string, date: string, focus: string, zh: Copy, en: Copy): Change {
  return { version, date, focus, zh, en };
}

// Visitor-facing notes transcribed from docs/releases. Documentation-only changes
// have no production version and are not included.
export const history: Change[] = [
  change("v0.9.6", "2026-12-24", "events",
    ["关掉弹窗，继续看活动", "关闭公众号二维码后，立刻点「近期活动」，页面会停在活动标题。", "按返回键会先关闭弹窗，再次返回才离开当前页面。"],
    ["Keep your place after closing a window", "Close the WeChat code and jump straight to Events without being scrolled back to the top.", "Back closes the open window before leaving the page."]),
  change("v0.9.6-glass", "2026-12-24", "home",
    ["首页换上正面的玻璃标志", "双行字标收成一行斜体 CMI Community，右侧标志从斜放改为正面。", "玻璃表面的光影随指针移动。手机和桌面分别调整了标志大小与留白。"],
    ["A front-facing glass logo", "The two-line name became a single italic wordmark next to a front-facing glass symbol.", "Reflections respond to pointer movement. The symbol and margins adapt to the screen."]),
  change("v0.9.5", "2026-12-24", "site-tools",
    ["博客和工具有了共同的阅读版式", "官网新增工具目录，原来的工具网址仍可使用。博客列表保留横图，正文收窄，字体和留白沿用首页。", "栏目、文章和工具页都能沿顶部路径回到上一级，站内链接在当前标签页打开。"],
    ["A familiar layout for stories and tools", "The new tools directory keeps its old address too. Blog posts use a narrower reading column and the homepage type.", "Breadcrumbs lead back to the parent section. Internal links stay in the same tab."]),
  change("v0.9.4", "2026-12-24", "home",
    ["统一主导航，突出 CMI", "首页放大 CMI，第二行 Community 从斜体换成较轻的正体。", "博客、系列、栏目和工具共用同一套主菜单。切换语言时保留分页和页内位置。"],
    ["One navigation bar across the site", "A larger CMI sits above a lighter upright Community.", "Stories, series, programs and tools share the main menu. Language changes keep the current page and section."]),
  change("v0.9.3", "2026-12-23", "home",
    ["加入微信群有了独立入口", "首页、栏目和市集页面新增中英文联系与加群说明，可以复制微信号。", "活动合作须知补齐英文版，3D 打印菜单可直接进入询价页。"],
    ["A clearer way to join on WeChat", "The homepage, programs and market now explain how to contact us and copy the WeChat ID in both languages.", "Partnership guidance is available in English, with a direct link to 3D printing enquiries."]),
  change("v0.9.2", "2026-12-23", "menu",
    ["把八个联系入口放在首屏", "加入 LINE 群与 WhatsApp，公众号二维码可在当前页面打开。", "栏目菜单可以查看全部系列，往下滚动就能逛照片馆和海报馆。"],
    ["Eight ways to connect", "LINE and WhatsApp joined the first screen, and the WeChat code opens in place.", "All series are accessible from Programs. Scroll down for the photo and poster galleries."]),
  change("v0.9.1", "2026-12-23", "gifts",
    ["从市集直达工坊与浮世绘", "点击工作坊就能看到礼物区，点击浮世绘就能浏览作品图录。旧书签继续有效。"],
    ["From the market to the collection", "Shortcuts open workshop gifts and the print catalogue directly. Existing bookmarks still work."]),
  change("v0.9.0", "2026-12-23", "programs",
    ["中英文首页迎接圣诞市集", "首页先介绍社区，再展开七个栏目、近期活动和两座展馆。", "原有照片馆和海报馆链接仍能定位到对应位置。"],
    ["A bilingual home for the Christmas market", "An introduction leads into seven programs, upcoming events and both galleries.", "Existing links still open the photo and poster sections."]),
  change("v0.8.0", "2026-12-19", "home",
    ["照片可以批量整理", "支持一次选择多张图片，逐张检查缩略图、编辑资料，再将照片归入对应活动。"],
    ["Batch photo management", "Editors can select multiple images, review thumbnails and assign photos to events."]),
  change("v0.7.0", "2026-11-21", "blog",
    ["社区博客上线", "活动回顾可以署名，关联系列、活动和照片。读者可在原文与中英文译文之间切换。"],
    ["Introducing the community blog", "Signed stories connect to series, events and photos. Readers can request a translation or return to the original."]),
  change("v0.6.0", "2026-11-18", "color-spectrum",
    ["海报馆可以按颜色逛了", "除了按时间正排、倒排或随机排列，还可以按色谱查看海报。每列可同步或以不同速度滚动。"],
    ["Browse posters by colour", "Sort by colour, date or shuffle. Columns can move in sync or at different speeds."]),
  change("v0.5.0", "2026-11-16", "home",
    ["活动、照片和系列连在一起", "每个系列有了自己的页面，活动和现场照片可以一起回看。修复手机横屏放大长图时控件被挡住的问题。"],
    ["Series bring events and photos together", "Each series has a page for events and pictures. Controls stay visible when zooming into tall images on phones."]),
  change("v0.4.1", "2026-11-15", "home", ["工具入口回到首页", "首页和固定导航都能打开工具目录，也可以继续使用捎点。"], ["Tools return to the homepage", "Reach the tools directory and Shaodian from the main navigation."]),
  change("v0.4.0", "2026-11-07", "events", ["活动有了统一的发布入口", "以往的活动和海报迁入新的活动管理系统，继续保留在官网。"], ["One place to publish events", "The new event manager retains earlier listings and posters."]),
  change("v0.3.6", "2026-11-03", "home", ["更容易找到活动合作须知", "首屏和向下滚动时的固定导航都增加了合作入口。"], ["Partnerships in the navigation", "The link remains available as you scroll."]),
  change("v0.3.5", "2026-11-03", "cooperation", ["活动合作须知上线", "合作说明可在独立页面按目录阅读，也可直接打印。"], ["A guide for event partners", "Browse by section or print the partnership guide."]),
  change("v0.3.4", "2026-09-29", "events", ["《明月照他乡》加入活动表", "分别介绍观影和儿童文化体验，并将《把清迈过成家》更正为 CMI Talk 第 13 期。"], ["A film night and a children’s workshop", "Two programs share one event listing. The talk on making Chiang Mai home is now correctly listed as number 13."]),
  change("v0.3.3", "2026-09-19", "events", ["更新九月的社区活动", "加入食天然、冰皮月饼手作和《把清迈过成家》分享会。"], ["September community events", "New listings cover the Natural Food Club, mooncake making and a talk about settling in Chiang Mai."]),
  change("v0.3.2", "2026-09-04", "events", ["记录两场校园工坊", "两场 AI + 3D 蒙福学校工坊各自保留海报，还加入了 9 月 6 日的分享会。"], ["Two school workshops", "Each AI + 3D workshop has its own poster. The September 6 talk joins the calendar."]),
  change("v0.3.1", "2026-08-28", "events", ["近期活动改为时间线", "按即将举行、进行中和已结束展示，活动结束后仍能在近期列表保留一天。"], ["An event timeline", "Upcoming, live and recent events are separated. Finished events remain visible for another day."]),
  change("v0.3.0", "2026-08-28", "lanna", ["兰纳博物馆项目搬进官网", "项目菜单可打开博物馆奇妙日，近期活动开始按清迈时间更新。"], ["The Lanna Museum project moves in", "The projects menu now opens the museum visit. Events follow Chiang Mai time."]),
  change("v0.2.1", "2026-08-11", "home", ["恢复三屏首页", "恢复社区介绍和两座展馆，更新小红书入口。"], ["The three-section homepage returns", "The introduction and both galleries were restored, along with an updated RedNote link."]),
  change("v0.2.0", "2026-08-10", "home", ["照片馆和海报馆走到一起", "首页连起社区介绍、照片馆和海报馆，首批收录 528 张照片。"], ["Two galleries on one homepage", "The introduction leads to the poster gallery and an opening collection of 528 photos."]),
  change("v0.1.0-foundation", "2026-08-08", "archive", ["新版官网起步", "官网从海报档案开始，访客打开首页就能浏览往期活动海报。"], ["The new site opens", "The initial homepage took visitors straight to the collection of event posters."]),
];
