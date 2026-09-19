"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import { createPortal } from "react-dom";

export default function LessonCommentsModal({ lessonId, lessonTitle, onClose }: { lessonId: string, lessonTitle: string, onClose: () => void }) {
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyContent, setReplyContent] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetchComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const fetchComments = async () => {
    try {
      const res = await api.get(`/lessons/${lessonId}/interactions`);
      setComments(res.data.comments || []);
    } catch (err) {
      console.error("Failed to load comments", err);
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async (parentId: string) => {
    if (!replyContent.trim()) return;
    try {
      await api.post(`/lessons/${lessonId}/comments`, { content: replyContent, parentId });
      setReplyContent("");
      setReplyingTo(null);
      fetchComments(); // refresh
    } catch {
      alert("فشل إضافة الرد");
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await api.delete(`/lessons/comments/${deleteConfirmId}`);
      setDeleteConfirmId(null);
      fetchComments();
    } catch (error) {
      console.error("Failed to delete comment", error);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-secondary-950/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 animate-in fade-in">
      <div className="bg-surface border border-border-ui rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-border-ui p-6">
          <h3 className="text-xl font-black text-foreground">
            نقاشات درس: <span className="text-primary-600">{lessonTitle}</span>
          </h3>
          <button 
            onClick={onClose}
            className="w-10 h-10 bg-surface-hover rounded-full flex items-center justify-center text-muted hover:text-foreground transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-background">
          {loading ? (
            <div className="text-center text-muted font-bold">جاري التحميل...</div>
          ) : comments.length === 0 ? (
            <div className="text-center text-muted font-bold py-10">لا توجد تعليقات أو أسئلة على هذا الدرس حتى الآن.</div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="bg-surface border border-border-ui p-5 rounded-2xl shadow-sm space-y-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <h5 className="font-bold text-foreground">{comment.user.firstName} {comment.user.lastName}</h5>
                    <p className="text-xs text-muted mb-2">{(comment.user.role === "STUDENT") ? "طالب" : "معلم"}</p>
                    <p className="text-sm text-foreground/90 font-medium whitespace-pre-wrap leading-relaxed">{comment.content}</p>
                  </div>
                  <button onClick={() => setDeleteConfirmId(comment.id)} className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 bg-rose-500/10 border border-rose-500/20 px-3 py-1.5 rounded-xl transition-colors text-xs font-bold">حذف</button>
                </div>

                {/* Replies */}
                {comment.replies && comment.replies.length > 0 && (
                  <div className="ms-8 md:ms-12 space-y-3 mt-4 border-r-2 border-primary-200 dark:border-primary-800 pr-4">
                    {comment.replies.map((reply: any) => (
                      <div key={reply.id} className="bg-background border border-border-ui p-4 rounded-xl flex justify-between gap-4">
                        <div>
                          <h6 className="font-bold text-xs text-foreground">{reply.user.firstName} {reply.user.lastName} <span className="text-primary-700 dark:text-primary-300 px-2 py-0.5 bg-primary-50 dark:bg-primary-500/15 border border-primary-200 dark:border-primary-500/20 rounded-full text-[10px]">رد</span></h6>
                          <p className="text-sm text-foreground/80 mt-1">{reply.content}</p>
                        </div>
                        <button onClick={() => setDeleteConfirmId(reply.id)} className="text-rose-600 dark:text-rose-400 hover:text-rose-700 text-xs font-bold">حذف</button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply Input */}
                {replyingTo === comment.id ? (
                  <div className="mt-4 flex gap-2">
                    <input 
                      type="text" 
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder="اكتب ردك هنا..."
                      className="flex-1 bg-background border border-border-ui rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-primary-500"
                      autoFocus
                    />
                    <button onClick={() => handleReply(comment.id)} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors">إرسال</button>
                    <button onClick={() => { setReplyingTo(null); setReplyContent(""); }} className="bg-surface-hover hover:bg-border-ui/40 text-muted hover:text-foreground border border-border-ui px-4 py-2 rounded-xl text-sm font-bold transition-colors shadow-2xs">إلغاء</button>
                  </div>
                ) : (
                  <button onClick={() => setReplyingTo(comment.id)} className="text-primary-600 dark:text-primary-400 text-sm font-bold hover:underline mt-2 flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path></svg>
                    إضافة رد
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
      {/* Custom Confirm Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmId}
        title="حذف التعليق"
        message="هل أنت متأكد من حذف هذا التعليق والردود المتعلقة به؟"
        confirmText="نعم، احذف التعليق"
        cancelText="تراجع"
        variant="danger"
        onConfirm={executeDelete}
        onClose={() => setDeleteConfirmId(null)}
      />
    </div>,
    document.body
  );
}
