import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // `next dev` が AGENTS.md へアップグレード指示を追記し、`next dev`/`next build` が
    // エージェント向けの通知で処理を中断する機能を無効にする。脆弱性は `npm audit` で確認する。
    agentUpgrade: false,
  },
};

export default nextConfig;
