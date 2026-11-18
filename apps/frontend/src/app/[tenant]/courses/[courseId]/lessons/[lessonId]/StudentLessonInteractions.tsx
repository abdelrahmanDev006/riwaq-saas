"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import StudentQuizView from "./StudentQuizView";
import {
  BookOpen,
  FileText,
  Heart,
  MessageSquare,
  Paperclip,
  Reply,
  Send,
  Sparkles,
} from "lucide-react";

interface StudentLessonInteractionsProps {
  lessonId: string;
  lessonDescription?: string;
  onQuizSubmitted?: (result: any) => void;
}

export default function StudentLessonInteractions({
  lessonId,
  lessonDescription,
  onQuizSubmitted,
}: StudentLessonInteractionsProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "quiz" | "attachments" | "comments">("overview");
  const [comments, setComments] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [likesCount, setLikesCount] = useState(0);
  const [userLiked, setUserLiked] = useState(false);
  const [loading, setLoading] = useState(true);

  const [newComment, setNewComment] = useState("");
  const [replyContent, setReplyContent] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  useEffect(() => {
    fetchInteractions();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (tabParam === "quiz" || tabParam === "comments" || tabParam === "attachments" || tabParam === "overview") {
        setActiveTab(tabParam);
        if (tabParam === "quiz") {
          setTimeout(() => {
            const el = document.getElementById("lesson-quiz-section");
            if (el) {
              el.scrollIntoView({ behavior: "smooth" });
            }
          }, 200);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  const fetchInteractions = async () => {
    try {
      const res = await api.get(`/lessons/${lessonId}/interactions`);
      setComments(res.data.comments || []);
      setAttachments(res.data.attachments || []);
      setLikesCount(res.data.likesCount || 0);
      setUserLiked(res.data.hasLiked ?? res.data.userLiked ?? false);
    } catch (err) {
      console.error("Failed to load interactions", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleLike = async () => {
    try {
      setUserLiked(!userLiked);
      setLikesCount((prev) => (userLiked ? prev - 1 : prev + 1));
      await api.post(`/lessons/${lessonId}/like`);
    } catch {
      setUserLiked(userLiked);
      setLikesCount((prev) => (userLiked ? prev + 1 : prev - 1));
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    try {
      await api.post(`/lessons/${lessonId}/comments`, { content: newComment });
      setNewComment("");
      fetchInteractions();
    } catch {
      alert("فشل إضافة التعليق");
    }
  };

  const handleReply = async (parentId: string) => {
    if (!replyContent.trim()) return;
    try {
      await api.post(`/lessons/${lessonId}/comments`, { content: replyContent, parentId });
      setReplyContent("");
      setReplyingTo(null);
      fetchInteractions();
    } catch {
      alert("فشل إضافة الرد");
    }
  };

  if (loading) {
    return (
      <div className="mt-8 text-center text-muted font-bold animate-pulse p-8 bg-surface border border-border-ui rounded-xl">
        جاري تحميل محتوى وتفاعلات الدرس...
      </div>
    );
  }

  return (
    <div id="lesson-quiz-section" className="w-full max-w-5xl mx-auto mt-6 space-y-6 pb-20 font-sans" dir="rtl">
      {/* ===== MODERN TABS NAVIGATION BAR ===== */}
      <div className="flex items-center gap-2 p-1.5 bg-surface border border-border-ui rounded-2xl shadow-xs overflow-x-auto custom-scrollbar">
        <button
          onClick={() => setActiveTab("overview")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold transition-colors shrink-0 min-h-[44px] ${
            activeTab === "overview"
              ? "bg-primary-600 text-white shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>نظرة عامة والوصف</span>
        </button>

        <button
          id="tab-button-quiz"
          onClick={() => setActiveTab("quiz")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold transition-colors shrink-0 min-h-[44px] ${
            activeTab === "quiz"
              ? "bg-primary-600 text-white shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <Sparkles className="w-4 h-4 text-primary-500" />
          <span>اختبار الدرس (Quiz)</span>
        </button>

        {attachments.length > 0 && (
          <button
            onClick={() => setActiveTab("attachments")}
            className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold transition-colors shrink-0 min-h-[44px] ${
              activeTab === "attachments"
                ? "bg-primary-600 text-white shadow-xs"
                : "text-muted hover:text-foreground hover:bg-surface-hover"
            }`}
          >
            <Paperclip className="w-4 h-4" />
            <span>المرفقات ({attachments.length})</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab("comments")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold transition-colors shrink-0 min-h-[44px] ${
            activeTab === "comments"
              ? "bg-primary-600 text-white shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>النقاشات والأسئلة ({comments.length})</span>
        </button>
      </div>

      {/* ===== TAB CONTENT: OVERVIEW ===== */}
      {activeTab === "overview" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Lesson Description & Actions */}
          <div className="bg-surface p-6 md:p-8 border border-border-ui rounded-xl flex flex-col md:flex-row gap-6 justify-between items-start">
            <div className="flex-1 space-y-3">
              <h3 className="text-xl font-bold text-foreground">وصف ومحتوى الدرس</h3>
              {lessonDescription ? (
                <p className="text-foreground/90 leading-relaxed font-medium whitespace-pre-wrap text-sm">
                  {lessonDescription}
                </p>
              ) : (
                <p className="text-muted/70 italic text-sm font-medium">لم يقم المعلم بإضافة وصف نصي لهذا الدرس.</p>
              )}
            </div>

            <div className="flex flex-col gap-3 shrink-0">
              <button
                onClick={toggleLike}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-colors min-h-[44px] ${
                  userLiked
                    ? "bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500/20"
                    : "bg-surface hover:bg-surface-hover text-muted hover:text-foreground border border-border-ui"
                }`}
              >
                <Heart className={`w-4 h-4 ${userLiked ? "fill-current" : ""}`} />
                <span>إعجاب بالدرس ({likesCount})</span>
              </button>
            </div>
          </div>

          {/* Dedicated Quiz Trigger Banner */}
          <StudentQuizView lessonId={lessonId} onQuizSubmitted={onQuizSubmitted} />
        </div>
      )}

      {/* ===== TAB CONTENT: QUIZ ===== */}
      {activeTab === "quiz" && (
        <div className="animate-in fade-in duration-200">
          <StudentQuizView lessonId={lessonId} onQuizSubmitted={onQuizSubmitted} />
        </div>
      )}

      {/* ===== TAB CONTENT: ATTACHMENTS ===== */}
      {activeTab === "attachments" && (
        <div className="bg-surface p-6 md:p-8 border border-border-ui rounded-xl space-y-4 animate-in fade-in duration-200">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Paperclip className="w-5 h-5 text-primary-500" />
            <span>المرفقات والملفات الخاصة بالدرس</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
            {attachments.map((file) => (
              <a
                key={file.id}
                href={file.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 p-4 bg-surface border border-border-ui rounded-xl hover:border-primary-500 transition-colors group min-h-[44px]"
              >
                <div className="w-10 h-10 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 rounded-lg flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <span className="font-bold text-sm text-foreground truncate" dir="ltr">
                  {file.title}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* ===== TAB CONTENT: COMMENTS ===== */}
      {activeTab === "comments" && (
        <div className="bg-surface p-6 md:p-8 border border-border-ui rounded-xl space-y-6 animate-in fade-in duration-200">
          <h3 className="text-lg font-black text-foreground">النقاشات والأسئلة ({comments.length})</h3>

          {/* Add Comment Input */}
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-500/10 text-primary-600 font-black flex items-center justify-center shrink-0">
              ؟
            </div>
            <div className="flex-1 space-y-2">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="هل لديك استفسار أو سؤال حول هذا الدرس؟ اكتبه هنا..."
                rows={3}
                className="w-full bg-surface border border-border-ui rounded-2xl p-4 text-sm font-medium text-foreground focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all resize-none shadow-xs"
              />
              <button
                onClick={handleAddComment}
                disabled={!newComment.trim()}
                className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-black rounded-xl text-xs transition-colors flex items-center gap-2 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال التعليق</span>
              </button>
            </div>
          </div>

          {/* Comments List */}
          <div className="space-y-4 pt-4 border-t border-border-ui">
            {comments.length === 0 ? (
              <p className="text-center py-8 text-xs font-bold text-muted">لا توجد أسئلة أو تعليقات بعد. كن أول من يسأل!</p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="bg-surface border border-border-ui p-5 rounded-2xl space-y-3.5 shadow-xs">
                  <div>
                    <h5 className="font-bold text-sm text-foreground flex items-center gap-2">
                      <span>
                        {comment.user.firstName} {comment.user.lastName}
                      </span>
                      {comment.user.role === "INSTRUCTOR" && (
                        <span className="bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 px-2 py-0.5 rounded-md text-[10px] font-black">
                          المعلم
                        </span>
                      )}
                    </h5>
                    <p className="text-sm text-foreground/90 font-medium whitespace-pre-wrap leading-relaxed mt-1.5">
                      {comment.content}
                    </p>
                  </div>

                  {/* Replies */}
                  {comment.replies && comment.replies.length > 0 && (
                    <div className="ms-6 md:ms-10 space-y-2.5 pt-2 border-r-2 border-primary-500/20 pr-4">
                      {comment.replies.map((reply: any) => (
                        <div key={reply.id} className="bg-surface-hover/50 border border-border-ui p-3.5 rounded-xl">
                          <h6 className="font-bold text-xs text-foreground flex items-center gap-2">
                            <span>
                              {reply.user.firstName} {reply.user.lastName}
                            </span>
                            {reply.user.role === "INSTRUCTOR" && (
                              <span className="bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 px-1.5 py-0.5 rounded text-[9px] font-black">
                                المعلم
                              </span>
                            )}
                          </h6>
                          <p className="text-xs text-foreground/80 mt-1">{reply.content}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Reply Input */}
                  {replyingTo === comment.id ? (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        placeholder="اكتب ردك هنا..."
                        className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2 text-xs font-medium focus:outline-none focus:border-primary-500"
                        autoFocus
                      />
                      <button
                        onClick={() => handleReply(comment.id)}
                        className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-xl text-xs font-black transition-colors"
                      >
                        إرسال
                      </button>
                      <button
                        onClick={() => {
                          setReplyingTo(null);
                          setReplyContent("");
                        }}
                        className="bg-surface-hover text-muted px-4 py-2 rounded-xl text-xs font-bold transition-colors"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setReplyingTo(comment.id)}
                      className="text-primary-600 text-xs font-bold hover:underline flex items-center gap-1"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      <span>رد</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
