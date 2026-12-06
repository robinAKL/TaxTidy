import type { Dict } from "../core";

// Landing page (src/app/page.tsx). Shared keys reused from common.ts / dashboard.ts:
// "Sign in", "Questions", "Inbox", "GST claimable", "Overseas, no GST", "Personal", "Filed with IRD",
// "Not started", "Waiting for your approval", "Due".
export const landing: Dict = {
  // nav and calls to action
  "Main": "主导航",
  "Footer": "页脚导航",
  "How a return moves": "申报流程",
  "Switching agents": "切换代理",
  "Sign up": "注册",
  "Open your desk": "进入工作台",
  "Start with your email": "用邮箱开始",
  "Create your workspace": "创建工作区",

  // hero
  "643 dollars 87 cents": "643.87 新西兰元",
  "Refunded": "已退税",
  "Refunded after one sentence to an agent.": "对 AI 代理说一句话，退税就到账。",
  "TaxTidy keeps your NZ tax records so any AI agent can file.": "TaxTidy 保管你的新西兰税务记录，任何 AI 代理都能替你申报。",
  "Watch a return go through": "看一份申报如何完成",
  "One founder's GST return for October and November 2026, Box 15 as filed in myIR.": "一位创始人 2026 年 10 月至 11 月的 GST 申报表，Box 15 为 myIR 中实际申报的数字。",

  // how a return moves
  "The agent does the work. You approve the number.": "代理来干活，你来批准数字。",
  "Claude, ChatGPT or Antigravity sorts and files. TaxTidy holds every invoice, figure and decision, so nothing lives only in a chat.":
    "Claude、ChatGPT 或 Antigravity 负责分类和申报。每张发票、每个数字、每个决定都保存在 TaxTidy，不会只留在某段聊天里。",
  "Invoices arrive": "发票进来",
  "Your agent finds them in your Gmail or Outlook, or you drop them in.": "代理从你的 Gmail 或 Outlook 里找出发票，你也可以直接拖进来。",
  "Example inbox": "收件箱示例",
  "From {sender}": "来自 {sender}",
  "Desk rent, December": "工位租金，12 月",
  "Car hire, 22 Sep to 22 Oct": "租车，9 月 22 日至 10 月 22 日",
  "The agent sorts them": "代理逐张分类",
  "Claimable, overseas with no GST, or personal. Supplier GST numbers are checked as it goes.":
    "可抵扣、海外无 GST，还是个人开支，一一分好，同时核验供应商的 GST 号。",
  "Example classification": "分类示例",
  "Desk rent": "工位租金",
  "Design software, US": "设计软件（美国）",
  "Taxi home": "打车回家",
  "You approve the exact figures": "你批准确切数字",
  "Change one transaction and the approval is withdrawn until you look again.": "只要改动任何一笔交易，审批就会撤回，直到你重新确认。",
  "Example approval": "审批示例",
  "GST, 1 October to 30 November": "GST，10 月 1 日至 11 月 30 日",
  "Due 15 Jan": "1 月 15 日到期",
  "Box 11, purchases incl. GST": "Box 11，含 GST 的采购额",
  "Box 12, GST on purchases": "Box 12，采购所含 GST",
  "Box 15, refund": "Box 15，退税",
  "Approved by you": "已由你批准",
  "The agent files, TaxTidy keeps the receipt": "代理申报，TaxTidy 留存回执",
  "You log in to myIR yourself. The agent enters the approved figures and records the confirmation.":
    "myIR 由你自己登录。代理填入已批准的数字，并记下确认号。",
  "Example filing record": "申报记录示例",
  "Recorded by the agent on 3 December, figures matched the approval.": "代理于 12 月 3 日记录，数字与审批一致。",

  // switching agents
  "Change agents halfway. Nothing is lost.": "中途换代理，什么都不会丢。",
  "Every agent starts by reading the handoff: where the return stands, what is left, and what it must ask you.":
    "每个代理开工前都会先读交接记录：申报进展到哪、还剩什么、需要问你什么。",
  "Tuesday": "周二",
  "Thursday": "周四",
  "Did": "已完成",
  "Asked": "已提问",
  "Next": "下一步",
  "Read": "已阅读",
  "Sorted 31 of 33 invoices": "33 张发票已分类 31 张",
  "Whose card paid for the car hire?": "租车是用谁的卡付的？",
  "Two receipts need a card owner": "还有两张收据要确认持卡人",
  "The handoff and your answer": "交接记录和你的回答",
  "Finished the last two, computed the return": "完成最后两张，算出申报表",

  // every IRD number on one desk
  "Every IRD number on one desk": "所有 IRD 号，同一张工作台",
  "Companies, sole traders, trusts and your own IR3, each with its own records and its own approvers.":
    "公司、个体经营、信托，还有你自己的 IR3，各有各的记录和审批人。",
  "An example workspace": "工作区示例",
  "Entity": "主体",
  "Return": "申报表",
  "Where it stands": "进展",
  "GST, two-monthly": "GST，每两个月",
  "IR3, shareholder salary": "IR3，股东工资",
  "GST, six-monthly": "GST，每六个月",
  "Collecting the year": "正在收集全年资料",
  "Two questions for you": "有两个问题等你回答",

  // questions
  "Before you connect an agent": "连接代理之前",
  "Does TaxTidy log in to IRD?": "TaxTidy 会登录 IRD 吗？",
  "No. You log in to myIR yourself. TaxTidy never sees or stores an IRD password.": "不会。myIR 由你自己登录，TaxTidy 从不查看、也不保存 IRD 密码。",
  "Can an agent file without me?": "代理能不经我同意就申报吗？",
  "No. A return can only be recorded as filed after a person approves those exact figures.": "不能。只有在有人批准了这些确切数字之后，申报表才能记录为已申报。",
  "Which agents work with it?": "支持哪些代理？",
  "Any agent that speaks MCP: Claude, ChatGPT, Cursor, Antigravity and others. Each gets its own token you can revoke.":
    "任何支持 MCP 的代理都可以：Claude、ChatGPT、Cursor、Antigravity 等。每个代理各用一个令牌，你随时可以撤销。",
  "How do invoices get in?": "发票怎么进来？",
  "Your agent searches your Gmail or Outlook with its own connection and brings each invoice in, never the same one twice. You can also drag them into the inbox yourself.":
    "代理用它自己的连接搜索你的 Gmail 或 Outlook，把发票逐张导入，同一张绝不重复导入。你也可以自己把发票拖进收件箱。",
  "Is this tax advice?": "这算税务建议吗？",
  "No. TaxTidy keeps the records and does the arithmetic. Check anything unusual with your accountant.": "不算。TaxTidy 只负责保管记录和计算。遇到特殊情况，请咨询你的会计师。",

  // connect
  "Connect your agent with one block of config": "一段配置，连上你的代理",
  "Create a workspace, add your company or yourself, make a token, paste this into your agent.": "创建工作区，添加你的公司或你自己，生成令牌，再把这段配置粘贴到代理里。",
  "MCP configuration example": "MCP 配置示例",

  // footer
  "Not affiliated with Inland Revenue. Records and arithmetic, not tax advice.": "与新西兰税务局（Inland Revenue）无隶属关系。只提供记录与计算，不构成税务建议。",
};
