import type { Dict } from "../core";

/** Strings in client components (shipped to the browser). */
export const appClient: Dict = {
  // shared buttons (server pages use these keys too)
  "Copy": "复制",
  "Copied": "已复制",
  "Saving": "正在保存",
  "Undo": "撤销",
  "Restoring": "正在恢复",
  "Dismiss": "关闭提示",
  // menu and entity switcher
  "Menu": "菜单",
  "Close": "关闭",
  "Sections": "栏目",
  "All entities": "全部主体",
  "{n} in this workspace": "本工作区共 {n} 个",
  "Overview of every IRD number": "所有 IRD 号的总览",
  "Add an entity": "添加主体",
  "A company, a person, a trust": "公司、个人或信托",
  // entity kinds arrive in English from the layout and are translated in the switcher
  "Company": "公司",
  "Individual": "个人",
  "Sole trader": "个体经营",
  "Partnership": "合伙",
  "Trust": "信托",
  // token creator and config snippets
  "Agent name": "代理名称",
  "Claude on my laptop": "我笔记本上的 Claude",
  "Shown in the activity log next to everything this agent does.": "此代理的每个操作都会以这个名称记录在动态里。",
  "Access": "权限",
  "Can add and change records": "可以添加和修改记录",
  "Filing still needs a person to approve each return.": "申报前，每份申报表仍需由人批准。",
  "Creating": "正在创建",
  "Create token": "创建令牌",
  "Token for {name}": "{name} 的令牌",
  "Copy token": "复制令牌",
  "Copy it now. TaxTidy keeps only a fingerprint, so it cannot be shown again.": "请现在复制。TaxTidy 只保存它的指纹，之后无法再次显示。",
  "Antigravity, others": "Antigravity 及其他",
  "Agent": "代理",
  "Copy config": "复制配置",
  // error boundary (src/app/app/error.tsx)
  "This page did not load": "页面没有加载出来",
  "Something went wrong on our side.": "我们这边出了点问题。",
  "Try again": "重试",
  "Back to the overview": "返回总览",
};
