"use client";

import Link from "next/link";
import { ChangeEvent, useCallback, useEffect, useState, useRef } from "react";
import LabNav from "../../components/LabNav";
import {
  apiBaseUrl,
  documentsPerPage,
  ingestStageLabels,
  ingestStageOrder,
  modeLabel,
  pageLabel,
  parseTagInput,
  sampleQuestion,
  strategyLabel,
  suggestedDocumentTags,
  uploadStageIndex,
  delay,
  type ChatMessage,
  type ChatResponse,
  type DocumentDetail,
  type DocumentListResponse,
  type DocumentRecord,
  type IngestTaskResponse,
  type SearchResponse,
  type UploadQueueItem,
  type VectorStoreStatus,
} from "./shared";

export default function RagAgentProductPage() {
  const chatTranscript = useRef<HTMLDivElement>(null);
  const evidenceDialog = useRef<HTMLDialogElement>(null);
  const evidenceHeading = useRef<HTMLHeadingElement>(null);
  const documentDetailRef = useRef<HTMLElement>(null);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [question, setQuestion] = useState(sampleQuestion);
  const [topK, setTopK] = useState(5);
  const [scoreThreshold, setScoreThreshold] = useState(0.2);
  const [chatSessionId, setChatSessionId] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatResult, setChatResult] = useState<ChatResponse | null>(null);
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [documentPage, setDocumentPage] = useState(1);
  const [documentTotal, setDocumentTotal] = useState(0);
  const [documentTotalPages, setDocumentTotalPages] = useState(1);
  const [totalDocumentChunks, setTotalDocumentChunks] = useState(0);
  const [documentDetail, setDocumentDetail] = useState<DocumentDetail | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<DocumentRecord | null>(null);
  const detailRequest = useRef<symbol | null>(null);
  const [vectorStoreStatus, setVectorStoreStatus] = useState<VectorStoreStatus | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadInputKey, setUploadInputKey] = useState(0);
  const [uploadProgress, setUploadProgress] = useState<UploadQueueItem[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [tagSaving, setTagSaving] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rebuildLoading, setRebuildLoading] = useState(false);
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");
  const [latency, setLatency] = useState<number | null>(null);
  const [adminApiKey, setAdminApiKey] = useState("");

  const isAdminMode = adminApiKey.trim().length > 0;
  const adminHeaders = useCallback(
    (headers: HeadersInit = {}) => ({
      ...headers,
      "X-Admin-API-Key": adminApiKey.trim(),
    }),
    [adminApiKey],
  );

  const loadDocuments = useCallback(async (page: number) => {
    const response = await fetch(`${apiBaseUrl}/api/documents?page=${page}&page_size=${documentsPerPage}`);
    if (!response.ok) throw new Error("文档列表加载失败");
    const data = (await response.json()) as DocumentListResponse;
    setDocuments(data.items);
    setDocumentPage(data.page);
    setDocumentTotal(data.total);
    setDocumentTotalPages(data.total_pages);
    setTotalDocumentChunks(data.total_chunks);
  }, []);

  const loadVectorStoreStatus = useCallback(async () => {
    const response = await fetch(`${apiBaseUrl}/api/vector-store/status`);
    if (response.ok) {
      setVectorStoreStatus((await response.json()) as VectorStoreStatus);
    }
  }, []);

  const refreshWorkspace = useCallback(async (page = documentPage) => {
    await loadDocuments(page);
    await loadVectorStoreStatus();
  }, [documentPage, loadDocuments, loadVectorStoreStatus]);

  const loadDocumentDetail = async (document: DocumentRecord) => {
    const request = Symbol();
    detailRequest.current = request;
    setSelectedDocument(document);
    setDocumentDetail(null);
    setDetailLoading(true);
    setError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/documents/${document.id}`);
      if (!response.ok) throw new Error(`文档详情加载失败：${response.status}`);
      const data = (await response.json()) as DocumentDetail;
      if (detailRequest.current !== request) return;
      setDocumentDetail(data);
      setTagDraft(data.document.tags?.join(", ") ?? "");
    } catch (detailError) {
      if (detailRequest.current !== request) return;
      setError(detailError instanceof Error ? detailError.message : "无法加载文档详情。");
    } finally {
      if (detailRequest.current === request) setDetailLoading(false);
    }
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/health`);
        setApiOnline(response.ok);
        if (response.ok) {
          await loadDocuments(1);
          await loadVectorStoreStatus();
        }
      } catch {
        setApiOnline(false);
      }
    };
    bootstrap();
  }, [loadDocuments, loadVectorStoreStatus]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    setSelectedFiles(files);
    setUploadProgress(
      files.map((file) => ({
        filename: file.name,
        status: "queued",
        stage: "等待上传",
      })),
    );
    setUploadMessage("");
    setError("");
  };

  const pollIngestTask = async (taskId: string) => {
    let latestTask: IngestTaskResponse | null = null;

    for (let attempt = 0; attempt < 600; attempt += 1) {
      const response = await fetch(`${apiBaseUrl}/api/ingest-tasks/${taskId}`);
      if (!response.ok) throw new Error(`任务状态查询失败：${response.status}`);

      latestTask = (await response.json()) as IngestTaskResponse;
      setUploadProgress(latestTask.items);
      setUploadMessage(
        `入库任务 ${latestTask.status}：成功 ${latestTask.succeeded} / ${latestTask.total}，失败 ${latestTask.failed}。`,
      );

      if (["completed", "failed", "partial_failed"].includes(latestTask.status)) {
        return latestTask;
      }

      await delay(1000);
    }

    throw new Error("入库任务仍在执行，请稍后刷新文档库查看结果。");
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    if (!isAdminMode) {
      setError("需要管理员密钥才能上传文档。");
      return;
    }

    setUploadLoading(true);
    setUploadMessage("");
    setError("");
    setUploadProgress((items) =>
      items.map((item) => ({
        ...item,
        status: "uploading",
        stage: "上传中",
      })),
    );

    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => formData.append("files", file));
      const response = await fetch(`${apiBaseUrl}/api/documents/upload/batch`, {
        method: "POST",
        headers: adminHeaders(),
        body: formData,
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.detail ?? `上传失败：${response.status}`);
      }

      const createdTask = (await response.json()) as IngestTaskResponse;
      setUploadProgress(createdTask.items);
      setUploadMessage(`入库任务已创建：${createdTask.task_id}`);
      setSelectedFiles([]);
      setUploadInputKey((key) => key + 1);
      setApiOnline(true);
      setDocumentPage(1);

      const result = await pollIngestTask(createdTask.task_id);
      await refreshWorkspace(1);

      const firstDocument = result.items.find((item) => item.document)?.document;
      if (firstDocument) {
        await loadDocumentDetail(firstDocument);
      }
    } catch (uploadError) {
      setApiOnline(false);
      setUploadProgress((items) =>
        items.map((item) => ({
          ...item,
          status: "failed",
          stage: "上传失败",
          error: uploadError instanceof Error ? uploadError.message : "无法上传文件。",
        })),
      );
      setError(uploadError instanceof Error ? uploadError.message : "无法上传文件。");
    } finally {
      setUploadLoading(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    if (!isAdminMode) {
      setError("需要管理员密钥才能删除文档。");
      return;
    }
    if (
      !window.confirm(
        "确定删除这个文档吗？系统会同步删除 SQLite 元数据、Chroma 向量索引、原始文件、解析文本和 chunks 文件。",
      )
    ) {
      return;
    }

    setDeletingDocumentId(documentId);
    setError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/documents/${documentId}`, {
        method: "DELETE",
        headers: adminHeaders(),
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.detail ?? `删除失败：${response.status}`);
      }

      if (selectedDocument?.id === documentId) {
        detailRequest.current = null;
        setDetailLoading(false);
        setSelectedDocument(null);
        setDocumentDetail(null);
        setTagDraft("");
      }
      setSearchResult(null);
      setChatResult(null);
      await refreshWorkspace();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "无法删除文档。");
    } finally {
      setDeletingDocumentId(null);
    }
  };

  const handleUpdateDocumentTags = async (documentId: string, tags: string[]) => {
    if (!isAdminMode) {
      setError("需要管理员密钥才能保存文档标签。");
      return;
    }
    setTagSaving(true);
    setError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/documents/${documentId}/tags`, {
        method: "PATCH",
        headers: adminHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ tags }),
      });

      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.detail ?? `标签保存失败：${response.status}`);
      }

      const updatedDocument = (await response.json()) as DocumentRecord;
      setDocuments((items) =>
        items.map((item) => (item.id === updatedDocument.id ? updatedDocument : item)),
      );
      setDocumentDetail((detail) =>
        detail && detail.document.id === updatedDocument.id
          ? { ...detail, document: updatedDocument }
          : detail,
      );
      setTagDraft(updatedDocument.tags.join(", "));
      setApiOnline(true);
    } catch (tagError) {
      setApiOnline(false);
      setError(tagError instanceof Error ? tagError.message : "无法保存文档标签。");
    } finally {
      setTagSaving(false);
    }
  };

  const handleRebuildVectorStore = async () => {
    if (!isAdminMode) {
      setError("需要管理员密钥才能重建向量索引。");
      return;
    }
    setRebuildLoading(true);
    setError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/vector-store/rebuild`, {
        method: "POST",
        headers: adminHeaders(),
      });
      if (!response.ok) throw new Error(`索引重建失败：${response.status}`);
      await loadVectorStoreStatus();
    } catch (rebuildError) {
      setError(rebuildError instanceof Error ? rebuildError.message : "无法重建向量索引。");
    } finally {
      setRebuildLoading(false);
    }
  };

  const handleSearch = async () => {
    setSearchLoading(true);
    setError("");
    setSearchResult(null);
    setLatency(null);
    const startedAt = performance.now();

    try {
      const response = await fetch(`${apiBaseUrl}/api/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          top_k: topK,
          score_threshold: scoreThreshold,
        }),
      });

      if (!response.ok) throw new Error(`检索请求失败：${response.status}`);
      setSearchResult((await response.json()) as SearchResponse);
      setApiOnline(true);
      setLatency(Math.round(performance.now() - startedAt));
    } catch (searchError) {
      setApiOnline(false);
      setError(searchError instanceof Error ? searchError.message : "无法连接 RAG 后端。");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleChat = async () => {
    setChatLoading(true);
    setError("");
    setChatResult(null);
    setLatency(null);
    const startedAt = performance.now();

    try {
      const response = await fetch(`${apiBaseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          top_k: topK,
          score_threshold: scoreThreshold,
          session_id: chatSessionId || undefined,
        }),
      });

      if (!response.ok) throw new Error(`问答请求失败：${response.status}`);
      const data = (await response.json()) as ChatResponse;
      setChatResult(data);
      setSourceIndex(0);
      setChatSessionId(data.session_id);
      setChatMessages(data.messages ?? []);
      setApiOnline(true);
      setLatency(Math.round(performance.now() - startedAt));
    } catch (chatError) {
      setApiOnline(false);
      setError(chatError instanceof Error ? chatError.message : "无法连接 RAG 后端。");
    } finally {
      setChatLoading(false);
    }
  };

  const startNewChatSession = () => {
    setChatSessionId("");
    setSourceIndex(0);
    setChatMessages([]);
    setChatResult(null);
    setQuestion("");
    setError("");
    setLatency(null);
  };

  useEffect(() => {
    if (chatTranscript.current) chatTranscript.current.scrollTop = chatTranscript.current.scrollHeight;
  }, [chatMessages, chatLoading]);


  const sources = chatResult?.sources ?? [];
  const source = sources[sourceIndex];
  const lastMessage = chatMessages.at(-1);
  const answerInHistory = lastMessage?.role === "assistant" && lastMessage.content === chatResult?.answer;
  const backendStatus = apiOnline === null ? "checking" : apiOnline ? "online" : "offline";

  function openEvidence(index: number) {
    setSourceIndex(index);
    if (window.matchMedia("(max-width: 54rem)").matches) {
      if (!evidenceDialog.current?.open) evidenceDialog.current?.showModal();
    } else {
      evidenceHeading.current?.focus({ preventScroll: true });
    }
  }

  const evidence = sources.length ? (
    <>
      <div className="lab-tab-list" aria-label="切换资料">
        {sources.map((item, index) => (
          <button key={item.chunk_id ?? index} type="button" aria-label={`资料 ${index + 1}`} aria-pressed={sourceIndex === index} onClick={() => setSourceIndex(index)}>
            [{index + 1}]
          </button>
        ))}
      </div>
      {source ? (
        <article className="lab-panel lab-inset lab-evidence-selected p-3">
          <h3 className="font-semibold lab-warm break-words">{source.title}</h3>
          <p className="mt-1 text-xs lab-muted">{[pageLabel(source.page_start, source.page_end), source.section_path?.join(" / ")].filter(Boolean).join(" · ")}</p>
          <blockquote className="mt-3 whitespace-pre-wrap break-words border-l-2 border-[#8c6045] pl-3 text-sm">{source.content}</blockquote>
          {typeof source.score === "number" ? <p className="mt-2 text-xs lab-muted">相关度 {source.score.toFixed(3)}</p> : null}
        </article>
      ) : null}
    </>
  ) : (
    <p className="mt-2 text-sm lab-muted">{chatResult ? "本次回答没有返回相关资料。" : "回答返回资料后，可在这里查看原文。"}</p>
  );

  const sourceButtons = sources.length ? (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs lab-muted">本次检索的资料</span>
      {sources.map((item, index) => (
        <button key={item.chunk_id ?? index} type="button" className="lab-button min-h-0! px-2! py-1!" aria-label={`查看资料 ${index + 1}`} onClick={() => openEvidence(index)}>[{index + 1}]</button>
      ))}
    </div>
  ) : null;

  return (
    <main className="lab-surface">
      <LabNav active="rag" />
      <div className="lab-width lab-workspace">
        <header className="lab-workspace-head flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1>知识库问答</h1>
            <p>在文档里找答案，再打开资料核对原文。</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="lab-status" data-status={backendStatus}>
              {apiOnline === null ? "检查连接" : apiOnline ? "API 在线" : "API 离线"}
              {latency !== null ? ` · ${latency}ms` : ""}
            </span>
            {vectorStoreStatus ? <span className="lab-status">{vectorStoreStatus.available ? "Chroma" : "备用检索"} · {vectorStoreStatus.chunk_count} 片段</span> : null}
            <Link href="/projects/rag-agent">项目详情</Link>
            <a href="https://github.com/huaixu0909/rag-agent-system">GitHub</a>
          </div>
        </header>

        <div className="lab-rag-layout mt-4">
          <aside className="lab-panel lab-rag-docs p-3" aria-labelledby="rag-docs-title">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rag-docs-title" className="font-semibold">文档库</h2>
              {isAdminMode ? (
                <button type="button" className="lab-button" disabled={rebuildLoading} onClick={handleRebuildVectorStore}>
                  {rebuildLoading ? "重建中…" : "重建索引"}
                </button>
              ) : null}
            </header>
            <p className="mt-1 text-xs lab-muted">{documentTotal} 份文档 · {totalDocumentChunks} 个片段</p>
            {documents.length ? (
              <>
                <ul className="lab-file-list mt-3">
                  {documents.map((document) => (
                    <li key={document.id} data-selected={selectedDocument?.id === document.id}>
                      <button type="button" className="lab-file-row" title={document.filename} aria-controls="rag-document-detail" onClick={() => {
                        void loadDocumentDetail(document);
                        documentDetailRef.current?.scrollIntoView({ block: "start" });
                      }}>
                        <span className="lab-file-type">{document.file_type.replace(/^\./, "").toUpperCase()}</span>
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold">{document.filename}</span>
                          <span className="block text-xs lab-muted">{document.chunk_count} 个片段</span>
                        </span>
                      </button>
                      {isAdminMode ? (
                        <button type="button" className="mt-2 text-xs text-[#ffc0b8] underline" disabled={deletingDocumentId === document.id} onClick={() => handleDeleteDocument(document.id)}>
                          {deletingDocumentId === document.id ? "删除中…" : "删除"}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <nav className="mt-3 flex flex-wrap items-center gap-2 text-xs lab-muted" aria-label="文档分页">
                  <button type="button" className="lab-button" disabled={documentPage <= 1} onClick={() => refreshWorkspace(documentPage - 1)}>上一页</button>
                  <span>{documentPage} / {documentTotalPages}</span>
                  <button type="button" className="lab-button" disabled={documentPage >= documentTotalPages} onClick={() => refreshWorkspace(documentPage + 1)}>下一页</button>
                </nav>
              </>
            ) : <p className="mt-3 text-sm lab-muted">暂无文档。管理员可在文档管理中上传。</p>}
          </aside>

          <section className="lab-panel lab-rag-chat p-4 sm:p-5" aria-labelledby="rag-chat-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rag-chat-title" className="font-semibold">会话</h2>
              <div className="flex flex-wrap gap-2">
                <button className="lab-button lab-rag-mobile" type="button" aria-haspopup="dialog" onClick={() => openEvidence(sourceIndex)}>查看资料</button>
                <button className="lab-button" type="button" disabled={chatLoading} onClick={startNewChatSession}>新建会话</button>
              </div>
            </div>

            <div ref={chatTranscript} className="mt-3 max-h-[45dvh] space-y-3 overflow-y-auto p-1" role="log" aria-label="知识库会话">
              {chatMessages.map((message) => (
                <article key={message.id} className={`lab-panel p-3 ${message.role === "user" ? "ml-5 lab-chat-user" : "lab-inset"}`}>
                  <p className="text-xs lab-muted">{message.role === "user" ? "你" : "知识库助手"}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm">{message.content}</p>
                  {answerInHistory && message.id === lastMessage?.id ? sourceButtons : null}
                </article>
              ))}
              {chatResult && !answerInHistory ? (
                <article className="lab-panel lab-inset p-3">
                  <p className="text-xs lab-muted">知识库助手</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm">{chatResult.answer}</p>
                  {sourceButtons}
                </article>
              ) : null}
              {chatMessages.length === 0 && !chatResult && !chatLoading ? (
                <p className="text-sm lab-muted">可以从下面的示例问题开始。</p>
              ) : null}
              {chatLoading ? <p className="text-sm lab-warm" role="status">正在检索资料并生成回答…</p> : null}
            </div>

            {chatResult ? (
              <details className="lab-disclosure">
                <summary>本次运行详情</summary>
                <div className="mt-2 space-y-1 break-words">
                  <p>模式：{modeLabel(chatResult.mode)} · 检索：{modeLabel(chatResult.retrieval_mode)} · 阈值：{chatResult.score_threshold ?? scoreThreshold}</p>
                  {chatResult.rewritten_question ? <p>检索问题：{chatResult.rewritten_question}</p> : null}
                  {chatResult.graph_path?.length ? <p>{chatResult.graph_path.join(" → ")}</p> : null}
                  {chatResult.overview ? <p>{chatResult.overview.document_count} 份文档 · {chatResult.overview.total_chunks} 个片段 · {chatResult.overview.total_char_count.toLocaleString()} 字符</p> : null}
                </div>
              </details>
            ) : null}

            <form className="mt-3" onSubmit={(event) => {
              event.preventDefault();
              if (!chatLoading && !searchLoading && question.trim()) void handleChat();
            }}>
              <label className="sr-only" htmlFor="rag-question">向知识库提问</label>
              <textarea id="rag-question" value={question} onChange={(event) => setQuestion(event.target.value)} rows={2}
                className="w-full border px-3 py-2 text-sm" placeholder="向知识库提问" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="submit" className="lab-button lab-primary" disabled={chatLoading || searchLoading || !question.trim()}>发送</button>
                <button type="button" className="lab-button" onClick={() => setQuestion(sampleQuestion)}>填入示例问题</button>
                <button type="button" className="lab-button" disabled={searchLoading || chatLoading || !question.trim()} onClick={async () => {
                  await handleSearch();
                  document.getElementById("rag-search-results")?.scrollIntoView({ block: "start" });
                }}>{searchLoading ? "检索中…" : "只看检索"}</button>
                <button type="button" className="lab-button" disabled={chatLoading || searchLoading} onClick={() => {
                  setQuestion("");
                  setSearchResult(null);
                  setChatResult(null);
                  setSourceIndex(0);
                  setError("");
                  setLatency(null);
                }}>清空输入与结果</button>
              </div>
              <details className="lab-disclosure">
                <summary>检索设置</summary>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <label>检索条数<input className="mt-1 w-full border px-2 py-1" type="number" min={1} max={20} value={topK} onChange={(event) => setTopK(Math.max(1, Math.min(20, Number(event.target.value) || 1)))} /></label>
                  <label>相关度阈值 {scoreThreshold.toFixed(2)}<input className="mt-2 block w-full" type="range" min={0} max={1} step={0.01} value={scoreThreshold} onChange={(event) => setScoreThreshold(Number(event.target.value))} /></label>
                </div>
              </details>
            </form>
            {error ? <p className="lab-error mt-3 border p-3 text-sm" role="alert">{error}</p> : null}
          </section>

          <aside className="lab-panel lab-rag-evidence p-4" aria-labelledby="rag-evidence-title">
            <h2 ref={evidenceHeading} id="rag-evidence-title" tabIndex={-1} className="font-semibold">引用资料</h2>
            {evidence}
          </aside>
        </div>

        <dialog ref={evidenceDialog} className="lab-rag-dialog" aria-labelledby="rag-dialog-title">
          <div className="flex items-center justify-between gap-2">
            <h2 id="rag-dialog-title" className="font-semibold">引用资料</h2>
            <button className="lab-button" type="button" onClick={() => evidenceDialog.current?.close()}>关闭</button>
          </div>
          {evidence}
        </dialog>

        <details className="lab-disclosure">
          <summary>文档管理{isAdminMode ? " · 已输入密钥" : ""}</summary>
          <label className="mt-3 block max-w-md">管理员密钥
            <input type="password" autoComplete="off" value={adminApiKey} onChange={(event) => setAdminApiKey(event.target.value)} className="mt-1 w-full border px-3 py-2" placeholder="ADMIN_API_KEY" />
          </label>
          <div className="mt-3">
            <section className="lab-panel p-5">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.2em] lab-muted">
          Step 01
        </p>
        <h2 className="mt-2 font-black">添加文档</h2>
      </div>
      <button
        type="button"
        onClick={() => refreshWorkspace()}
        className="text-sm font-bold lab-warm"
      >
        刷新
      </button>
    </div>
    <p className="mt-3 text-sm leading-6 lab-muted">
      上传 PDF、Markdown 或 TXT。后端会解析文本、切分 chunks，并写入 Chroma。
    </p>
    {isAdminMode ? (
      <>
        <input
          key={uploadInputKey}
          type="file"
          accept=".txt,.md,.pdf"
          multiple
          onChange={handleFileChange}
          className="mt-5 w-full border lab-edge lab-inset p-3 text-sm"
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleUpload}
            disabled={selectedFiles.length === 0 || uploadLoading}
            className="border lab-edge bg-zinc-950 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-zinc-400"
          >
            {uploadLoading ? "上传中..." : "上传文档"}
          </button>
          {selectedFiles.length > 0 ? (
            <span className="min-w-0 flex-1 truncate text-sm lab-muted">
              已选择 {selectedFiles.length} 个文件
            </span>
          ) : null}
        </div>
      </>
    ) : (
      <p className="mt-5 border border-dashed lab-edge lab-inset p-4 text-sm lab-muted">
        当前为只读模式。输入管理员密钥后可上传文档。
      </p>
    )}
    {uploadProgress.length > 0 ? (
      <div className="mt-4 grid gap-2">
        {uploadProgress.map((item, index) => (
          <div
            key={`${item.filename}-${index}`}
            className="flex items-center justify-between gap-3 border lab-edge lab-inset px-3 py-2 text-xs"
          >
            <span className="min-w-0 flex-1 truncate font-bold">{item.filename}</span>
            <span
              className={`shrink-0 font-black ${
                item.status === "indexed"
                  ? "text-lime-700"
                  : item.status === "failed" || item.status === "duplicate"
                    ? "text-red-700"
                    : "lab-warm"
              }`}
            >
              {item.status === "indexed"
                ? "已入库"
                : item.status === "failed"
                  ? "失败"
                  : item.status === "duplicate"
                    ? "重复"
                  : item.stage}
            </span>
            <div className="hidden shrink-0 gap-1 md:flex">
              {ingestStageOrder.map((stage, stageIndex) => {
                const activeIndex = uploadStageIndex(item);
                const isDone = activeIndex >= stageIndex;
                return (
                  <span
                    key={stage}
                    className={`border px-2 py-0.5 text-[10px] font-black ${
                      isDone
                        ? "border-lime-500 text-lime-600"
                        : "border-zinc-700 lab-muted"
                    }`}
                  >
                    {ingestStageLabels[stage]}
                  </span>
                );
              })}
            </div>
            {item.error ? <span className="max-w-40 truncate text-red-700">{item.error}</span> : null}
          </div>
        ))}
      </div>
    ) : null}
    {uploadMessage ? (
      <p className="mt-4 border border-[#4c6448] bg-[#273325] p-3 text-sm text-[#d1e6ca]">
        {uploadMessage}
      </p>
    ) : null}
  </section>
          </div>
        </details>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
          <div id="rag-search-results"><section className="lab-panel p-5">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <p className="text-xs font-black uppercase tracking-[0.2em] lab-muted">
        Evidence Debugger
      </p>
      <h2 className="mt-2 font-black">检索结果</h2>
    </div>
    {searchResult ? (
      <span className="border lab-edge lab-inset px-3 py-1 text-xs font-bold">
        {modeLabel(searchResult.mode)} / {searchResult.results.length}
      </span>
    ) : null}
  </div>

  {searchResult ? (
    <div className="mt-4 space-y-3">
      <p className="text-sm lab-muted">
        扫描 {searchResult.total_chunks} 个 chunks，阈值 {searchResult.score_threshold.toFixed(2)}，
        策略 {modeLabel(searchResult.retrieval_strategy)}。
      </p>
      {searchResult.query_terms?.length ? (
        <div className="flex flex-wrap gap-2">
          {searchResult.query_terms.slice(0, 12).map((term) => (
            <span
              key={term}
              className="border lab-edge lab-inset px-2 py-1 text-xs font-bold lab-muted"
            >
              {term}
            </span>
          ))}
        </div>
      ) : null}
      {searchResult.results.map((item, index) => (
        <article key={item.chunk_id} className="border lab-edge lab-inset p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">
                {String(index + 1).padStart(2, "0")} / {item.document_filename} / chunk {item.chunk_index}
              </h3>
              <p className="mt-1 text-xs leading-5 lab-muted">
                score {item.score.toFixed(3)} / {strategyLabel[item.strategy] ?? item.strategy} / {item.char_count} 字符
                {item.token_estimate ? ` / 约 ${item.token_estimate} tokens` : ""}
                {pageLabel(item.page_start, item.page_end) ? ` / ${pageLabel(item.page_start, item.page_end)}` : ""}
                {item.section_path?.length ? ` / ${item.section_path.join(" / ")}` : ""}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                vector {item.vector_score.toFixed(3)} / lexical {item.lexical_score.toFixed(3)} / rerank{" "}
                {item.rerank_score.toFixed(3)}
              </p>
            </div>
            <div className="h-2 w-28 lab-panel">
              <div
                className="h-full bg-[#946340]"
                style={{ width: `${Math.min(100, Math.max(0, item.score * 100))}%` }}
              />
            </div>
          </div>
          <p className="mt-3 line-clamp-5 text-sm leading-6 text-[var(--lab-text)]">
            {item.content}
          </p>
        </article>
      ))}
    </div>
  ) : (
    <div className="mt-4 border border-dashed lab-edge p-8 text-sm lab-muted">
      点击“只看检索”后，这里会展示相似度排名和命中文本。
    </div>
  )}
</section></div>
          <section id="rag-document-detail" ref={documentDetailRef} className="lab-panel p-5">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <p className="text-xs font-black uppercase tracking-[0.2em] lab-muted">
        Document Inspector
      </p>
      <h2 className="mt-2 font-black">文档详情</h2>
    </div>
    {documentDetail ? (
      <span className="border lab-edge lab-inset px-3 py-1 text-xs font-bold">
        {documentDetail.returned_chunk_count} chunks preview
      </span>
    ) : null}
  </div>

  {selectedDocument && !documentDetail ? (
    <div className="mt-4 space-y-2 text-sm">
      <p className="break-all font-semibold">{selectedDocument.filename}</p>
      <p className="break-words lab-muted">{selectedDocument.summary || "暂无摘要。"}</p>
      <p className="text-xs lab-muted" role="status">{detailLoading ? "正在加载原文片段…" : "原文片段暂时无法读取。"}</p>
    </div>
  ) : documentDetail ? (
    <div className="mt-4 space-y-5">
      <div className="grid gap-2 border lab-edge lab-inset p-4 text-sm lab-muted md:grid-cols-2">
        <p>文件：{documentDetail.document.filename}</p>
        <p>类型：{documentDetail.document.file_type}</p>
        <p>字符数：{documentDetail.document.char_count}</p>
        <p>Chunks：{documentDetail.document.chunk_count}</p>
        <p className="md:col-span-2">
          Hash：{documentDetail.document.content_hash?.slice(0, 16) || "N/A"}
        </p>
      </div>
      <div className="border lab-edge lab-inset p-4">
        <p className="text-xs font-black uppercase tracking-[0.16em] lab-muted">
          Summary
        </p>
        <p className="mt-2 text-sm leading-7 lab-muted">
          {documentDetail.document.summary || "暂无摘要。新上传文档会在入库时自动生成摘要。"}
        </p>
        <div className="mt-4">
          <label className="text-xs font-black uppercase tracking-[0.16em] lab-muted">
            Tags
            <input
              value={tagDraft}
              onChange={(event) => setTagDraft(event.target.value)}
              placeholder="简历, 项目文档, 面试资料"
              className="mt-2 w-full border lab-edge lab-inset px-3 py-2 text-sm"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestedDocumentTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  const nextTags = Array.from(new Set([...parseTagInput(tagDraft), tag]));
                  setTagDraft(nextTags.join(", "));
                }}
                className="border lab-edge px-3 py-1 text-xs font-bold lab-warm"
              >
                {tag}
              </button>
            ))}
            {isAdminMode ? (
              <button
                type="button"
                onClick={() =>
                  handleUpdateDocumentTags(documentDetail.document.id, parseTagInput(tagDraft))
                }
                disabled={tagSaving}
                className="border border-[#4c6448] bg-[#273325] px-3 py-1 text-xs font-black text-[#d1e6ca] disabled:opacity-50"
              >
                {tagSaving ? "保存中..." : "保存标签"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap border lab-edge bg-zinc-950 p-4 text-sm leading-6 text-zinc-100">
        {documentDetail.text_preview || "暂无可预览文本。"}
      </pre>
      <div className="grid gap-3">
        {documentDetail.chunks.map((chunk) => (
          <article key={chunk.id} className="border lab-edge lab-inset p-4">
            <h3 className="font-bold">
              Chunk {chunk.index}
              {chunk.title ? ` / ${chunk.title}` : ""}
            </h3>
            <p className="mt-1 text-xs leading-5 lab-muted">
              {strategyLabel[chunk.strategy] ?? chunk.strategy} / {chunk.char_count} 字符
              {chunk.token_estimate ? ` / 约 ${chunk.token_estimate} tokens` : ""}
              {pageLabel(chunk.page_start, chunk.page_end) ? ` / ${pageLabel(chunk.page_start, chunk.page_end)}` : ""}
              {chunk.section_path?.length ? ` / ${chunk.section_path.join(" / ")}` : ""}
            </p>
            <p className="mt-3 line-clamp-5 text-sm leading-6 text-[var(--lab-text)]">
              {chunk.content}
            </p>
            {chunk.overlap_previous || chunk.overlap_next ? (
              <div className="mt-3 grid gap-2 border-t lab-edge pt-3 text-xs leading-5 lab-muted">
                {chunk.overlap_previous ? <p>上文 overlap：{chunk.overlap_previous}</p> : null}
                {chunk.overlap_next ? <p>下文 overlap：{chunk.overlap_next}</p> : null}
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  ) : (
    <div className="mt-4 border border-dashed lab-edge p-8 text-sm lab-muted">
      点击左侧文档后，这里会展示解析文本、chunk metadata 和 overlap。
    </div>
  )}
</section>
        </div>
      </div>
    </main>
  );
}
