import type { Metadata } from 'next';

export const PLATFORM_NAME = 'رواق';
// Stable for this icon family; change only when the actual brand assets change.
export const BRAND_ASSET_VERSION = '20261023-concept-c-neutral';
export const PLATFORM_ALTERNATE_NAMES = ['رِواق', 'منصة رواق', 'Riwaq', 'Riwaq Academy', 'Rewaq'];
export const PLATFORM_DESCRIPTION = 'رواق (Riwaq Academy): أنشئ أكاديميتك التعليمية، وانشر الكورسات والاختبارات، وأدر الطلاب وصلاحيات المحتوى وإيصالات الدفع من مكان واحد.';
export const PLATFORM_ICONS = {
  icon: [
    {url:`/favicon.ico?v=${BRAND_ASSET_VERSION}`,sizes:'48x48',type:'image/x-icon'},
    {url:`/icon-96.png?v=${BRAND_ASSET_VERSION}`,sizes:'96x96',type:'image/png'},
  ],
  shortcut:`/favicon.ico?v=${BRAND_ASSET_VERSION}`,
  apple:[{url:`/apple-touch-icon.png?v=${BRAND_ASSET_VERSION}`,sizes:'180x180',type:'image/png'}],
};
export function getPlatformMetadata(siteUrl:string):Metadata {
  const title='رواق | منصة تعليمية للمدرسين — Riwaq Academy';
  return {
    metadataBase:new URL(siteUrl),title:{default:title,template:'%s | رواق'},
    description:PLATFORM_DESCRIPTION,applicationName:'رواق | Riwaq Academy',
    authors:[{name:PLATFORM_NAME,url:siteUrl}],creator:PLATFORM_NAME,publisher:PLATFORM_NAME,
    alternates:{canonical:siteUrl},icons:PLATFORM_ICONS,manifest:'/manifest.webmanifest',
    openGraph:{type:'website',locale:'ar_EG',url:siteUrl,siteName:PLATFORM_NAME,title,description:PLATFORM_DESCRIPTION,
      images:[{url:`/og-image.png?v=${BRAND_ASSET_VERSION}`,width:1200,height:630,alt:'رواق — Riwaq Academy'}]},
    twitter:{card:'summary_large_image',title,description:PLATFORM_DESCRIPTION,images:[`/og-image.png?v=${BRAND_ASSET_VERSION}`]},
    robots:{index:true,follow:true,googleBot:{index:true,follow:true,'max-image-preview':'large','max-snippet':-1}},
  };
}
export function academyIcons(avatar:string|null|undefined) {
  return avatar ? {icon:avatar,shortcut:avatar,apple:avatar} : PLATFORM_ICONS;
}
export function plainDescription(value:string):string {
  return value.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}

export function academyTitle(name:string,teacherName:string):string {
  return !teacherName || teacherName===name ? name : `${name} | ${teacherName}`;
}
export function academyDescription(name:string,teacherName:string):string {
  return `انضم إلى ${name}${teacherName ? ` للمعلّم ${teacherName}` : ""} على منصة رِواق التعليمية. تصفح الكورسات والمحاضرات التعليمية، واختبارات MCQ ومتابعة الدروس أونلاين.`;
}
