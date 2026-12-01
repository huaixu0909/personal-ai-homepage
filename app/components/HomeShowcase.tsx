"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const tabs = ["知识库问答", "数据工厂", "云霞 Agent"] as const;

export default function HomeShowcase() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = document.querySelectorAll<HTMLElement>("[data-lab-reveal]");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("lab-awaiting-reveal");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });

    for (const item of items) {
      if (item.getBoundingClientRect().top >= window.innerHeight) {
        item.classList.add("lab-awaiting-reveal");
        observer.observe(item);
      }
    }

    return () => {
      observer.disconnect();
      items.forEach((item) => item.classList.remove("lab-awaiting-reveal"));
    };
  }, []);

  return (
    <section className="lab-showcase lab-panel" aria-label="项目示例">
      <div className="lab-showcase-tabs" role="tablist" aria-label="选择项目示例">
        {tabs.map((title, index) => (
          <button
            key={title}
            ref={(element) => { tabRefs.current[index] = element; }}
            type="button"
            role="tab"
            id={`showcase-tab-${index}`}
            aria-controls={`showcase-panel-${index}`}
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={(event) => {
              let next;
              if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
              else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = tabs.length - 1;
              else return;
              event.preventDefault();
              setActive(next);
              tabRefs.current[next]?.focus();
            }}
          >
            {title}
          </button>
        ))}
      </div>

      <div className="lab-showcase-panel" role="tabpanel" id="showcase-panel-0" aria-labelledby="showcase-tab-0" tabIndex={0} hidden={active !== 0}>
        <div className="lab-showcase-body">
          <h2>答案里的数字从哪来？</h2>
          <p className="lab-example-question">收到商品后，多久可以申请退货？</p>
          <p>符合条件的商品，可在签收次日起 <strong>7 个自然日</strong>内申请退货。</p>
          <details>
            <summary>查看示例原文</summary>
            <blockquote>自商品签收次日起计算，可在 7 个自然日内提交退货申请。</blockquote>
          </details>
        </div>
        <div className="lab-showcase-footer"><span>预置示例 · 退换货政策.md</span><Link href="/products/rag-agent">打开知识库</Link></div>
      </div>

      <div className="lab-showcase-panel" role="tabpanel" id="showcase-panel-1" aria-labelledby="showcase-tab-1" tabIndex={0} hidden={active !== 1}>
        <div className="lab-showcase-body">
          <h2>一段对话怎样变成可审阅的样本？</h2>
          <p className="lab-example-question">审查列表接口里的逐条数据库查询。</p>
          <ul className="lab-mini-flow">
            <li><strong>开发者</strong><span>说明查询关联项的原因</span></li>
            <li><strong>审查者</strong><span>发现 N+1 查询，建议批量读取</span></li>
            <li><strong>质检</strong><span>检查风险和建议能否对应</span></li>
          </ul>
        </div>
        <div className="lab-showcase-footer"><span>预置示例 · 代码审查</span><Link href="/products/multi-agent-data-factory">试试代码审查</Link></div>
      </div>

      <div className="lab-showcase-panel" role="tabpanel" id="showcase-panel-2" aria-labelledby="showcase-tab-2" tabIndex={0} hidden={active !== 2}>
        <div className="lab-showcase-body">
          <h2>一条客服消息会交给谁？</h2>
          <p className="lab-example-question">为什么我的订单被重复扣款？</p>
          <ul className="lab-mini-flow">
            <li><strong>识别意图</strong><span>账单问题</span></li>
            <li><strong>处理对象</strong><span>账单 Agent</span></li>
            <li><strong>回复重点</strong><span>核对预授权和实际入账状态</span></li>
          </ul>
        </div>
        <div className="lab-showcase-footer"><span>预置示例 · 重复扣款</span><Link href="/products/yunxia-agent#service-examples">试试账单场景</Link></div>
      </div>
    </section>
  );
}
