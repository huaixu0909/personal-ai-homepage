import type { ReactNode } from "react";
import Link from "next/link";
import LabNav from "../components/LabNav";
import "./projects.css";

type ProjectProps = {
  title: string;
  heading?: ReactNode;
  version: string;
  description: string;
  workbench: string;
  repository: string;
  sample: ReactNode;
  workflow: string;
  steps: [string, string][];
  children: ReactNode;
};

export default function ProjectDetail({
  title, heading, version, description, workbench, repository, sample, workflow, steps, children,
}: ProjectProps) {
  return (
    <main className="lab-surface project-sheet">
      <LabNav />
      <div className="lab-width">
        <nav className="project-path" aria-label="面包屑">
          <Link href="/#projects">实验项目</Link><span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <header className="project-intro">
          <div>
            <p className="lab-kicker">{repository} · {version}</p>
            <h1>{heading ?? title}</h1>
            <p className="project-lead">{description}</p>
            <div className="lab-actions">
              <Link className="lab-button lab-primary" href={workbench}>打开工作台 <span aria-hidden="true">↗</span></Link>
              <a className="lab-button" href={`https://github.com/huaixu0909/${repository}`}>查看源码</a>
            </div>
          </div>
          <figure className="project-sample">{sample}</figure>
        </header>
        <section className="project-section">
          <h2>{workflow}</h2>
          <ol className="project-steps">
            {steps.map(([name, detail]) => (
              <li key={name}><h3>{name}</h3><p>{detail}</p></li>
            ))}
          </ol>
        </section>
        <section className="project-section project-notes">
          <h2>工程手记</h2>
          <div>{children}</div>
        </section>
      </div>
    </main>
  );
}
