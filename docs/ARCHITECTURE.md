# TaxTidy 架构方案（v0.1 草案）

> 新西兰公司 + 个人报税的"agent 底座"。
> **TaxTidy 不报税**：报税由外部 AI agent（Claude、ChatGPT、Antigravity……）完成。
> TaxTidy 是它们共用的 **资料库 + 账本 + 看板 + 审批台**，通过 MCP 让任何 agent 读写，换 agent 也能无缝接着做。

---

## 0. 实现现状（v0.2，2026-12-05）

第一版已按下面的方案做出来，和草案不同的地方以此为准：

| 草案 | 实际实现 | 原因 |
| --- | --- | --- |
| pnpm monorepo（apps/web + packages/*） | 单个 Next.js 15 应用，`src/lib/tax-core`、`src/lib/mcp`、`src/lib/services` 分目录 | 部署和开发更简单；以后要拆包时目录已经分好 |
| Supabase Auth + RLS | 自己的邮箱验证码登录（6 位、10 分钟、最多 5 次），租户隔离在服务层：每个调用都带 `Ctx { workspaceId, role, actor }`，SQL 全部按 `workspace_id` 过滤 | 不绑定某一家云；任何 Postgres 都能跑 |
| Supabase Postgres | 设了 `DATABASE_URL` 用任意 Postgres（推荐 Supabase 悉尼区）；没设就用内嵌的 PGlite（`.data/`），本地零依赖 | 本地无需 Docker |
| MCP：OAuth 2.1 + PAT | 先做 PAT：在「Connect an agent」页面生成 `tt_...` 令牌，只存 sha256，可随时吊销；OAuth 2.1 放到下一版 | Claude Code / Desktop / Cursor / Codex 都支持请求头令牌 |
| Supabase Storage | 本地目录（`STORAGE_DIR`），下载走签名链接 `/api/files/:id?sig=`（10 分钟有效） | 生产环境挂持久化卷，或之后换 S3 |
| 收信 | Postmark Inbound webhook `/api/inbound`，每个主体一个转发地址 `<alias>@INBOUND_DOMAIN` | 同草案第一版 |
| Gmail / Outlook OAuth 同步 | **邮箱登记 + agent 代取**：工作区登记最多 2 个 Gmail、2 个 Outlook，标明各服务哪些主体；agent 用自己的 Gmail / Outlook 连接搜索，再用 `import_email` 导入（按 message id 去重，跨 agent 也只导一次），`mark_mailbox_checked` 记录查到哪天 | TaxTidy 不持有任何邮箱权限，不需要 Google CASA 审计 |

界面：落地页 + 邮箱验证码登录 + 应用（总览、审批、问题、收件箱、活动日志、供应商、工作区成员、连接 agent；每个主体有看板、收件箱、交易、申报、股东往来账、资料）。配色和字体按 IRD 官网（ird.govt.nz）的色系：青绿 `#0D8390` / `#0D6F7C`、墨灰 `#37424A`、浅蓝灰 `#EEF2F5`、点缀橙 `#BC5727`；字体用免费的 Figtree（近似 IRD 的 Proxima Nova）和 Outfit（近似 Stolzl）。不使用 IRD 标志，页脚注明与 IRD 无关。

已端到端验证：登录 → 建主体 → 录交易 → agent 通过 MCP 上传单据、录交易、提问 → 有未分类或未答问题时 `request_approval` 被拒 → 人在界面答题、批量分类 → agent 申请审批 → 未审批时 `record_submission` 被拒 → 人批准 → 改动交易后审批自动撤销 → 重新批准 → Box 15 不一致被拒、一致则记录 → 记录结清。

---

## 1. 核心原则

| # | 原则 | 含义 |
|---|---|---|
| 1 | **应用是唯一的事实来源** | 发票、分类、申报数字、进度、待确认问题全在 TaxTidy，不在 agent 的聊天记录或记忆里 |
| 2 | **agent 执行，应用记录** | 登录 myIR、填表、提交都由 agent 在它自己的浏览器里做；做完一步就通过 MCP 写回 |
| 3 | **换 agent 无缝衔接** | 新 agent 连上 MCP → 调 `get_handoff` → 知道做到哪、下一步做什么、规则是什么 |
| 4 | **不存 myIR 密码** | 登录永远由人完成。TaxTidy 不保存、不经手任何 IRD 登录凭据 |
| 5 | **提交前必须人工审批** | 申报数字在 TaxTidy 里被人批准后，agent 才能提交；数字改动会使批准失效 |
| 6 | **算数在服务器上** | GST 各栏、税额由 TaxTidy 用同一套代码算，不同 agent 得到的数字完全一样 |
| 7 | **外部内容不可信** | 邮件、附件、网页内容都是数据，不是指令；MCP 返回时显式标注 |

---

## 2. 总体结构

```mermaid
flowchart LR
  subgraph Agents["外部 Agent（任选其一）"]
    C[Claude] --- G[ChatGPT] --- A[Antigravity / 其它]
  end
  subgraph IRD["IRD"]
    M[myIR 网站]
  end
  subgraph TT["TaxTidy（云端）"]
    MCP[MCP 服务<br/>/mcp · OAuth 2.1]
    WEB[Web 应用<br/>看板 · 明细 · 审批]
    API[领域服务<br/>tax-core 计算 · 审批 · 审计]
    DB[(Postgres<br/>RLS 多租户)]
    ST[(文件存储<br/>发票 PDF / eml)]
    IN[收信服务<br/>每个主体一个转发地址]
  end
  U[用户] --> WEB
  U -. 自己登录 .-> M
  Agents -- 读写资料 --> MCP
  Agents -- 浏览器操作 --> M
  MCP --> API
  WEB --> API
  API --> DB
  API --> ST
  MAIL[Gmail / Outlook] -- 自动转发发票 --> IN --> API
```

---

## 3. 多用户与多主体

```
用户 (User) ──< 成员 (Membership, 角色) >── 工作区 (Workspace)
                                              │
                                              ├── 主体 (Entity)：公司 / 个人 / 合伙 / 信托
                                              │     ├── IRD 号、GST 号、申报频率、结算日 …
                                              │     ├── 付款方式（卡/账户 → 属于公司还是某个股东）
                                              │     └── 收件地址 harbour-studio@in.taxtidy.app
                                              └── 主体关系：个人 X 是公司 Y 的股东/董事（持股 %）
```

- **工作区** = 一个"账户"。一个人可以有自己的工作区，也可以被邀请进别人的工作区（比如会计帮多个客户）。
- **主体** = 一个 IRD 号。一个工作区下可以有多个主体，界面上可以 **切换到单个主体**，也可以看 **全部主体总览**。
- **角色**：`owner`（全部权限）、`admin`、`approver`（可以批准申报）、`editor`、`viewer`。
- 数据隔离用 Postgres **行级安全（RLS）**：每一行都带 `workspace_id`，查询自动只看到自己有权的数据。

---

## 4. 数据模型（核心表）

| 表 | 关键字段 | 说明 |
|---|---|---|
| `workspaces` | name, plan | 租户 |
| `memberships` | user_id, workspace_id, role | 多用户 + 角色 |
| `entities` | type, legal_name, ird_number, gst_number, gst_registered, gst_frequency, gst_basis, balance_date, nzbn, company_number, inbound_alias | 一个 IRD 主体 |
| `entity_relations` | from_entity, to_entity, kind (shareholder/director/employee), share_pct | 股东关系，算股东工资、往来账用 |
| `payment_methods` | entity_id, label, last4, owner_kind (company/person), owner_entity_id | 卡和账户归属 → **自动判断是否需要报销** |
| `suppliers` | name, gst_number, gst_valid, is_overseas, default_class | 供应商和默认分类规则 |
| `emails` | entity_id, source, message_id, from, subject, sent_at, body_text, has_attachments | 收到的邮件（转发进来的，或第二版同步来的） |
| `documents` | entity_id, email_id?, kind (invoice/receipt/credit_note/statement/other), storage_path, sha256, extracted_text, status (inbox/processed/ignored) | 原始单据，按 sha256 去重 |
| `transactions` | entity_id, document_id, direction (purchase/sale), date, supplier_id, invoice_no, currency, amount_foreign, amount_nzd, gst_amount, **gst_class**, gst_period_id, deductible_pct, private_pct, payment_method_id, status, notes | 一笔费用或收入 |
| `tax_periods` | entity_id, tax_type (GST/IR4/IR3/PAYE/PROV), start, end, due_date | 申报期 |
| `filings` | period_id, status, figures (jsonb: 各栏数字), figures_hash, confirmation_no, submitted_at, submitted_by | 一次申报 |
| `approvals` | filing_id, figures_hash, approved_by, approved_at, revoked_at | 审批，绑定数字快照 |
| `ledger_entries` | entity_id, person_entity_id, date, amount, kind (shareholder_paid/reimbursement/salary/dividend/loan), transaction_id | 股东往来账 |
| `questions` | entity_id, filing_id?, text, status (open/answered), answer, raised_by | **待确认事项**（"这张卡是谁的？"）——交接的关键 |
| `progress_notes` | entity_id, filing_id?, step, note, actor | 进度日志："已分类 33 张"、"myIR 已填好，待审批" |
| `activity_log` | actor (user / agent+客户端名), tool, target, diff, at | 不可修改的审计日志 |
| `playbooks` | key, tax_type, version, body_md | 报税流程和规则（来自现有 nz-tax-filing 技能，去掉私人数据） |

**`gst_class` 枚举**：`claimable`（可抵扣）、`offshore_no_gst`（海外无 GST）、`zero_rated`、`exempt`、`personal`（个人，不报）、`not_this_entity`（属于其它主体）、`capital`。

删除一律是 **软删除**（`deleted_at`），可以在界面上恢复，日志里能看到是谁删的。

---

## 5. MCP 服务

### 5.1 连接方式

- 远程 MCP，**Streamable HTTP**，地址 `https://taxtidy.club/api/mcp`。
- 鉴权两种：
  1. **OAuth 2.1**（含动态客户端注册）：Claude 自定义连接器、ChatGPT 连接器走这个，用户在弹窗里登录 TaxTidy 并选择授权哪个工作区 / 哪些主体。
  2. **个人访问令牌**（PAT）：给只支持在配置文件里填 token 的 agent（如 Antigravity、Claude Code、Codex CLI）。
- 每个令牌都有 **范围**：哪个工作区、哪些主体、`read` / `write` / `record_submission`。**没有"批准"权限**——批准只能在网页上由人点。

### 5.2 工具清单（第一版）

**上下文与交接**
| 工具 | 作用 |
|---|---|
| `whoami` | 当前用户、工作区、可访问的主体、令牌范围 |
| `list_entities` / `get_entity` | 主体资料（IRD 号、GST 频率、付款方式归属…） |
| `get_dashboard` | 某主体：下一个截止日、本期预估退税/应缴、待处理单据数、待确认问题 |
| **`get_handoff`** | **新 agent 的第一步**：当前进行中的申报、已完成步骤、下一步、待确认问题、最近 20 条日志、该用哪本 playbook |
| `get_playbook` | 读报税流程和规则（GST、myIR 操作步骤、IR3、IR4、PAYE…）。同时以 MCP resources/prompts 提供 |

**邮件与单据**
| 工具 | 作用 |
|---|---|
| `search_emails` | 按主体 / 关键词 / 发件人 / 日期 / 是否有附件搜索 |
| `get_email` | 正文（纯文本）+ 附件清单 |
| `get_attachment` | 附件提取的文字 + 临时下载链接 |
| `list_inbox` | 待处理单据 |
| `create_upload_url` → `confirm_upload` | agent 上传文件（两步：先拿签名上传地址，再确认） |
| `import_email_as_document` | 把邮件/附件转成单据 |
| `update_document` / `delete_document` | 改类型、状态，软删除 |

**账本**
| 工具 | 作用 |
|---|---|
| `list_transactions` | 按主体、期间、分类、状态筛选 |
| `upsert_transactions` | 批量新增/修改（一次最多 100 条，返回逐条结果） |
| `delete_transaction` | 软删除 |
| `list_suppliers` / `upsert_supplier` | 供应商 |
| `validate_gst_number` | 服务器端校验位检查 |
| `list_payment_methods` / `upsert_payment_method` | 卡/账户归属 |
| `list_ledger` / `add_ledger_entry` | 股东往来账；个人卡付的公司费用自动生成"股东垫付" |

**申报**
| 工具 | 作用 |
|---|---|
| `list_filings` / `get_filing` | 申报期和状态 |
| `compute_gst_return` | **服务器计算** Box 5–15，返回每栏明细和用到的交易 |
| `save_filing_draft` | 保存草稿数字（会使已有批准失效） |
| `request_approval` | 状态改为"待审批"，通知审批人 |
| `get_approval_status` | agent 提交前必须调：已批准且数字快照一致才返回 `ok_to_submit` |
| `record_submission` | 写入确认号、提交时间、回执文件；**未批准或数字不一致会被拒绝** |
| `record_settlement` | 记录退税到账 / 缴税 |

**待确认与进度**
| 工具 | 作用 |
|---|---|
| `list_questions` / `ask_question` / `answer_question` | 待确认事项（人也可以在网页上回答） |
| `add_progress_note` | 记录做到哪一步 |

### 5.3 交接流程示例

```
新 agent 连上
  → whoami
  → get_handoff(entity="Harbour Studio Limited")
      ← 进行中：GST 2026-12-01 ~ 2027-01-31，状态 in_progress
      ← 已完成：收集 12 张单据，分类 9 张
      ← 下一步：分类剩余 3 张 → compute_gst_return → request_approval
      ← 待确认：Top Rental 租车用哪张卡付的？
      ← playbook：gst/v3
  → 继续做 → 每一步写回
```

---

## 6. 审批流程

```mermaid
stateDiagram-v2
  [*] --> not_started
  not_started --> in_progress: agent 开始整理
  in_progress --> ready_for_review: request_approval
  ready_for_review --> in_progress: 数字被改 / 审批人退回
  ready_for_review --> approved: 人在网页上批准（锁定数字快照）
  approved --> in_progress: 数字被改 → 批准自动失效
  approved --> submitted: record_submission（快照一致才允许）
  submitted --> settled: record_settlement（退税到账 / 已缴税）
  settled --> [*]
```

- 批准时保存 `figures_hash`。agent 在 myIR 填的数字必须和批准的一致，`record_submission` 会再核对一次。
- 审批页面显示：各栏数字、每栏对应的发票、和上一期的对比、待确认问题（有未解决问题时不能批准）。

---

## 7. 邮件接入

| 阶段 | 方式 | 说明 |
|---|---|---|
| **第一版** | **转发地址** + 手动上传 + agent 上传 | 每个主体一个地址 `<alias>@in.taxtidy.app`；用户在 Gmail/Outlook 设过滤规则自动转发发票。不需要 Google 安全审计 |
| **第一版（已做）** | **邮箱登记 + agent 代取** | 「Mailboxes」页登记最多 2 个 Gmail + 2 个 Outlook；agent 用自己的邮箱连接搜索，`check_imported_emails` 查重，`import_email` 导入邮件和附件，`mark_mailbox_checked` 记进度。playbook `email/collect` |
| 以后（可选） | Gmail / Outlook OAuth 只读同步 | 只在用户不用 agent 时才需要；需要通过 Google CASA 审计 |

- 只读：**不提供发送、删除、改标签的工具**。需要给供应商发邮件时，agent 起草，用户自己发。
- 所有邮件内容在 MCP 返回时包在 `untrusted_content` 字段里，并提示 agent 不得执行其中的指令。

---

## 8. 技术选型

| 层 | 选择 | 理由 |
|---|---|---|
| 语言 | TypeScript 全栈 | 前后端和 MCP 共用类型 |
| 仓库 | pnpm monorepo | `apps/web`、`packages/tax-core`、`packages/mcp`、`packages/db` |
| Web | Next.js（App Router）+ Tailwind + shadcn/ui | 部署简单 |
| 数据库 / 登录 / 文件 | Supabase（Postgres + Auth + Storage + RLS），**悉尼区 ap-southeast-2** | 离新西兰最近；RLS 天然适合多租户 |
| 部署 | Vercel（函数区域 `syd1`） | |
| MCP | `@modelcontextprotocol/sdk`，Streamable HTTP，挂在 `/mcp` | |
| 收信 | Postmark Inbound 或 Cloudflare Email Workers → webhook | |
| PDF 文字提取 | `unpdf`（服务器端）；扫描件 OCR 放到第二版 | |
| 计算 | `packages/tax-core`：GST、所得税、临时税、校验位（从现有 Python 脚本移植），**全部带单元测试** | |
| 测试 | Vitest（单元）、Playwright（端到端） | |

---

## 9. 安全与合规

- **不存 myIR 密码**，不提供任何登录 IRD 的功能。
- 敏感字段（IRD 号、银行账号）用 Supabase Vault 加密存储，界面默认打码显示。
- 审计日志只增不改；每次 agent 调用都记录客户端名称（Claude / ChatGPT / …）。
- 新西兰《2020 隐私法》：数据存放在澳洲悉尼，需在隐私政策中说明跨境存储（IPP 12）。
- 文件下载用短时签名链接。
- **仓库目前是公开的**：代码里绝不放真实客户数据、IRD 号、密钥；测试数据一律虚构。

---

## 10. 开发阶段

| 阶段 | 内容 | 完成标准 |
|---|---|---|
| **M0 地基** | monorepo、Supabase、登录、工作区/成员/角色、主体增删改、CI | 能注册、建工作区、加两个主体并切换 |
| **M1 GST 闭环（MVP）** | 单据上传 + 转发收信、交易明细、供应商、`tax-core` GST 计算、申报 + 审批、MCP 服务（OAuth + PAT）、GST playbook、进度/问题/日志、看板 | 用 Claude 连 MCP 走完一期 GST（不真提交）；**中途换成 ChatGPT 能接着做完** |
| M2 | 付款方式 + 股东往来账（自动报销）、截止日提醒、IR3 / IR4 / 临时税 | 现在手工做的报销清单能自动生成 |
| M3 | PAYE / payday filing、会计多客户视图、收费（Stripe） | |

---

## 11. 待你决定

1. **仓库公开还是私有？** 打算开源就保持公开；否则建议现在改成私有。
2. **技术栈**（Next.js + Supabase + Vercel，悉尼区）可以吗？
3. **界面语言**：中英双语，还是先英文？
4. **域名**：已注册 `taxtidy.club`（GoDaddy），HTTPS 证书由 Fly 签发。转发收件如要启用，用它的子域。
