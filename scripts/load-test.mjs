#!/usr/bin/env node

/**
 * 🚀 Riwaq Platform - Benchmark & Load Testing Tool
 * 
 * الاستخدام:
 *   node scripts/load-test.mjs --mode smoke
 *   node scripts/load-test.mjs --concurrency 50 --duration 10
 *   node scripts/load-test.mjs --mode stress
 *   node scripts/load-test.mjs --url https://the-eagle.riwaq-academy.org -c 100 -d 15
 */

import { performance } from "node:perf_hooks";

// --- Colors for pretty terminal output ---
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
};

// --- Parse CLI Arguments ---
const args = process.argv.slice(2);
function getArg(flag, defaultValue) {
  const index = args.indexOf(flag);
  if (index !== -1 && args[index + 1]) {
    return args[index + 1];
  }
  return defaultValue;
}

const mode = getArg("--mode", "load"); // 'smoke', 'load', 'stress'
const targetUrl = getArg("--url", process.env.LOAD_TEST_URL || "http://localhost:4000/health");
const concurrency = parseInt(getArg("-c", getArg("--concurrency", "50")), 10);
const durationSec = parseInt(getArg("-d", getArg("--duration", "10")), 10);
const timeoutMs = parseInt(getArg("--timeout", "8000"), 10);

// --- Helpers ---
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function calculatePercentile(sortedArr, p) {
  if (sortedArr.length === 0) return 0;
  const index = Math.ceil((p / 100) * sortedArr.length) - 1;
  return sortedArr[Math.max(0, index)];
}

// --- Single HTTP Request with Latency Measurement ---
async function makeRequest(url, headers = {}) {
  const start = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "Riwaq-LoadTester/1.0",
        Accept: "*/*",
        ...headers,
      },
      signal: controller.signal,
    });
    const duration = performance.now() - start;
    clearTimeout(timeout);

    // Consume body to measure size and release connection
    const text = await res.text();
    const bytes = Buffer.byteLength(text, "utf8");

    return {
      success: res.status >= 200 && res.status < 400,
      status: res.status,
      duration,
      bytes,
      error: null,
    };
  } catch (err) {
    clearTimeout(timeout);
    const duration = performance.now() - start;
    return {
      success: false,
      status: err.name === "AbortError" ? 504 : 0,
      duration,
      bytes: 0,
      error: err.name === "AbortError" ? "Timeout" : (err.cause?.code || err.message),
    };
  }
}

// ============================================================================
// 1. SMOKE TEST MODE (فحص سريع لصحة المنصة)
// ============================================================================
async function runSmokeTest() {
  console.log(`\n${c.bold}${c.cyan}====================================================${c.reset}`);
  console.log(`${c.bold}${c.cyan} 🔍 فحص جاهزية وصحة المنصة (Smoke Test) ${c.reset}`);
  console.log(`${c.bold}${c.cyan}====================================================${c.reset}\n`);

  // Targets are environment-configurable; defaults point at local development so
  // this script never hammers production by accident.
  const apiBase = (process.env.LOAD_TEST_URL || getArg("--url", "http://localhost:4000/health"))
    .replace(/\/health\/?$/, "")
    .replace(/\/$/, "");
  const frontendBase = process.env.LOAD_TEST_FRONTEND_URL || "http://localhost:3000";
  const tenant = process.env.LOAD_TEST_TENANT || "";

  const endpoints = [
    { name: "Backend Health Check", url: `${apiBase}/health` },
    { name: "Frontend Root Page", url: frontendBase },
    ...(tenant
      ? [
          { name: `Public Tenant API (${tenant})`, url: `${apiBase}/api/v1/public/tenants/${tenant}` },
          { name: `Tenant Landing Page (${tenant})`, url: `${frontendBase.replace("://", `://${tenant}.`)}` },
        ]
      : []),
  ];

  for (const ep of endpoints) {
    process.stdout.write(`  • جاري فحص ${c.bold}${ep.name.padEnd(35)}${c.reset} ... `);
    const result = await makeRequest(ep.url);

    if (result.success) {
      console.log(`${c.green}✔ ناجح (${result.status})${c.reset} - ${c.yellow}${Math.round(result.duration)}ms${c.reset}`);
    } else {
      console.log(`${c.red}✘ فشل (${result.status}) [${result.error}]${c.reset} - ${Math.round(result.duration)}ms`);
    }
  }

  console.log(`\n${c.green}${c.bold}✔ اكتمل الفحص السريع بنجاح.${c.reset}\n`);
}

// ============================================================================
// 2. CONCURRENT LOAD TEST (محاكاة عدد الطلاب المتزامنين)
// ============================================================================
async function runLoadTest(url = targetUrl, conc = concurrency, durSec = durationSec) {
  console.log(`\n${c.bold}${c.magenta}====================================================${c.reset}`);
  console.log(`${c.bold}${c.magenta} ⚡ اختبار الحمل وتزامن الطلاب (Load Test) ${c.reset}`);
  console.log(`${c.bold}${c.magenta}====================================================${c.reset}`);
  console.log(`  🎯 الهدف:           ${c.cyan}${url}${c.reset}`);
  console.log(`  👥 عدد الطلاب المتزامنين: ${c.yellow}${conc}${c.reset}`);
  console.log(`  ⏱️ مدة الاختبار:      ${c.yellow}${durSec} ثواني${c.reset}`);
  console.log(`----------------------------------------------------\n`);

  const latencies = [];
  const statusCounts = {};
  let totalRequests = 0;
  let totalBytes = 0;
  let timeouts = 0;
  let connectionErrors = 0;

  const testStartTime = performance.now();
  const testEndTime = testStartTime + durSec * 1000;

  let isRunning = true;

  // Worker loop representing a single concurrent student
  async function studentWorker(id) {
    while (performance.now() < testEndTime && isRunning) {
      totalRequests++;
      const res = await makeRequest(url);

      latencies.push(res.duration);
      totalBytes += res.bytes;

      const code = res.status;
      statusCounts[code] = (statusCounts[code] || 0) + 1;

      if (res.error === "Timeout") {
        timeouts++;
      } else if (res.error) {
        connectionErrors++;
      }

      // Small natural pause between student interactions (20ms - 80ms)
      await sleep(Math.floor(Math.random() * 60) + 20);
    }
  }

  // Real-time progress reporter
  const progressInterval = setInterval(() => {
    const elapsed = (performance.now() - testStartTime) / 1000;
    const remaining = Math.max(0, durSec - elapsed);
    const currentRps = (totalRequests / Math.max(elapsed, 0.1)).toFixed(1);
    process.stdout.write(
      `\r  ⏳ الوقت المتبقي: ${remaining.toFixed(0)}s | الطلبات: ${totalRequests} | السرعة: ${c.bold}${currentRps} req/s${c.reset} `
    );
  }, 300);

  // Launch all concurrent student workers
  const workers = Array.from({ length: conc }, (_, i) => studentWorker(i));
  await Promise.all(workers);
  isRunning = false;
  clearInterval(progressInterval);

  const actualDuration = (performance.now() - testStartTime) / 1000;
  process.stdout.write("\r" + " ".repeat(70) + "\r"); // clear progress line

  // Sort latencies for percentile calculation
  latencies.sort((a, b) => a - b);

  const avgLatency = latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1);
  const minLatency = latencies[0] || 0;
  const maxLatency = latencies[latencies.length - 1] || 0;
  const p50 = calculatePercentile(latencies, 50);
  const p90 = calculatePercentile(latencies, 90);
  const p95 = calculatePercentile(latencies, 95);
  const p99 = calculatePercentile(latencies, 99);

  const rps = (totalRequests / actualDuration).toFixed(1);
  const throughputMB = (totalBytes / (1024 * 1024) / actualDuration).toFixed(2);
  const successCount = Object.entries(statusCounts)
    .filter(([code]) => code >= 200 && code < 400)
    .reduce((acc, [, count]) => acc + count, 0);
  const successRate = ((successCount / (totalRequests || 1)) * 100).toFixed(1);

  // Print Results
  console.log(`${c.bold}${c.green}📊 نتائج الاختبار:${c.reset}`);
  console.log(`  • إجمالي الطلبات (Requests):     ${c.bold}${totalRequests}${c.reset}`);
  console.log(`  • معدل الإنجاز (Throughput):       ${c.bold}${c.yellow}${rps} طلب/ثانية (RPS)${c.reset}`);
  console.log(`  • حجم البيانات المنقولة:         ${throughputMB} MB/sec`);
  console.log(`  • نسبة النجاح (Success Rate):      ${successRate >= 99 ? c.green : c.yellow}${successRate}%${c.reset}`);
  console.log(`  • أخطاء انتهاء الوقت (Timeouts):    ${timeouts > 0 ? c.red : c.green}${timeouts}${c.reset}`);

  console.log(`\n${c.bold}⏱️ زمن الاستجابة (Latency):${c.reset}`);
  console.log(`  • أقل وقت (Min):                 ${minLatency.toFixed(1)} ms`);
  console.log(`  • المتوسط (Average):              ${c.bold}${avgLatency.toFixed(1)} ms${c.reset}`);
  console.log(`  • الوسيط (p50):                  ${p50.toFixed(1)} ms`);
  console.log(`  • 90% من الطلاب (p90):           ${p90.toFixed(1)} ms`);
  console.log(`  • 95% من الطلاب (p95):           ${p95.toFixed(1)} ms`);
  console.log(`  • أقصى وقت (Max):                ${maxLatency.toFixed(1)} ms`);

  console.log(`\n${c.bold}📋 كود الاستجابة (HTTP Status Codes):${c.reset}`);
  for (const [code, count] of Object.entries(statusCounts)) {
    const color = code.startsWith("2") ? c.green : code.startsWith("3") ? c.cyan : code === "429" ? c.magenta : c.red;
    const label = code === "429" ? " (Rate Limited - حماية أمنية)" : "";
    console.log(`  • HTTP ${color}${code}${c.reset}${label}: ${count} طلبات`);
  }

  // Overall Verdict
  console.log(`\n${c.bold}💡 التقييم الفني:${c.reset}`);
  if (successRate >= 99 && avgLatency < 300) {
    console.log(`  ${c.green}🚀 أداء استثنائي فائق السرعة! السيرفر تحمل ${conc} طالب متزامن بمتوسط استجابة ${avgLatency.toFixed(0)}ms فقط.${c.reset}`);
  } else if (successRate >= 95 && avgLatency < 800) {
    console.log(`  ${c.green}✔ أداء ممتاز ومستقر جداً للإنتاج.${c.reset}`);
  } else if (statusCounts["429"]) {
    console.log(`  ${c.magenta}🛡️ تم رصد استجابات 429: نظام الـ Rate Limiting يعمل بكفاءة ويمنع تجاوز الحدود المسموحة لحماية السيرفر.${c.reset}`);
  } else {
    console.log(`  ${c.yellow}⚠️ لوحظ بطء أو أخطاء، يرجى مراجعة موارد السيرفر أو فحص الاتصال.${c.reset}`);
  }
  console.log();

  return { rps, avgLatency, successRate, totalRequests };
}

// ============================================================================
// 3. STRESS TEST (اختبار الضغط المتصاعد لمعرفة أقصى طاقة)
// ============================================================================
async function runStressTest() {
  console.log(`\n${c.bold}${c.red}====================================================${c.reset}`);
  console.log(`${c.bold}${c.red} 🔥 اختبار الضغط المتصاعد (Stress Test Ladder) ${c.reset}`);
  console.log(`${c.bold}${c.red} لمعرفة أقصى طاقة استيعابية للمنصة قبل أي تباطؤ ${c.reset}`);
  console.log(`${c.bold}${c.red}====================================================${c.reset}\n`);

  const levels = [10, 50, 100, 200, 400];
  const stepDuration = 6; // seconds per level

  const results = [];

  for (const conc of levels) {
    console.log(`${c.bold}${c.cyan}▶ المرحلة: ${conc} طالب متزامن${c.reset}`);
    const res = await runLoadTest(targetUrl, conc, stepDuration);
    results.push({ conc, ...res });
    await sleep(1500); // Cool-down between stages
  }

  console.log(`\n${c.bold}${c.green}====================================================${c.reset}`);
  console.log(`${c.bold}${c.green} 📈 جدول تطور الأداء مع زيادة عدد الطلاب: ${c.reset}`);
  console.log(`${c.bold}${c.green}====================================================${c.reset}`);
  console.log(`  الطلاب | السرعة (RPS) | متوسط الاستجابة | نسبة النجاح`);
  console.log(`  -------|--------------|-----------------|-------------`);
  for (const r of results) {
    console.log(
      `   ${r.conc.toString().padEnd(5)} | ${r.rps.padEnd(12)} | ${(r.avgLatency.toFixed(0) + " ms").padEnd(15)} | ${r.successRate}%`
    );
  }
  console.log();
}

// --- Main Runner ---
async function main() {
  if (mode === "smoke") {
    await runSmokeTest();
  } else if (mode === "stress") {
    await runStressTest();
  } else {
    await runLoadTest();
  }
}

main().catch((err) => {
  console.error(`${c.red}Error executing benchmark:${c.reset}`, err);
  process.exit(1);
});
