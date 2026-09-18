"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Star } from "lucide-react";
import api, { isAuthenticated } from "@/lib/api";
import StarRating from "./ui/StarRating";

type Review = {
  id: string;
  rating: number;
  comment: string | null;
  studentName: string;
  createdAt: string;
};

interface CourseReviewsProps {
  subdomain: string;
  courseId: string;
}

export default function CourseReviews({ subdomain, courseId }: CourseReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loading, setLoading] = useState(true);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isStudent, setIsStudent] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [myReview, setMyReview] = useState<{ id: string; rating: number; comment: string | null } | null>(null);

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const loadReviews = useCallback(() => {
    api
      .get(`/public/tenants/${subdomain}/courses/${courseId}/reviews`)
      .then((res) => {
        setReviews(res.data?.reviews || []);
        setAvgRating(res.data?.avgRating || 0);
        setTotalReviews(res.data?.totalReviews || 0);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [subdomain, courseId]);

  useEffect(() => {
    loadReviews();

    if (!isAuthenticated()) return;

    api
      .get("/auth/me")
      .then((res) => {
        const user = res.data?.user;
        if (!user) return;
        setIsLoggedIn(true);
        setIsStudent(user.role === "STUDENT");
        return api.get(`/courses/${courseId}/enrollment-status`);
      })
      .then((res) => {
        if (!res) return;
        setIsEnrolled(!!res.data?.isEnrolled);
        if (res.data?.isEnrolled) {
          return api.get(`/courses/${courseId}/reviews`).then((r) => {
            const mine = r.data?.myReview;
            if (mine) {
              setMyReview(mine);
              setRating(mine.rating);
              setComment(mine.comment || "");
            }
          });
        }
      })
      .catch(() => undefined);
  }, [courseId, loadReviews, subdomain]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (rating < 1 || rating > 5) {
      setFormError("اختر تقييماً من 1 إلى 5 نجوم أولاً.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/courses/${courseId}/reviews`, { rating, comment: comment.trim() });
      setMyReview(res.data?.review || null);
      setFormSuccess(myReview ? "تم تحديث تقييمك بنجاح." : "تم إرسال تقييمك بنجاح.");
      setRating(0);
      setComment("");
      loadReviews();
      const meRes = await api
        .get(`/courses/${courseId}/reviews`)
        .catch(() => undefined);
      if (meRes?.data?.myReview) {
        setRating(meRes.data.myReview.rating);
        setComment(meRes.data.myReview.comment || "");
      }
    } catch (err: any) {
      setFormError(err.response?.data?.error || "حدث خطأ أثناء إرسال التقييم.");
    } finally {
      setSubmitting(false);
    }
  };

  const showForm = isLoggedIn && isStudent && isEnrolled;

  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((r) => r.rating === stars).length,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground">تقييمات الطلاب</h2>
        <p className="text-sm text-muted mt-1 font-normal">آراء وتقييمات الطلاب المسجلين في هذا الكورس</p>
      </div>

      {loading ? (
        <div className="text-sm text-muted font-semibold">جارٍ تحميل التقييمات...</div>
      ) : totalReviews === 0 ? (
        <div className="bg-surface border border-border-ui rounded-xl p-10 text-center">
          <div className="w-14 h-14 bg-surface-hover text-muted rounded-xl flex items-center justify-center mx-auto mb-3">
            <MessageSquare className="w-7 h-7" />
          </div>
          <p className="text-base font-bold text-foreground mb-1">لا توجد تقييمات بعد</p>
          <p className="text-muted text-sm font-medium">كن أول من يقيّم هذه المحاضرة بعد الانضمام إليها.</p>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="flex flex-col sm:flex-row items-center gap-6 rounded-xl border border-border-ui bg-surface p-6">
            <div className="text-center sm:min-w-[120px]">
              <p className="text-4xl sm:text-5xl font-bold text-foreground">{avgRating}</p>
              <StarRating value={avgRating} size={16} className="mt-2 justify-center" />
              <p className="text-xs text-muted font-medium mt-1.5">{totalReviews} تقييم</p>
            </div>
            <div className="hidden sm:block h-16 w-px bg-border-ui"></div>
            <div className="flex-1 w-full space-y-1.5">
              {breakdown.map(({ stars, count }) => (
                <div key={stars} className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-muted w-6 flex items-center gap-0.5">{stars}<Star className="w-3 h-3 fill-amber-400 text-amber-400" /></span>
                  <div className="flex-1 h-2 rounded-full bg-surface-hover overflow-hidden">
                    <div
                      className="h-full bg-primary-600 rounded-full transition-all"
                      style={{ width: `${totalReviews > 0 ? (count / totalReviews) * 100 : 0}%` }}
                    ></div>
                  </div>
                  <span className="font-semibold text-muted w-6 text-start">{count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* My Review Form */}
          {showForm && (
            <form onSubmit={handleSubmit} className="rounded-xl border border-border-ui bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <p className="font-bold text-foreground text-sm">
                  {myReview ? "تقييمك الحالي لهذه المحاضرة" : "قيّم تجربتك مع هذه المحاضرة"}
                </p>
                <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => setRating(star)}
                      aria-label={`تقييم ${star} نجوم`}
                      className="p-1 min-w-[36px] min-h-[36px] flex items-center justify-center"
                    >
                      <Star
                        className={`w-6 h-6 transition-colors ${
                          star <= (hoverRating || rating)
                            ? "fill-amber-400 text-amber-400"
                            : "fill-border-ui text-border-ui"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="اكتب ملاحظتك أو انطباعك عن المحاضرة (اختياري)..."
                rows={3}
                maxLength={2000}
                className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500 transition-colors"
              />

              {formError && (
                <div className="p-3 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-semibold text-xs">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="p-3 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-xl text-success-600 dark:text-success-400 font-semibold text-xs">
                  {formSuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50 min-h-[44px]"
              >
                {submitting ? "جارٍ الإرسال..." : myReview ? "تحديث التقييم" : "إرسال التقييم"}
              </button>
            </form>
          )}

          {/* Reviews List */}
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-xl border border-border-ui bg-surface p-5">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 font-bold text-xs flex items-center justify-center border border-primary-500/20 shrink-0">
                      {rev.studentName.charAt(0)}
                    </div>
                    <div>
                      <p className="font-bold text-foreground text-sm">{rev.studentName}</p>
                      <StarRating value={rev.rating} size={12} />
                    </div>
                  </div>
                  <span className="text-xs text-muted font-normal">
                    {new Date(rev.createdAt).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" })}
                  </span>
                </div>
                {rev.comment && (
                  <p className="text-sm text-foreground/80 leading-relaxed font-normal mt-2">{rev.comment}</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}