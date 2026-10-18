import type { Metadata } from "next";
const siteUrl = `https://${(process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0]}`;
export const metadata: Metadata = {
  title: {absolute:"باقات وأسعار رواق | Riwaq Academy"},
  description:"قارن باقات رواق لإنشاء أكاديميتك وإدارة الكورسات والطلاب، وابدأ تجربة جميع مميزات ULTRA لمدة 7 أيام.",
  alternates:{canonical:`${siteUrl}/pricing`},
  openGraph:{title:"باقات وأسعار رواق | Riwaq Academy",url:`${siteUrl}/pricing`},
};
export default function PricingLayout({children}:{children:React.ReactNode}) {return children;}
