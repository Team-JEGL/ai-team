\# AI Resource Management Policy



\## 1. AI Agents



| Agent | Authentication | Primary role |

|---|---|---|

| Claude Code | Subscription | Management, architecture, review |

| Codex | Subscription | Backend, QA, DevOps |

| Antigravity | Google account | Frontend |



Agent roles are flexible and independent of GitHub identities.



\## 2. Resource Limits



\- Max parallel tasks: 3

\- Extra monitoring sessions: 3

\- Waiting-session idle timeout: 15 minutes

\- Per-task memory limit: None

\- Monitoring wake-up: Park

\- Auto-resume after usage limit: Enabled

\- Finished worktree retention: 10

\- Automatic correction attempts: Maximum 2



\## 3. Usage Management



\- Prefer existing subscription allowances.

\- Select models and reasoning effort according to task complexity.

\- Avoid unnecessary agent invocations.

\- Do not use complex workflows for simple tasks.

\- Use Cezar Dashboard for reported token and cost metrics.

\- Treat unavailable usage metrics as unknown, not zero.

\- Do not interpret reported API-equivalent costs as actual subscription charges.



\## 4. Agent Fallback



\- Automatic fallback is enabled for the ai-team project.

\- Select available agents according to role priorities.

\- Preserve existing branches, worktrees, and task progress.

\- Resume interrupted tasks when supported.

\- If no agent is available, stop and report the limitation.

\- Do not bypass provider usage restrictions.



\## 5. Cost Control



\- Do not configure paid API keys without approval.

\- Do not purchase additional credits without approval.

\- Do not activate paid services without approval.

\- Report unexpected billing or authentication changes.



\## 6. Known Limitations



\- Cezar version: 0.20.0

\- Unified real-time subscription quota monitoring is unavailable or unverified.

\- Automatic fallback does not cover all Graph Workflow stages.

\- Manager automatic fallback is not confirmed.

\- Antigravity automatic resume is not confirmed.

\- Provider-side additional usage settings must be managed separately.

\- Agent instructions are not enforced security boundaries.



Review these limitations when upgrading Cezar or its agents.

