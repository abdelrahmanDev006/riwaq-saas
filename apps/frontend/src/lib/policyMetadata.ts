import type { Metadata } from 'next';
import {getRootDomain,getTenantHost} from './tenantUrl';
const policies={
  terms:{title:'شروط الاستخدام',description:'شروط استخدام رواق والأكاديميات التعليمية: الاشتراكات، صلاحيات الوصول، ومسؤوليات المعلم والطالب.'},
  privacy:{title:'سياسة الخصوصية',description:'كيف تتعامل رواق مع بيانات الحسابات والطلاب وإيصالات الدفع، وكيف تمارس حقوقك المتعلقة بالخصوصية.'},
  'payment-policy':{title:'سياسة الدفع',description:'طريقة التحويل اليدوي ورفع إيصال الدفع ومراجعته، وقنوات المساعدة بشأن المدفوعات.'},
};
export function getPolicyMetadata(policy:keyof typeof policies,subdomain?:string):Metadata {
  const {title,description}=policies[policy];
  const canonical=`https://${subdomain ? getTenantHost(subdomain):getRootDomain()}/${policy}`;
  return {title:{absolute:subdomain ? title:`${title} | رواق`},description,alternates:{canonical},openGraph:{title,description,url:canonical}};
}
