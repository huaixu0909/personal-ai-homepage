"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import LabNav from "../../components/LabNav";
import { yunxiaAgentApiBaseUrl } from "../../config/api";

type HealthResponse = {
  status: string;
  agents?: Record<
    string,
    {
      total: number;
      success_rate: number;
      avg_ms: number;
      monitor_penalty: number;
      routing_score: number;
    }
  >;
};

type KnowledgeStatsResponse = {
  total_chunks: number;
};

type ChatResponse = {
  conv_id: string;
  response: string;
  intent: string;
  agent_type: string;
  escalated: boolean;
  latency_ms: number;
  knowledge_used: boolean;
};

const sampleMessages = [
  "我的订单显示已发货，但物流三天没有更新，应该怎么处理？",
  "应用登录一直报 401 错误，我该怎么排查？",
  "为什么这个月多扣了 50 元？",
  "我想请人工客服帮我处理。",
];

export default function YunxiaAgentProductPage() {
  const [health, setHealth] = useState<HealthResponse | null>();
  const [healthError, setHealthError] = useState("");
  const statusRequest = useRef<symbol | null>(null);
  const [knowledgeStats, setKnowledgeStats] = useState<KnowledgeStatsResponse | null>(null);
  const [message, setMessage] = useState("");
  const [userId, setUserId] = useState("demo-user");
  const [convId, setConvId] = useState("");
  const [turns, setTurns] = useState<{ question: string; result: ChatResponse }[]>([]);
  const transcript = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void loadStatus();
    return () => { statusRequest.current = null; };
  }, []);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [turns, loading]);

  function loadStatus() {
    const request = Symbol();
    statusRequest.current = request;
    const options = { cache: "no-store", signal: AbortSignal.timeout(10000) } as const;
    void fetch(`${yunxiaAgentApiBaseUrl}/health`, options).then(async response => {
      if (!response.ok) throw new Error(`健康检查返回 HTTP ${response.status}`);
      if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("健康检查未返回 JSON");
      const data: HealthResponse = await response.json();
      if (data?.status !== "ok") throw new Error("服务尚未就绪");
      if (request === statusRequest.current) {
        setHealth(data);
        setHealthError("");
      }
    }).catch((cause: unknown) => {
      if (request === statusRequest.current) {
        setHealth(null);
        setHealthError(cause instanceof Error ? cause.message : "无法读取健康状态");
      }
    });
    void fetch(`${yunxiaAgentApiBaseUrl}/knowledge/stats`, options).then(async response => {
      const data = response.ok ? await response.json() : null;
      if (request === statusRequest.current) setKnowledgeStats(typeof data?.total_chunks === "number" ? data : null);
    }).catch(() => {
      if (request === statusRequest.current) setKnowledgeStats(null);
    });
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = message.trim();
    if (!question || loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${yunxiaAgentApiBaseUrl}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          user_id: userId.trim() || "demo-user",
          conv_id: convId.trim() || undefined,
        }),
      });
      if (!response.ok) throw new Error(`Chat failed: ${response.status}`);
      const data = (await response.json()) as ChatResponse;
      setTurns((previous) => [...previous, { question, result: data }]);
      setMessage("");
      setConvId(data.conv_id);
    } catch (chatError) {
      setError(chatError instanceof Error ? chatError.message : "无法连接 Yunxia Agent 后端。");
    } finally {
      setLoading(false);
      loadStatus();
    }
  }

  const agentRows = Object.entries(health?.agents ?? {});
  const lastTurn = turns.at(-1)?.result;

  return (
    <main className="lab-surface">
      <LabNav active="yunxia" />
      <div className="lab-width lab-workspace">
        <header className="lab-workspace-head flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1>云霞智能服务</h1>
            <p>和客服 Agent 对话，看看请求由谁处理。</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="lab-status" role="status" title={healthError || undefined} data-status={health === undefined ? "checking" : health ? "online" : "offline"}>
              {health === undefined ? "检查连接" : health ? "API 在线" : "API 无法连接"}
            </span>
            <a href={`${yunxiaAgentApiBaseUrl}/docs`}>API 文档</a>
          </div>
        </header>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[1.45fr_1fr]">
          <section className="lab-panel lab-chat-panel p-4 sm:p-5" aria-labelledby="service-chat-title">
            <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="service-chat-title" className="font-semibold">服务对话</h2>
              <button type="button" className="lab-button" disabled={loading} onClick={() => {
                setTurns([]);
                setConvId("");
                setMessage("");
                setError("");
              }}>新建对话</button>
            </header>

            <div ref={transcript} className="lab-chat-scroll space-y-3" role="log" aria-label="服务对话记录" tabIndex={0}>
              {turns.length === 0 && !loading ? (
                <div className="lab-panel lab-inset p-3">
                  <p className="font-semibold">你好，有什么可以帮你？</p>
                  <p className="mt-1 text-sm lab-muted">可以试着问订单、账单或登录问题。</p>
                </div>
              ) : null}
              {turns.map(({ question, result }, index) => (
                <div key={index} className="space-y-2">
                  <article className="lab-panel ml-5 lab-chat-user p-3">
                    <p className="text-xs lab-muted">你</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{question}</p>
                  </article>
                  <article className="lab-panel lab-inset p-3">
                    <p className="text-sm font-semibold lab-warm">{result.agent_type}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">{result.response}</p>
                    <details className="mt-2 text-xs lab-muted">
                      <summary>查看本轮路由</summary>
                      <p className="mt-1">{result.intent} → {result.agent_type} · {result.latency_ms}ms</p>
                      <p>{result.knowledge_used ? "使用了知识库资料" : "未使用知识库资料"}{result.escalated ? " · 建议转人工" : ""}</p>
                    </details>
                  </article>
                </div>
              ))}
              {loading ? (
                <div className="space-y-2">
                  <p className="lab-panel ml-5 lab-chat-user p-3 text-sm whitespace-pre-wrap break-words">{message}</p>
                  <p className="text-sm lab-warm" role="status">正在识别意图并处理…</p>
                </div>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap gap-2" id="service-examples" aria-label="示例消息">
              {sampleMessages.map((sample, index) => (
                <button key={sample} type="button" className="lab-button" disabled={loading} onClick={() => setMessage(sample)}>
                  {["物流未更新", "登录报错", "账单扣款", "请求人工"][index]}
                </button>
              ))}
            </div>

            <form className="mt-3" onSubmit={sendMessage}>
              <label className="sr-only" htmlFor="service-message">向云霞提问</label>
              <div className="flex items-end gap-2">
                <textarea id="service-message" readOnly={loading} value={message} rows={2} onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      if (!loading && message.trim()) event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="描述你遇到的问题" className="min-w-0 flex-1 border px-3 py-2 text-sm" />
                <button type="submit" className="lab-button lab-primary" disabled={loading || !message.trim()}>
                  {loading ? "发送中…" : "发送"}
                </button>
              </div>
              <p className="mt-1 text-xs lab-muted">Enter 发送 · Shift + Enter 换行</p>
            </form>
          </section>

          <div className="min-w-0 space-y-4">
            <section className="lab-panel p-4 sm:p-5" aria-labelledby="service-trace-title">
              <h2 id="service-trace-title" className="font-semibold">本轮处理过程</h2>
              {lastTurn ? (
                <dl className="mt-3 grid gap-2 text-sm">
                  <div className="lab-panel lab-inset p-2.5"><dt className="lab-muted">识别意图</dt><dd className="break-words lab-warm">{lastTurn.intent}</dd></div>
                  <div className="lab-panel lab-inset p-2.5"><dt className="lab-muted">处理对象</dt><dd className="break-words lab-warm">{lastTurn.agent_type}</dd></div>
                  <div className="lab-panel lab-inset p-2.5"><dt className="lab-muted">处理状态</dt><dd className="lab-warm">{lastTurn.escalated ? "建议转人工" : "已回复"}</dd></div>
                  <div className="grid grid-cols-2 gap-2 text-xs lab-muted">
                    <div><dt>知识库</dt><dd>{lastTurn.knowledge_used ? "已使用" : "未使用"}</dd></div>
                    <div><dt>耗时</dt><dd>{lastTurn.latency_ms}ms</dd></div>
                  </div>
                </dl>
              ) : <p className="mt-2 text-sm lab-muted">发送一条消息后，这里会显示意图与处理结果。</p>}
            </section>

            <details className="lab-panel p-4 sm:p-5">
              <summary className="font-semibold">会话与运行信息</summary>
              <div className="mt-3 space-y-3 text-sm">
                <label className="block">用户 ID
                  <input value={userId} disabled={loading} onChange={(event) => {
                    setUserId(event.target.value);
                    setTurns([]);
                  }} className="mt-1 w-full border px-3 py-2" />
                </label>
                <label className="block">会话 ID
                  <input value={convId} disabled={loading} onChange={(event) => {
                    setConvId(event.target.value);
                    setTurns([]);
                  }} placeholder="自动创建" className="mt-1 w-full border px-3 py-2" />
                </label>
                <p className="break-all lab-muted">{yunxiaAgentApiBaseUrl}</p>
                {healthError && <p className="text-sm lab-warm">{healthError}</p>}
                <p className="lab-muted">知识片段 {knowledgeStats?.total_chunks ?? "—"} · Agent {health ? agentRows.length : "—"}</p>
                <button type="button" className="lab-button" onClick={loadStatus}>刷新状态</button>
                {agentRows.map(([name, stats]) => (
                  <div key={name} className="lab-panel lab-inset p-2.5 text-xs">
                    <p className="font-semibold">{name}</p>
                    <p className="mt-1 lab-muted">请求 {stats.total} · 成功率 {Math.round(stats.success_rate * 100)}% · 路由分 {stats.routing_score}</p>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </div>
        {error ? <p className="lab-error mt-3 border p-3 text-sm" role="alert">{error}</p> : null}
      </div>
    </main>
  );
}
