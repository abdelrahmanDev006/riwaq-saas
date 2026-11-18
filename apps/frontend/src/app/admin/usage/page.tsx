"use client";

import { useEffect, useMemo, useState } from "react";
import api from "@/lib/api";
import { useAdminRole } from "@/lib/adminIdentity";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  HardDrive,
  ArrowDownToLine,
  Activity,
  BarChart2,
  Search,
  X,
  Calendar,
  SlidersHorizontal,
  Info,
  Database,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  Server,
} from "lucide-react";

type AcademyUsage = {
  id: string;
  name: string;
  subdomain: string;
  plan: string;
  status: string;
  storage: {
    bytes: string | null;
    objectCount: number | null;
    measuredAt: string | null;
    attemptedAt: string | null;
    complete: boolean;
    error: string | null;
  };
  downloads: {
    bytes: string | null;
    requests: number | null;
    unknownByteRequests: number | null;
    firstReceivedAt: string | null;
    lastReceivedAt: string | null;
    complete: boolean;
  };
};

type UsageResponse = {
  tenants: AcademyUsage[];
  nextCursor: string | null;
  downloadConfigured: boolean;
  ingestionHealth: {
    rejectedDeliveries: string;
    lastRejectedAt: string | null;
    lastRejectionReason: string | null;
  };
};

function formatBytes(val: string | number | bigint | null | undefined): string {
  if (val === null || val === undefined) return "غير متاح";
  let num: number;
  if (typeof val === "bigint") {
    num = Number(val);
  } else if (typeof val === "string") {
    num = Number(val);
  } else {
    num = val;
  }
  if (isNaN(num) || num === 0) return "0 بايت";
  if (num < 1024) return `${num} بايت`;
  const kb = num / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  if (gb < 1024) return `${gb.toFixed(2)} GB`;
  const tb = gb / 1024;
  return `${tb.toFixed(2)} TB`;
}

function formatDate(val: string | null | undefined): string {
  if (!val) return "لم يُقَس بعد";
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return "غير متاح";
    return d.toLocaleDateString("ar-EG", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return val;
  }
}

// Plan storage quotas for visual gauge
const PLAN_LIMITS_BYTES: Record<string, { bytes: number; formatted: string }> = {
  ULTRA: { bytes: 50 * 1024 * 1024 * 1024, formatted: "50 GB" },
  PRO: { bytes: 25 * 1024 * 1024 * 1024, formatted: "25 GB" },
  TRIAL: { bytes: 10 * 1024 * 1024 * 1024, formatted: "10 GB" },
  FREE: { bytes: 2 * 1024 * 1024 * 1024, formatted: "2 GB" },
};

export default function AdminUsagePage() {
  const role = useAdminRole();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [cursor, setCursor] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Toolbar state
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState<"ALL" | "ULTRA" | "PRO" | "TRIAL" | "FREE">("ALL");
  const [sort, setSort] = useState<"storage_desc" | "download_desc" | "name">("storage_desc");
  const [showTechInfo, setShowTechInfo] = useState(false);

  useEffect(() => {
    if (role !== "OWNER" && role !== "FINANCE") return;
    const abort = new AbortController();
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const result = await api.get<UsageResponse>("/admin/usage", {
          params: { month, ...(cursor ? { cursor } : {}) },
          signal: abort.signal,
        });
        if (!abort.signal.aborted) {
          setData(result.data);
        }
      } catch {
        if (!abort.signal.aborted) {
          setData(null);
          setError("تعذّر تحميل بيانات الاستهلاك. يرجى التحقق من الاتصال والمحاولة مجددًا.");
        }
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => abort.abort();
  }, [role, month, cursor, refresh]);

  // Aggregate Platform KPIs
  const kpis = useMemo(() => {
    if (!data?.tenants || data.tenants.length === 0) {
      return {
        totalStorageBytes: BigInt(0),
        totalStorageFormatted: "0 GB",
        totalObjects: 0,
        totalDownloadBytes: BigInt(0),
        totalDownloadFormatted: "0 GB",
        totalRequests: 0,
        topAcademyName: "لا يوجد",
        topAcademyShare: 0,
        rejectedCount: BigInt(0),
        isHealthy: true,
      };
    }

    let totalStorage = BigInt(0);
    let totalObjects = 0;
    let totalDownloads = BigInt(0);
    let totalRequests = 0;
    let maxStorage = BigInt(0);
    let topAcademyName = "لا يوجد";

    for (const t of data.tenants) {
      const sBytes = t.storage.bytes ? BigInt(t.storage.bytes) : BigInt(0);
      const dBytes = t.downloads.bytes ? BigInt(t.downloads.bytes) : BigInt(0);
      totalStorage += sBytes;
      totalObjects += t.storage.objectCount || 0;
      totalDownloads += dBytes;
      totalRequests += t.downloads.requests || 0;

      if (sBytes > maxStorage) {
        maxStorage = sBytes;
        topAcademyName = t.name;
      }
    }

    const topAcademyShare =
      totalStorage > BigInt(0)
        ? Math.round((Number(maxStorage) / Number(totalStorage)) * 100)
        : 0;

    const rejectedCount = data.ingestionHealth?.rejectedDeliveries
      ? BigInt(data.ingestionHealth.rejectedDeliveries)
      : BigInt(0);

    const isHealthy = data.downloadConfigured && rejectedCount === BigInt(0);

    return {
      totalStorageBytes: totalStorage,
      totalStorageFormatted: formatBytes(totalStorage),
      totalObjects,
      totalDownloadBytes: totalDownloads,
      totalDownloadFormatted: formatBytes(totalDownloads),
      totalRequests,
      topAcademyName,
      topAcademyShare,
      rejectedCount,
      isHealthy,
    };
  }, [data]);

  // Filtered & Sorted Academies
  const filteredAcademies = useMemo(() => {
    if (!data?.tenants) return [];

    return data.tenants
      .filter((a) => {
        if (planFilter !== "ALL" && a.plan !== planFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return a.name.toLowerCase().includes(q) || a.subdomain.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === "storage_desc") {
          const aBytes = a.storage.bytes ? BigInt(a.storage.bytes) : BigInt(0);
          const bBytes = b.storage.bytes ? BigInt(b.storage.bytes) : BigInt(0);
          return aBytes > bBytes ? -1 : aBytes < bBytes ? 1 : 0;
        }
        if (sort === "download_desc") {
          const aBytes = a.downloads.bytes ? BigInt(a.downloads.bytes) : BigInt(0);
          const bBytes = b.downloads.bytes ? BigInt(b.downloads.bytes) : BigInt(0);
          return aBytes > bBytes ? -1 : aBytes < bBytes ? 1 : 0;
        }
        return a.name.localeCompare(b.name, "ar");
      });
  }, [data, planFilter, search, sort]);

  if (role !== "OWNER" && role !== "FINANCE") {
    return (
      <div className="p-8 text-center" dir="rtl">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-black text-foreground">غير مصرح بالدخول</h2>
        <p className="text-sm text-muted mt-1">هذا القسم متاح فقط لحسابات المالك (OWNER) والإدارة المالية (FINANCE).</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          title="استهلاك الأكاديميات"
          description="قياسات فعلية حية للبنية التحتية ومساحات التخزين وسعة الترافيك لكل أكاديمية."
        />
        <button
          type="button"
          onClick={() => setShowTechInfo(!showTechInfo)}
          className="flex items-center gap-1.5 text-xs font-bold text-primary-600 hover:text-primary-700 bg-primary-50 dark:bg-primary-950/40 px-3 py-1.5 rounded-lg border border-primary-200 dark:border-primary-800 transition-colors cursor-pointer"
        >
          <Info className="w-4 h-4" />
          <span>{showTechInfo ? "إخفاء التفاصيل الفنية" : "شرح آلية القياس الهندسي"}</span>
        </button>
      </div>

      {/* Collapsible Tech Architecture Note */}
      {showTechInfo && (
        <div className="rounded-xl border border-primary-500/20 bg-primary-500/5 p-4 space-y-2 text-xs text-muted leading-relaxed">
          <div className="flex items-center gap-2 text-primary-700 dark:text-primary-300 font-bold">
            <Database className="w-4 h-4" />
            <span>آلية القياس الفني لموارد السيرفر (MinIO / S3 Object Storage)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-xs">
            <p>
              <strong className="text-foreground">التخزين:</strong> يتم مسح الحجم الفعلي للملفات الحالية عبر مجلد كل أكاديمية (ListObjectsV2) ويشمل المرفوعات المكتملة والمحاضرات المؤرشفة، مستثنياً النسخ القديمة وأجزاء الرفع المؤقتة.
            </p>
            <p>
              <strong className="text-foreground">التنزيل والباندويث:</strong> تتبع بايتات استجابات GetObject الناجحة المنقولة عبر MinIO للشهر المختار حسب توقيت UTC مع استبعاد كاش المتصفحات والـ CDN.
            </p>
          </div>
        </div>
      )}

      {/* 1. TOP GLOBAL KPIS (الملخص التنفيذي للبنية التحتية) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: Total Storage */}
        <div className="p-4 rounded-xl border border-border-ui bg-surface space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي التخزين الفعلي</span>
            <div className="w-8 h-8 rounded-lg bg-primary-500/10 text-primary-600 flex items-center justify-center">
              <HardDrive className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <p className="text-2xl font-black text-foreground font-mono">
              {loading ? "..." : kpis.totalStorageFormatted}
            </p>
            <p className="text-xs text-muted flex items-center gap-1">
              <span>موزعة على</span>
              <strong className="text-foreground font-mono">{kpis.totalObjects.toLocaleString("ar-EG")}</strong>
              <span>ملف ومحاضرة</span>
            </p>
          </div>
        </div>

        {/* KPI 2: Total Bandwidth */}
        <div className="p-4 rounded-xl border border-border-ui bg-surface space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">ترافيك التنزيل الشهري</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <ArrowDownToLine className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <p className="text-2xl font-black text-foreground font-mono">
              {loading ? "..." : kpis.totalDownloadFormatted}
            </p>
            <p className="text-xs text-muted flex items-center gap-1">
              <strong className="text-foreground font-mono">{kpis.totalRequests.toLocaleString("ar-EG")}</strong>
              <span>طلب مشاهدة وتنزيل</span>
            </p>
          </div>
        </div>

        {/* KPI 3: Ingestion Health */}
        <div className="p-4 rounded-xl border border-border-ui bg-surface space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">صحة المزوّد وربط MinIO</span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                kpis.isHealthy ? "bg-violet-500/10 text-violet-600" : "bg-amber-500/10 text-amber-600"
              }`}
            >
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  kpis.isHealthy ? "bg-emerald-500" : "bg-amber-500 animate-pulse"
                }`}
              />
              <p className="text-lg font-black text-foreground">
                {kpis.isHealthy ? "100% مستقر" : "تنبيه في الربط"}
              </p>
            </div>
            <p className="text-xs text-muted">
              {Number(kpis.rejectedCount) === 0
                ? "0 محاولات تسليم مرفوضة"
                : `${kpis.rejectedCount.toString()} محاولة تسليم مرفوضة`}
            </p>
          </div>
        </div>

        {/* KPI 4: Top Consumer */}
        <div className="p-4 rounded-xl border border-border-ui bg-surface space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">الأعلى استهلاكاً للسيرفر</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <BarChart2 className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-black text-foreground truncate">{kpis.topAcademyName}</p>
            <p className="text-xs text-amber-600 dark:text-amber-400 font-bold">
              {kpis.topAcademyShare > 0 ? `تشغل ${kpis.topAcademyShare}% من حجم السيرفر` : "لا يوجد استهلاك مرصود"}
            </p>
          </div>
        </div>
      </div>

      {/* 2. TOOLBAR: SEARCH, FILTERS, MONTH, SORT */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3 rounded-xl border border-border-ui text-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الأكاديمية أو الدومين..."
              className="w-full h-9 ps-8 pe-3 rounded-lg bg-surface-hover/50 border border-border-ui text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Plan Filter Pills */}
          <div className="flex items-center gap-1 bg-surface-hover/40 p-1 rounded-lg border border-border-ui/60">
            {(["ALL", "ULTRA", "PRO", "TRIAL", "FREE"] as const).map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => setPlanFilter(plan)}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                  planFilter === plan
                    ? "bg-primary-600 text-white shadow-2xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {plan === "ALL" ? "الكل" : plan}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-surface-hover/40 px-2.5 py-1 rounded-lg border border-border-ui/60 text-xs">
            <Calendar className="w-3.5 h-3.5 text-muted" />
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setCursor(null);
              }}
              className="bg-transparent border-0 text-foreground font-mono font-bold text-xs focus:outline-none cursor-pointer"
              dir="ltr"
            />
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-1 text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-muted" />
            <select
              value={sort}
              onChange={(e: any) => setSort(e.target.value)}
              className="h-8 px-2 rounded-lg bg-surface-hover/50 border border-border-ui text-xs text-foreground focus:outline-none font-bold"
            >
              <option value="storage_desc">الأعلى تخزيناً ⬇️</option>
              <option value="download_desc">الأعلى ترافيكاً ⬇️</option>
              <option value="name">الاسم أبجدياً</option>
            </select>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            disabled={loading}
            onClick={() => setRefresh((v) => v + 1)}
            title="تحديث البيانات"
            className="h-8 px-2.5 rounded-lg border border-border-ui bg-surface hover:bg-surface-hover text-muted hover:text-foreground transition-colors flex items-center gap-1 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-primary-600" : ""}`} />
            <span className="hidden sm:inline font-bold">تحديث</span>
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && !data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-5 rounded-2xl border border-border-ui bg-surface space-y-4 animate-pulse">
              <div className="flex justify-between items-center pb-3 border-b border-border-ui/50">
                <div className="h-5 w-40 bg-surface-hover rounded" />
                <div className="h-4 w-16 bg-surface-hover rounded" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="h-20 bg-surface-hover/60 rounded-xl" />
                <div className="h-20 bg-surface-hover/60 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="p-6 rounded-2xl border border-danger-500/20 bg-danger-500/5 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-danger-600 mx-auto" />
          <p className="text-sm font-bold text-danger-600">{error}</p>
          <button
            type="button"
            onClick={() => setRefresh((v) => v + 1)}
            className="px-4 py-2 rounded-xl bg-danger-600 text-white text-xs font-bold shadow-xs hover:bg-danger-700 transition-colors"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* MinIO Configuration Warning */}
      {!loading && data && !data.downloadConfigured && (
        <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex items-center gap-3 text-xs text-amber-700 dark:text-amber-400">
          <Server className="w-5 h-5 shrink-0" />
          <span>
            تنبيه: ربط أحداث MinIO غير مفعّل حاليًا في بيئة التشغيل. يتم عرض القراءات والمسوحات السابقة المحفوظة فقط.
          </span>
        </div>
      )}

      {/* Ingestion Warning (if any rejected deliveries) */}
      {!loading && data && Number(data.ingestionHealth.rejectedDeliveries) > 0 && (
        <div className="p-4 rounded-xl border border-danger-500/20 bg-danger-500/5 flex items-center justify-between text-xs text-danger-700 dark:text-danger-400">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              هناك {Number(data.ingestionHealth.rejectedDeliveries).toLocaleString("ar-EG")} محاولة تسليم مرفوضة من طابور الأحداث.
              {data.ingestionHealth.lastRejectedAt && ` (آخر رفض: ${formatDate(data.ingestionHealth.lastRejectedAt)})`}
            </span>
          </div>
          {data.ingestionHealth.lastRejectionReason && (
            <span className="font-mono text-[11px] bg-danger-500/10 px-2 py-0.5 rounded">
              {data.ingestionHealth.lastRejectionReason}
            </span>
          )}
        </div>
      )}

      {/* 3. MODEL 1: SMART BENTO CARDS GRID */}
      {!loading && data && (
        <div className="space-y-4">
          {filteredAcademies.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-border-ui bg-surface space-y-2">
              <Database className="w-8 h-8 text-muted mx-auto" />
              <p className="font-black text-foreground">لا توجد أكاديميات مطابقة للبحث أو الفلتر المختار.</p>
              <p className="text-xs text-muted">جرب تعديل كلمة البحث أو تغيير فلتر الخطة.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAcademies.map((academy) => {
                const sBytesNum = academy.storage.bytes ? Number(academy.storage.bytes) : 0;

                const planLimit = PLAN_LIMITS_BYTES[academy.plan] || PLAN_LIMITS_BYTES.PRO;
                const storagePercent = Math.min(100, Math.round((sBytesNum / planLimit.bytes) * 100));

                return (
                  <div
                    key={academy.id}
                    className="p-5 rounded-2xl border border-border-ui bg-surface hover:border-primary-500/50 hover:shadow-md transition-all space-y-4"
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-border-ui/50 pb-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-black text-sm text-foreground truncate">{academy.name}</h3>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                              academy.plan === "ULTRA"
                                ? "bg-primary-500/10 text-primary-600 border-primary-500/20"
                                : academy.plan === "PRO"
                                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                : academy.plan === "TRIAL"
                                ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                : "bg-surface-hover text-muted border-border-ui"
                            }`}
                          >
                            {academy.plan}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted font-mono" dir="ltr">
                          {academy.subdomain}.riwaq-academy.org
                        </p>
                      </div>

                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 flex items-center gap-1 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{academy.status}</span>
                      </span>
                    </div>

                    {/* Gauges Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      {/* Storage Gauge */}
                      <div className="p-3 rounded-xl bg-surface-hover/30 border border-border-ui/50 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-muted flex items-center gap-1 text-[11px]">
                            <HardDrive className="w-3.5 h-3.5 text-primary-600" />
                            <span>المساحة المستهلكة</span>
                          </span>
                          <span className="font-black text-foreground font-mono text-xs">
                            {formatBytes(academy.storage.bytes)}
                          </span>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-border-ui/60 overflow-hidden">
                          <div
                            className="h-full bg-primary-600 rounded-full transition-all duration-500"
                            style={{ width: `${storagePercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted font-mono">
                          <span>
                            {storagePercent}% من السعة ({planLimit.formatted})
                          </span>
                          <span>{academy.storage.objectCount ?? 0} ملف</span>
                        </div>
                        {academy.storage.error && (
                          <p className="text-[10px] text-amber-600 pt-0.5">
                            {academy.storage.error === "NOT_SCANNED" ? "لم يبدأ المسح بعد" : "مسح جزئي"}
                          </p>
                        )}
                      </div>

                      {/* Bandwidth Gauge */}
                      <div className="p-3 rounded-xl bg-surface-hover/30 border border-border-ui/50 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-muted flex items-center gap-1 text-[11px]">
                            <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-600" />
                            <span>ترافيك التنزيل</span>
                          </span>
                          <span className="font-black text-foreground font-mono text-xs">
                            {formatBytes(academy.downloads.bytes)}
                          </span>
                        </div>
                        {/* Progress Bar */}
                        <div className="w-full h-2 rounded-full bg-border-ui/60 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(((academy.downloads.requests || 0) / 2000) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted font-mono">
                          <span>{(academy.downloads.requests || 0).toLocaleString("ar-EG")} طلب في الشهر</span>
                          <span className="text-emerald-600 font-bold">
                            {academy.downloads.complete ? "مكتمل" : "نشط"}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="flex items-center justify-between text-[11px] text-muted pt-2 border-t border-border-ui/40">
                      <span className="flex items-center gap-1">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            academy.storage.complete ? "bg-emerald-500" : "bg-amber-500"
                          }`}
                        />
                        <span>آخر مسح: {formatDate(academy.storage.measuredAt)}</span>
                      </span>
                      <a
                        href={`https://${academy.subdomain}.riwaq-academy.org`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-primary-600 flex items-center gap-1 font-bold transition-colors"
                      >
                        <span>زيارة الأكاديمية</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination Toolbar */}
          {(data.nextCursor || cursor) && (
            <div className="flex items-center justify-center gap-3 pt-4">
              {cursor && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setCursor(null)}
                  className="px-4 py-2 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-xs font-bold transition-colors disabled:opacity-50"
                >
                  العودة للصفحة الأولى
                </button>
              )}
              {data.nextCursor && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setCursor(data.nextCursor)}
                  className="px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold hover:bg-primary-700 transition-colors shadow-xs disabled:opacity-50"
                >
                  الأكاديميات التالية
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
