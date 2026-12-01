import Link from "next/link";

const links = [
  { id: "home", label: "实验项目", href: "/#projects" },
  { id: "rag", label: "知识库", href: "/products/rag-agent" },
  { id: "factory", label: "数据工厂", href: "/products/multi-agent-data-factory" },
  { id: "yunxia", label: "云霞 Agent", href: "/products/yunxia-agent" },
] as const;

export default function LabNav({ active }: { active?: (typeof links)[number]["id"] }) {
  return (
    <header className="lab-nav">
      <div className="lab-width">
        <Link className="lab-brand" href="/">
          <span aria-hidden="true">云</span>
          <span>曾见云霞满天<small>AI LAB</small></span>
        </Link>
        <nav aria-label="主导航">
          {links.map(({ id, label, href }) => (
            <Link key={id} href={href} aria-current={active === id ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
