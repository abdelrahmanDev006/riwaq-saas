"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import StudentQuizView from "./StudentQuizView";

export default function StudentLessonInteractions({ lessonId, lessonDescription }: { lessonId: string, lessonDescription?: string }) {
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
      setLikesCount(prev => userLiked ? prev - 1 : prev + 1);
      await api.post(`/lessons/${lessonId}/like`);
    } catch (error) {
      // revert
      setUserLiked(userLiked);
      setLikesCount(prev => userLiked ? prev + 1 : prev - 1);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    try {
      await api.post(`/lessons/${lessonId}/comments`, { content: newComment });
      setNewComment("");
      fetchInteractions();
    } catch (error) {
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
    } catch (error) {
      alert("فشل إضافة الرد");
    }
  };

  if (loading) {
    return <div className="mt-8 text-center text-muted font-bold animate-pulse">جاري تحميل التفاعلات...</div>;
  }

  return (
    <div className="w-full max-w-5xl mx-auto mt-8 space-y-8 pb-20">
      {/* Interactive Lesson Quiz */}
      <StudentQuizView lessonId={lessonId} />

      {/* Lesson Description & Actions */}
      <div className="glass-panel p-6 md:p-8 border border-border-ui rounded-[2.5rem] shadow-sm flex flex-col md:flex-row gap-6 justify-between items-start">
        <div className="flex-1">
          <h3 className="text-xl font-black text-foreground mb-3">وصف الدرس</h3>
          {lessonDescription ? (
            <p className="text-foreground/90 leading-relaxed font-medium whitespace-pre-wrap text-sm">{lessonDescription}</p>
          ) : (
            <p className="text-muted/60 italic text-sm font-medium">لم يقم المعلم بإضافة وصف لهذا الدرس.</p>
          )}
        </div>
        
        <div className="flex flex-col gap-3 shrink-0">
          <button 
            onClick={toggleLike}
            className={`flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all shadow-sm ${userLiked ? 'bg-danger-500/10 text-danger-500 border border-danger-500/20 hover:bg-danger-500/20' : 'bg-surface hover:bg-surface-hover text-muted hover:text-foreground border border-border-ui'}`}
          >
            <svg className={`w-5 h-5 ${userLiked ? 'fill-current' : 'fill-none'}`} stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
            <span>إعجاب ({likesCount})</span>
          </button>
        </div>
      </div>

      {/* Attachments Section */}
      {attachments.length > 0 && (
        <div className="glass-panel p-6 md:p-8 border border-border-ui rounded-[2.5rem] shadow-sm">
          <h3 className="text-lg font-black text-foreground mb-4 flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg>
            المرفقات والملفات
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {attachments.map((file) => (
              <a 
                key={file.id} 
                href={file.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-4 bg-background border border-border-ui rounded-2xl hover:border-primary-300 hover:shadow-md transition-all group"
              >
                <div className="w-10 h-10 bg-primary-50 text-primary-600 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                </div>
                <span className="font-bold text-sm text-foreground truncate" dir="ltr">{file.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Comments Section */}
      <div className="glass-panel p-6 md:p-8 border border-border-ui rounded-[2.5rem] shadow-sm">
        <h3 className="text-lg font-black text-foreground mb-6">النقاشات والأسئلة ({comments.length})</h3>
        
        {/* Add Comment Input */}
        <div className="flex gap-3 mb-8">
          <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-700 font-black flex items-center justify-center shrink-0">؟</div>
          <div className="flex-1">
            <textarea 
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="هل لديك سؤال حول هذا الدرس؟"
              rows={2}
              className="w-full bg-background border border-border-ui rounded-2xl p-4 text-sm font-medium focus:outline-none focus:border-primary-500 transition-colors resize-none"
            />
            <button 
              onClick={handleAddComment}
              disabled={!newComment.trim()}
              className="mt-3 px-6 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-colors"
            >
              إضافة تعليق
            </button>
          </div>
        </div>

        {/* Comments List */}
        <div className="space-y-6">
          {comments.map((comment) => (
            <div key={comment.id} className="bg-background border border-border-ui p-5 rounded-2xl space-y-4">
              <div>
                <h5 className="font-bold text-sm text-foreground flex items-center gap-2">
                  {comment.user.firstName} {comment.user.lastName}
                  {comment.user.role === "INSTRUCTOR" && <span className="bg-success-500/10 text-success-500 px-2 py-0.5 rounded-md text-[10px] uppercase">المعلم</span>}
                </h5>
                <p className="text-sm text-foreground/90 font-medium whitespace-pre-wrap leading-relaxed mt-2">{comment.content}</p>
              </div>

              {/* Replies */}
              {comment.replies && comment.replies.length > 0 && (
                <div className="ms-8 md:ms-12 space-y-3 mt-4 border-r-2 border-primary-100 pr-4">
                  {comment.replies.map((reply: any) => (
                    <div key={reply.id} className="bg-surface border border-border-ui p-4 rounded-xl">
                      <h6 className="font-bold text-xs text-foreground flex items-center gap-2">
                        {reply.user.firstName} {reply.user.lastName}
                        {reply.user.role === "INSTRUCTOR" && <span className="bg-success-500/10 text-success-500 px-2 py-0.5 rounded-md text-[10px] uppercase">المعلم</span>}
                      </h6>
                      <p className="text-sm text-foreground/80 mt-1">{reply.content}</p>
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
                    className="flex-1 bg-surface border border-border-ui rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-primary-500"
                    autoFocus
                  />
                  <button onClick={() => handleReply(comment.id)} className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors">إرسال</button>
                  <button onClick={() => { setReplyingTo(null); setReplyContent(""); }} className="bg-surface-hover text-muted px-4 py-2 rounded-xl text-xs font-bold transition-colors">إلغاء</button>
                </div>
              ) : (
                <button onClick={() => setReplyingTo(comment.id)} className="text-primary-600 text-xs font-bold hover:underline mt-2 flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"></path></svg>
                  رد
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
