import ProjectDetail from "../ProjectDetail";

export const metadata = { title: "多 Agent 数据工厂 · 曾见云霞满天 AI Lab" };

export default function MultiAgentDataFactoryProjectPage() {
  return (
    <ProjectDetail title="多 Agent 数据工厂" version="v1.8" repository="multi-agent-data-factory" workbench="/products/multi-agent-data-factory"
      heading={<>多 Agent<br />数据工厂</>}
      description="给两位角色同一个难题，看他们怎样把话说清楚。生成的对话还要经过审核、去重和筛选，才值得放进下一版训练集。"
      workflow="一段对话怎样成为训练样本"
      steps={[
        ["选场景和角色", "从代码评审、客服投诉、技术面试中选一个场景。角色带着各自的背景和以往经验进入对话。"],
        ["逐轮生成与审核", "LangGraph 每轮决定由谁发言、何时收尾。评分器从多个维度给出判断，审核时可以对照原话查看薄弱点。"],
        ["筛选并固化版本", "检查相似样本，按场景、分数和通过状态筛选。把选中的数据存成版本，再导出 JSONL。"],
      ]}
      sample={<>
        <figcaption>样本示例 · 代码评审</figcaption>
        <dl>
          <div><dt>评审者</dt><dd>如果请求超时，重试一次会重复扣款吗？</dd></div>
          <div><dt>开发者</dt><dd>有这个可能。我会复用同一笔订单的幂等键，再补一个超时重试的测试。</dd></div>
        </dl>
        <p className="project-review"><strong className="lab-warm">审核笔记</strong>　回答点出了重复扣款的条件，也给出了可检验的改法。</p>
      </>}
    >
      <details open><summary>下一轮由哪个 Agent 发言？</summary>
        <p>每个角色是一个独立的图节点。条件路由根据本轮结果选择下一个角色，或提前结束。Persona 池记录使用次数、历史评分和记忆，供后续生成参考。</p>
      </details>
      <details><summary>样本质量怎么判断？</summary>
        <p>规则评分或 LLM-as-a-Judge 生成评语。质量报告保留多位评审的投票、各维度诊断和改进建议。内容哈希、相似度与重复样本标记帮助审核者判断哪些对话值得保留。</p>
      </details>
      <details><summary>批量任务和数据集怎么衔接？</summary>
        <p>FastAPI 接收批量任务，生成的对话存入 SQLite。可以跟踪任务进度，检查产出的样本，随后把筛选结果保存为版本。DeepSeek 调用失败时，生成流程可以回退到本地模拟对话。</p>
        <ul className="mt-2"><li><code>POST /api/jobs</code></li><li><code>POST /api/datasets/versions</code></li><li><code>GET /api/datasets/export.jsonl</code></li></ul>
      </details>
      <details><summary>接下来想验证什么？</summary>
        <p>同一份场景素材换一组角色设定，会增加新观点，还是只换了措辞？下一步想把角色生成和提示模板管理放在一起比较。</p>
      </details>
    </ProjectDetail>
  );
}
