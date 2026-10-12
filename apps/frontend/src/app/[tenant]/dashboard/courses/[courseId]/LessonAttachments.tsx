"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import axios from "axios";

interface Attachment {
  id: string;
  title: string;
  fileUrl: string;
}

export default function LessonAttachments({ lessonId, hasProtectedAccess = false }: { lessonId: string; hasProtectedAccess?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetchInteractions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const fetchInteractions = async () => {
    try {
      const res = await api.get(`/lessons/${lessonId}/interactions`);
      setAttachments(res.data.attachments || []);
    } catch (err) {
      console.error("Failed to load attachments", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase();
    const typeMapping: Record<string, string> = {
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
    const fileType = file.type || (ext && typeMapping[ext]) || "application/pdf";

    setUploading(true);
    try {
      // 1. Get presigned URL
      const { data } = await api.post("/uploads/presigned-attachment-url", {
        lessonId,
        fileName: file.name,
        fileType,
        fileSize: file.size,
      });

      // 2. Upload file to S3
      await axios.put(data.uploadUrl, file, {
        headers: { "Content-Type": fileType },
      });

      // 3. Save to database
      const res = await api.post(`/lessons/${lessonId}/attachments`, {
        title: file.name,
        fileUrl: data.key,
      });

      setAttachments((prev) => [...prev, res.data.attachment]);
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل رفع الملف. تأكد من أنه بصيغة PDF/Word/Excel وأقل من 50 ميجابايت.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirmId || hasProtectedAccess) return;
    setError(null);
    try {
      await api.delete(`/lessons/attachments/${deleteConfirmId}`);
      setAttachments((prev) => prev.filter((a) => a.id !== deleteConfirmId));
      setDeleteConfirmId(null);
    } catch (error: any) {
      setError(error.response?.data?.error || "تعذر حذف المرفق. حقوق الطلاب محفوظة.");
      setDeleteConfirmId(null);
    }
  };

  if (loading) return null;

  const getFileIcon = (title: string) => {
    const ext = title.split(".").pop()?.toLowerCase();
    if (ext === "pdf") {
      return (
        <span className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center text-[10px] font-black shrink-0 border border-rose-500/20">
          PDF
        </span>
      );
    }
    if (ext === "doc" || ext === "docx") {
      return (
        <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center text-[10px] font-black shrink-0 border border-blue-500/20">
          DOC
        </span>
      );
    }
    if (ext === "xls" || ext === "xlsx") {
      return (
        <span className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-[10px] font-black shrink-0 border border-emerald-500/20">
          XLS
        </span>
      );
    }
    return (
      <span className="w-7 h-7 rounded-lg bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center text-[10px] font-black shrink-0 border border-primary-500/20">
        FILE
      </span>
    );
  };

  return (
    <div className="w-full bg-surface/60 rounded-2xl p-4 border border-border-ui/80 space-y-3">
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {hasProtectedAccess && <p className="text-xs text-muted">حقوق الطلاب تمنع حذف المرفقات الحالية. يمكنك إضافة مرفقات جديدة.</p>}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg>
          </div>
          <span className="text-xs font-black text-foreground">مرفقات الدرس وملخصاته</span>
          <span className="text-[10px] font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-full border border-border-ui">
            {attachments.length}
          </span>
        </div>

        <label className={`text-xs font-black px-3 py-1.5 rounded-xl border transition-colors flex items-center gap-1.5 ${uploading ? 'bg-primary-100 dark:bg-primary-950/40 text-primary-400 border-primary-200 dark:border-primary-800 cursor-not-allowed' : 'bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-600 text-primary-700 dark:text-primary-300 hover:text-white border-primary-200 dark:border-primary-500/20 cursor-pointer shadow-2xs'}`}>
          {uploading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
              <span>جاري الرفع...</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
              <span>إضافة مرفق</span>
            </>
          )}
          <input 
            type="file" 
            accept=".pdf,.doc,.docx,.xls,.xlsx" 
            className="hidden" 
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>
      </div>

      {attachments.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {attachments.map((file) => (
            <div key={file.id} className="flex items-center justify-between gap-2.5 bg-background border border-border-ui px-3 py-2 rounded-xl text-xs font-bold text-foreground group hover:border-primary-300 transition-all shadow-xs">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {getFileIcon(file.title)}
                <a 
                  href={file.fileUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="truncate text-xs font-bold hover:text-primary-600 dark:hover:text-primary-400 transition-colors" 
                  dir="ltr" 
                  title={file.title}
                >
                  {file.title}
                </a>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={file.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-muted hover:text-primary-600 rounded-lg hover:bg-surface-hover transition-colors"
                  title="تحميل / فتح"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                </a>
                <button
                  type="button"
                  aria-label="حذف المرفق"
                  onClick={() => hasProtectedAccess ? setError("حقوق الطلاب تمنع حذف المرفق المشترى. يمكنك إضافة مرفقات جديدة.") : setDeleteConfirmId(file.id)}
                  className="p-1.5 text-muted hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                  title="حذف المرفق"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-3 text-center border border-dashed border-border-ui/60 rounded-xl bg-background/40">
          <p className="text-[11px] text-muted font-medium">لا توجد ملفات مرفقة (PDF / Word / Excel) بهذا الدرس حتى الآن.</p>
        </div>
      )}

      {/* Custom Confirm Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="حذف المرفق"
        message="هل أنت متأكد من حذف هذا المرفق التعليمي؟"
        confirmText="نعم، احذف المرفق"
        cancelText="تراجع"
        variant="danger"
        onConfirm={executeDelete}
        onClose={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
