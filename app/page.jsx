"use client";

import { useEffect, useState } from "react";

const TARGET_ORIGIN = "https://news.riverkits.com";

export default function SunsetNoticePage() {
  const [target, setTarget] = useState(`${TARGET_ORIGIN}/`);
  const [seconds, setSeconds] = useState(5);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const path = window.location.pathname || "/";
    const nextUrl = `${TARGET_ORIGIN}${path}${window.location.search}${window.location.hash}`;
    setTarget(nextUrl);
  }, []);

  useEffect(() => {
    if (paused) return;
    if (seconds <= 0) {
      window.location.replace(target);
      return;
    }
    const timer = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [paused, seconds, target]);

  return (
    <main className="card">
      <div className="masthead">
        <span className="brand">THE TECH LEDGER</span>
        <span className="badge">Notice · 停运公告</span>
      </div>

      <p className="eyebrow">Service Migration</p>
      <h1>本站在 Vercel 已停止运营</h1>
      <p>
        <strong>The Tech Ledger</strong> 已全面迁移至全新域名与基础设施，当前 Vercel
        地址不再更新内容。请移步至新地址继续访问，并更新你的浏览器书签或 RSS 订阅链接：
      </p>

      <a className="url-box" href={target}>
        {target}
      </a>

      <div className="actions">
        <a className="btn-primary" href={target}>
          立即前往新地址 &rarr;
        </a>
        {!paused && (
          <button
            className="btn-secondary"
            type="button"
            onClick={() => setPaused(true)}
          >
            暂停自动跳转
          </button>
        )}
      </div>

      <p className="countdown">
        {paused
          ? "已暂停自动跳转，请点击上方按钮手动访问新站点。"
          : `将在 ${seconds} 秒后自动为你跳转至新站点…`}
      </p>

      <p className="en">
        This Vercel deployment has been retired. The Tech Ledger now lives at{" "}
        <strong>https://news.riverkits.com</strong>. Please update your bookmarks and RSS
        feeds.
      </p>
    </main>
  );
}
