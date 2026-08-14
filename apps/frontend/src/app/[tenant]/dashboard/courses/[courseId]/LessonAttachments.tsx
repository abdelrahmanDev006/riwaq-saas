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

export default function LessonAttachments({ lessonId }: { lessonId: string }) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetchInteractions();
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

    setUploading(true);
    try {
      // 1. Get presigned URL
      const { data } = await api.post("/uploads/presigned-attachment-url", {
        lessonId,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });

      // 2. Upload file to S3
      await axios.put(data.uploadUrl, file, {
        headers: { "Content-Type": file.type },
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
    if (!deleteConfirmId) return;
    try {
      await api.delete(`/lessons/attachments/${deleteConfirmId}`);
      setAttachments((prev) => prev.filter((a) => a.id !== deleteConfirmId));
      setDeleteConfirmId(null);
    } catch (error) {
      console.error("Failed to delete attachment", error);
    }
  };

  if (loading) return null;

  return (
    <div className="mt-4 border-t border-border-ui pt-4 w-full">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-bold text-muted flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg>
          المرفقات
        </h4>
        <label className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1 ${uploading ? 'bg-bprimary-100 text-bprimary-400 border-bprimary-200 cursor-not-allowed' : 'bg-bprimary-50 text-bprimary-700 hover:bg-bprimary-600 border-bprimary-200 hover:text-white cursor-pointer shadow-sm'}`}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
          {uploading ? "جاري الرفع..." : "إضافة ملف"}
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
        <div className="flex flex-wrap gap-2">
          {attachments.map((file) => (
            <div key={file.id} className="flex items-center gap-2 bg-surface border border-border-ui px-3 py-2 rounded-xl text-xs font-bold text-foreground group">
              <a href={file.fileUrl} target="_blank" rel="noopener noreferrer" className="truncate max-w-[150px] hover:text-primary-600 dark:hover:text-primary-400 transition-colors" dir="ltr" title="فتح المرفق">{file.title}</a>
              <button
                onClick={() => setDeleteConfirmId(file.id)}
                className="text-xs font-medium text-rose-500 hover:text-rose-600 hover:underline transition-colors"
              >
                حذف
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted/60 font-medium">لا توجد ملفات مرفقة بهذا الدرس.</p>
      )}
      {/* Custom Confirm Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="حذف المرفق ⚠️"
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
