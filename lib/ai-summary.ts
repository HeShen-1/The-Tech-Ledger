import type { Signal } from "./types.ts";

const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY;
/**
 * 模型 id 由账号可用列表决定（deepseek-flash / deepseek-v4-pro）。
 * 允许用 DEEPSEEK_MODEL 覆盖，免得下次改名又要改代码。
 */
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL ?? "deepseek-flash";
/**
 * 推理型模型会先用 token 产出 reasoning_content，1200 根本不够：
 * content 会是空串且 finish_reason=length。实测 8192 才稳定。
 */
const MAX_TOKENS = Number(process.env.DEEPSEEK_MAX_TOKENS ?? 8192);

/** 传给 AI 社论的日报条目引用（url 为站内阅读页路径） */
export interface NewsRef {
  title: string;
  url: string;
  sourceLabel: string;
  summary?: string;
}

function buildPrompt(signals: Signal[], period: string, news?: NewsRef[]): string {
  const topItems = signals
    .slice(0, 15)
    .map(
      (s, i) =>
        `${i + 1}. [${s.source.toUpperCase()}] ${s.title} — ${s.scoreLabel} — ${
          s.category
        } — ${s.url}${s.summary ? ` — ${s.summary.slice(0, 150)}` : ""}`,
    )
    .join("\n");

  const newsItems = (news ?? [])
    .map(
      (it, i) =>
        `${i + 1}. [NEWS] ${it.title} — ${it.sourceLabel}${
          it.summary ? ` — ${it.summary.slice(0, 150)}` : ""
        } — ${it.url}`,
    )
    .join("\n");

  return `You are the editor-in-chief of "The Tech Ledger", a digital newspaper covering technology trends. Write a ${period} editorial report based on the following trending signals${
    news && news.length > 0 ? " and the curated industry news digest" : ""
  }. Write in the style of a newspaper editorial — authoritative, concise, insightful. Include: a lead paragraph highlighting the top story, source-by-source analysis, dominant categories, and a brief outlook. Keep it under 500 words. Do not use bullet points. Write in flowing prose.

Linking rule: whenever you mention a specific trending signal or news item, turn its title into a markdown link using EXACTLY the URL listed for that item — trending signals link to their source URL, news items link to their on-site reading page. Link each mentioned item at most once. Never invent or alter URLs.

TRENDING SIGNALS:
${topItems}${
    news && news.length > 0
      ? `\n\nCURATED NEWS DIGEST (industry news of the day, titles link to the given on-site paths):\n${newsItems}`
      : ""
  }`;
}

export async function generateAiSummary(
  signals: Signal[],
  period: string = "daily",
  news?: NewsRef[],
): Promise<string | null> {
  if (!DEEPSEEK_KEY) {
    console.warn("[ai-summary] DEEPSEEK_API_KEY not set");
    return null;
  }

  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DEEPSEEK_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          {
            role: "system",
            content:
              "You are a newspaper editor writing concise, insightful technology reports.",
          },
          { role: "user", content: buildPrompt(signals, period, news) },
        ],
        max_tokens: MAX_TOKENS,
        temperature: 0.7,
      }),
    });
    if (!res.ok) {
      console.error("[ai-summary] DeepSeek API failed:", res.status);
      return null;
    }
    const data = await res.json();
    const choice = data?.choices?.[0];
    const content: string | undefined = choice?.message?.content;
    if (!content || !content.trim()) {
      // 推理型模型会先烧 reasoning_content；预算不足时 content 是空串
      console.warn(
        `[ai-summary] empty content (finish_reason=${choice?.finish_reason ?? "unknown"})`,
      );
      return null;
    }
    return content;
  } catch (error) {
    console.error("[ai-summary] Failed:", error);
    return null;
  }
}

function buildSummaryPrompt(existingSummaries: string[], period: string): string {
  const items = existingSummaries
    .map((s, i) => `${i + 1}. ${s}`)
    .join("\n\n");

  return `You are the editor-in-chief of "The Tech Ledger". Below are ${period} AI-generated report summaries. Synthesize them into a single cohesive ${period} editorial report. Highlight the most important trends, cross-cutting themes, and notable developments. Write in the style of a newspaper editorial — authoritative, concise, insightful. Keep it under 600 words. Do not use bullet points. Write in flowing prose.

EXISTING SUMMARIES:
${items}`;
}

export async function generateAiSummaryFromSummaries(
  existingSummaries: string[],
  period: string = "weekly",
): Promise<string | null> {
  if (!DEEPSEEK_KEY) {
    console.warn("[ai-summary] DEEPSEEK_API_KEY not set");
    return null;
  }

  try {
    const res = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DEEPSEEK_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: [
          {
            role: "system",
            content: "You are a newspaper editor writing concise, insightful technology reports that synthesize multiple summaries.",
          },
          { role: "user", content: buildSummaryPrompt(existingSummaries, period) },
        ],
        max_tokens: MAX_TOKENS,
        temperature: 0.7,
      }),
    });
    if (!res.ok) {
      console.error("[ai-summary] DeepSeek API failed:", res.status);
      return null;
    }
    const data = await res.json();
    const choice = data?.choices?.[0];
    const content: string | undefined = choice?.message?.content;
    if (!content || !content.trim()) {
      // 推理型模型会先烧 reasoning_content；预算不足时 content 是空串
      console.warn(
        `[ai-summary] empty content (finish_reason=${choice?.finish_reason ?? "unknown"})`,
      );
      return null;
    }
    return content;
  } catch (error) {
    console.error("[ai-summary] Failed:", error);
    return null;
  }
}
