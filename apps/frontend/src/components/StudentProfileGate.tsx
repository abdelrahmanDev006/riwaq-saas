"use client";
import {useEffect} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import api from '@/lib/api';
import {profileCompletionUrl} from '@/lib/profileCompletion';

export default function StudentProfileGate(){
 const pathname=usePathname();const router=useRouter();
 useEffect(()=>{
  let active=true;
  const check=async()=>{
   if (/\/(?:account|login|register|forgot-password|reset-password|privacy|terms|refund)\/?$/.test(pathname) || pathname.startsWith('/admin'))return;
   if(localStorage.getItem('riwaq_role')!=='STUDENT')return;
   try{
    const {data}=await api.get('/auth/me');
    if(active && data.user?.role==='STUDENT' && data.user.requiresProfileCompletion){
     router.replace(profileCompletionUrl(window.location.pathname+window.location.search,localStorage.getItem('riwaq_subdomain')));
    }
   }catch{/* Existing authentication flows handle expired sessions. */}
  };
  void check();window.addEventListener('riwaq_profile_updated',check);
  return()=>{active=false;window.removeEventListener('riwaq_profile_updated',check);};
 },[pathname,router]);
 return null;
}
