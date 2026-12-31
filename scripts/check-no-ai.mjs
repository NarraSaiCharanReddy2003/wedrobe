// Proves the "no AI inside" rule: fails if any AI SDK or AI key appears in the project.
//   npm run check:no-ai
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
const banned = [/^openai$/, /^@anthropic-ai\//, /^ai$/, /^@ai-sdk\//, /langchain/, /^@google\/generative-ai$/, /^@google\/genai$/, /^cohere/, /^@mistralai\//, /^groq-sdk$/, /^replicate$/, /^@huggingface\//, /^ollama$/];
const badDeps = deps.filter((d) => banned.some((b) => b.test(d)));

const keyPatterns = [/OPENAI_API_KEY/, /ANTHROPIC_API_KEY/, /GEMINI_API_KEY/, /GOOGLE_GENERATIVE_AI/, /sk-ant-[a-z0-9]/i, /sk-proj-[a-z0-9]/i, /api\.openai\.com/, /api\.anthropic\.com/];
const hits = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (["node_modules", ".next", ".git"].includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|js|mjs|cjs|json|env.*)$/.test(name) && !p.endsWith("check-no-ai.mjs") && name !== "package-lock.json") {
      const text = readFileSync(p, "utf8");
      for (const k of keyPatterns) if (k.test(text)) hits.push(`${p}: ${k}`);
    }
  }
}
walk(".");

if (badDeps.length || hits.length) {
  console.error("✖ AI found inside the app:");
  badDeps.forEach((d) => console.error("  dependency:", d));
  hits.forEach((h) => console.error("  ", h));
  process.exit(1);
}
console.log(`✔ No AI inside: ${deps.length} dependencies checked, no AI SDKs, no AI keys or AI API URLs in the code.`);
