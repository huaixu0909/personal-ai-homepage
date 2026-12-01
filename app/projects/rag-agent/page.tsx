import ProjectDetail from "../ProjectDetail";

export const metadata = { title: "知识库问答 · 曾见云霞满天 AI Lab" };

const apiGroups = [
  {
    title: "文档库",
    items: [
      "POST /api/documents/upload",
      "POST /api/documents/upload/batch",
      "GET /api/ingest-tasks/{task_id}",
      "GET /api/documents?page=1&page_size=10",
      "GET /api/documents/{document_id}",
      "PATCH /api/documents/{document_id}/tags",
      "DELETE /api/documents/{document_id}",
    ],
  },
  {
    title: "检索与问答",
    items: [
      "POST /api/search",
      "POST /api/chat",
      "GET /api/chat/sessions/{session_id}/messages",
      "GET /api/vector-store/status",
      "POST /api/vector-store/rebuild",
    ],
  },
];

export default function RagAgentProjectPage() {
  return (
    <ProjectDetail title="知识库问答" version="v1.9" repository="rag-agent-system" workbench="/products/rag-agent"
      description="把几份手册放进知识库，问一个平时得翻好几页的问题。读完回答，还可以顺着引用翻回原文，看看依据在哪一段。"
      workflow="一份文档怎样变成一个回答"
      steps={[
        ["整理资料", "上传 TXT、Markdown 或 PDF。后台任务解析文档，按结构切段，记录每份文件的入库进度。"],
        ["找到相关段落", "系统结合向量相似度、关键词和章节标题挑选片段。追问时，还会参考前面的对话改写检索问题。"],
        ["带着出处回答", "LangGraph 把检索结果交给模型。材料足够时附上来源，低于阈值时直接说明资料不足。"],
      ]}
      sample={<>
        <figcaption>问答示例 · 员工手册</figcaption>
        <h2>差旅回来，多久要交报销单？</h2>
        <p>按这份手册，出差结束后 10 个工作日内提交。</p>
        <blockquote>
          <cite>引用原文 · 差旅报销 / 提交期限</cite>
          “员工应于出差结束后十个工作日内提交报销申请，并附行程凭证。”
        </blockquote>
      </>}
    >
      <details open>
        <summary>切好的文档放在哪里？</summary>
        <p>Chroma 保存向量索引，SQLite 记录文档状态、摘要、标签和会话。原文件与分段 JSON 单独保留，方便查回某次检索用过的片段。文档支持去重、批量上传和删除。</p>
      </details>
      <details>
        <summary>检索和生成分别用什么？</summary>
        <p>FastAPI 接收请求，Qwen Embedding 把段落编码成向量，未配置时回退到本地哈希向量。LangGraph 和 LangChain 编排检索与回答，DeepSeek 根据选出的材料生成回复。</p>
      </details>
      {apiGroups.map(({ title, items }) => (
        <details key={title}><summary>{title} API</summary>
          <ul className="mt-2">{items.map(item => <li key={item}><code>{item}</code></li>)}</ul>
        </details>
      ))}
      <details><summary>接下来想验证什么？</summary>
        <p>先整理一组有标准出处的问题，分别检查“找对段落”和“答对问题”。这也能帮助判断，后续加入重排模型、细化引用定位是否真的有用。</p>
      </details>
    </ProjectDetail>
  );
}
