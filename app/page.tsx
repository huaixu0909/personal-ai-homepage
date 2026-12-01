import Link from "next/link";
import HomeShowcase from "./components/HomeShowcase";
import LabNav from "./components/LabNav";
import { getAllPosts } from "./lib/blog";

const github = "https://github.com/huaixu0909";
const projects = [
  {
    title: "知识库问答",
    description: "用自然语言查文档，点开引用，核对答案对应的原文。",
    stack: "FastAPI · Chroma · LangGraph",
    icon: "[ ]",
    route: "/products/rag-agent",
    detail: "/projects/rag-agent",
    repository: "rag-agent-system",
  },
  {
    title: "数据工厂",
    description: "选择场景，让角色协作生成对话，再审阅质量、筛选并导出样本。",
    stack: "LangGraph · SQLite · JSONL",
    icon: "{ }",
    route: "/products/multi-agent-data-factory",
    detail: "/projects/multi-agent-data-factory",
    repository: "multi-agent-data-factory",
  },
  {
    title: "云霞智能服务",
    description: "发一条客服消息，看看系统识别了什么意图、交给谁处理。",
    stack: "FastAPI · Redis · Agent Routing",
    icon: "›_",
    route: "/products/yunxia-agent",
    repository: "yunxia-agent",
  },
];

export const dynamic = "force-dynamic";

export default function Home() {
  const latestPosts = getAllPosts().slice(0, 3);

  return (
    <main className="lab-surface lab-home">
      <LabNav active="home" />

      <section className="lab-hero" aria-labelledby="intro-heading">
        <div className="lab-width lab-hero-grid">
          <div>
            <p className="lab-kicker">RAG / AGENTS / DATA SYSTEMS</p>
            <h1 id="intro-heading">AI随想录</h1>
            <p className="lab-hero-copy">
              仍未可知AI未来会将我们引向何方，<br />
              但现在不妨先借助它大干一场。
            </p>
            <div className="lab-actions">
              <Link className="lab-button lab-primary" href="/products/rag-agent">试用 RAG 工作台</Link>
              <Link className="lab-button" href="#projects">浏览三个项目</Link>
            </div>
          </div>
          <HomeShowcase />
        </div>
      </section>

      <section className="lab-width lab-home-section" id="projects" aria-labelledby="projects-heading">
        <div className="lab-section-heading">
          <div><h2 id="projects-heading">实验项目</h2><p>三个工作台，各自演示一个完整任务。</p></div>
          <Link className="lab-text-link" href="#notes">看工程笔记</Link>
        </div>
        <div className="lab-project-grid">
          {projects.map((project) => (
            <article key={project.route} className="lab-project-card lab-panel" data-lab-reveal>
              <h3><span aria-hidden="true">{project.icon}</span>{project.title}</h3>
              <p>{project.description}</p>
              <div className="lab-project-stack">{project.stack}</div>
              <div className="lab-project-links">
                <Link className="lab-text-link" href={project.route}>打开工作台</Link>
                {project.detail ? <Link href={project.detail}>项目详情</Link> : null}
                <a href={`${github}/${project.repository}`}>GitHub</a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="lab-notes" id="notes" aria-labelledby="notes-heading">
        <div className="lab-width lab-home-section">
          <div className="lab-section-heading">
            <div><h2 id="notes-heading">工程笔记</h2><p>记录项目里的实现和取舍。</p></div>
            <Link className="lab-text-link" href="/blog">全部笔记</Link>
          </div>
          <div className="lab-note-list">
            {latestPosts.map((post) => (
              <details key={post.slug} className="lab-note" data-lab-reveal>
                <summary>
                  <time dateTime={post.date}>{post.date}</time>
                  <strong>{post.title}</strong>
                  <span aria-hidden="true" />
                </summary>
                <div>
                  <p>{post.description}</p>
                  <Link className="lab-text-link" href={`/blog/${post.slug}`}>阅读全文</Link>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer id="about" className="lab-footer">
        <div className="lab-width">
          <span>曾见云霞满天 · AI Lab</span>
          <a className="lab-text-link" href={github}>GitHub</a>
        </div>
      </footer>
    </main>
  );
}
