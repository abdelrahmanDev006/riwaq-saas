import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { prisma, Prisma } from '@riwaq/database';
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import type { RegistrationResponseJSON, AuthenticationResponseJSON, WebAuthnCredential, AuthenticatorTransport } from '@simplewebauthn/server';
import type { RequestHandler } from 'express';
import { recordSuperAdminLoginFailure } from './loginOtp';

export class PasskeyError extends Error { constructor(message: string, public status = 401) { super(message); } }
export type RegistrationPurpose = 'initial' | 'add' | 'invite' | 'recovery';
export type VerifiedRegistration = { userId: string; purpose: RegistrationPurpose; sessionVersion: number; credential: WebAuthnCredential };
function config() {
 const origin=process.env.ADMIN_WEBAUTHN_ORIGIN;const rpID=process.env.ADMIN_WEBAUTHN_RP_ID;
 if(!origin||!rpID)throw new PasskeyError('Passkeys are not configured',503);
 let url:URL;try{url=new URL(origin);}catch{throw new PasskeyError('Invalid passkey configuration',503);}if(url.origin!==origin || (url.protocol!=='https:' && !(url.protocol==='http:'&&url.hostname==='localhost')) || !(url.hostname===rpID||url.hostname.endsWith(`.${rpID}`)))throw new PasskeyError('Invalid passkey configuration',503);
 return {origin,rpID};
}
const hash=(code:string)=>crypto.createHash('sha256').update(code.trim()).digest('hex');
async function userFor(userId:string,invite=false) {
 const user=await prisma.user.findUnique({where:{id:userId}});
 if(!user||user.role!=='SUPER_ADMIN'||user.tenantId||user.deletedAt||(!invite&&user.isSuspended))throw new PasskeyError('Administrator unavailable');
 if(user.loginLockedUntil&&user.loginLockedUntil>new Date())throw new PasskeyError('Account temporarily locked',429);
 return user;
}
export async function beginRegistration(userId:string,purpose:RegistrationPurpose,expectedSessionVersion?:number) {
 const {rpID}=config();const user=await userFor(userId,purpose==='invite');
 if(expectedSessionVersion!==undefined&&user.sessionVersion!==expectedSessionVersion)throw new PasskeyError('Recovery changed');
 if(purpose==='initial'&&(user.adminPasskeysEnabled||user.platformAdminRole!==null))throw new PasskeyError('Initial enrollment unavailable',403);
 if(purpose==='add'&&!user.adminPasskeysEnabled)throw new PasskeyError('Enroll first',403);
 const keys=await prisma.adminPasskey.findMany({where:{userId}});
 const options=await generateRegistrationOptions({rpName:'Riwaq Administration',rpID,userName:user.email,userID:Buffer.from(user.id),attestationType:'none',authenticatorSelection:{userVerification:'required',residentKey:'preferred'},excludeCredentials:purpose==='recovery'?[]:keys.map(k=>({id:k.id,transports:k.transports as AuthenticatorTransport[]}))});
 const row=await prisma.adminWebAuthnChallenge.create({data:{userId,purpose,sessionVersion:user.sessionVersion,challenge:options.challenge,expiresAt:new Date(Date.now()+300000)}});
 return {challengeId:row.id,options};
}
async function consumeChallenge(id:string,purposes:string[],expectedUserId?:string) {
 if(typeof id!=='string'||!id||id.length>100)throw new PasskeyError('Invalid challenge identifier',400);
 return prisma.$transaction(async tx=>{
 const c=await tx.adminWebAuthnChallenge.findUnique({where:{id}});
 if(!c||!purposes.includes(c.purpose)||(expectedUserId&&c.userId!==expectedUserId)||c.consumedAt||c.expiresAt<=new Date())throw new PasskeyError('Expired or invalid passkey challenge');
 const u=await tx.user.findUnique({where:{id:c.userId}});
 if(!u||u.role!=='SUPER_ADMIN'||u.tenantId||u.deletedAt||(u.isSuspended&&c.purpose!=='invite')||u.sessionVersion!==c.sessionVersion||(u.loginLockedUntil&&u.loginLockedUntil>new Date()))throw new PasskeyError('Administrator unavailable');
 const claimed=await tx.adminWebAuthnChallenge.updateMany({where:{id,consumedAt:null,expiresAt:{gt:new Date()}},data:{consumedAt:new Date()}});if(claimed.count!==1)throw new PasskeyError('Challenge already used');
 return c;
 });
}
export async function verifyRegistration(challengeId:string,response:RegistrationResponseJSON,expectedUserId?:string):Promise<VerifiedRegistration> {
 const {origin,rpID}=config();const c=await consumeChallenge(challengeId,['initial','add','invite','recovery'],expectedUserId);
 let result:Awaited<ReturnType<typeof verifyRegistrationResponse>>;
 try { result=await verifyRegistrationResponse({response,expectedChallenge:c.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true}); }
 catch { throw new PasskeyError('Invalid passkey registration'); }
 if(!result.verified)throw new PasskeyError('Passkey registration failed');
 return {userId:c.userId,purpose:c.purpose as RegistrationPurpose,sessionVersion:c.sessionVersion,credential:result.registrationInfo.credential};
}
export async function rotateRecoveryCodes(tx:Prisma.TransactionClient,userId:string) {
 const codes=Array.from({length:10},()=>crypto.randomBytes(20).toString('hex'));
 await tx.adminRecoveryCode.deleteMany({where:{userId}});await tx.adminRecoveryCode.createMany({data:codes.map(code=>({userId,codeHash:hash(code)}))});return codes;
}
export async function installRegistration(tx:Prisma.TransactionClient,v:VerifiedRegistration,name='Passkey') {
 await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${v.userId} FOR UPDATE`;
 if(typeof name!=='string')throw new PasskeyError('Invalid passkey name',400);
 const user=await tx.user.findUnique({where:{id:v.userId}});
 if(!user||user.sessionVersion!==v.sessionVersion||user.role!=='SUPER_ADMIN'||user.tenantId||user.deletedAt||(user.isSuspended&&v.purpose!=='invite'))throw new PasskeyError('Enrollment changed');
 if(v.purpose==='recovery')await tx.adminPasskey.deleteMany({where:{userId:v.userId}});
 await tx.adminPasskey.create({data:{id:v.credential.id,userId:v.userId,publicKey:Buffer.from(v.credential.publicKey),counter:BigInt(v.credential.counter),transports:v.credential.transports??[],name:name.slice(0,100)}});
 if(v.purpose==='add'){await tx.auditLog.create({data:{action:'ADMIN_PASSKEY_ADDED',actorId:v.userId,actorRole:'SUPER_ADMIN',entityId:v.credential.id}});return [];}
 await tx.user.update({where:{id:v.userId},data:{adminPasskeysEnabled:true,sessionVersion:{increment:1},loginOtpCodeHash:null,loginOtpExpiresAt:null,loginOtpBackupCodes:[],loginFailedAttempts:0,loginLockedUntil:null}});
 await tx.refreshToken.updateMany({where:{userId:v.userId,revokedAt:null},data:{revokedAt:new Date()}});
 await tx.adminWebAuthnChallenge.updateMany({where:{userId:v.userId,consumedAt:null},data:{consumedAt:new Date()}});await tx.adminStepUpApproval.deleteMany({where:{userId:v.userId}});
 const codes=await rotateRecoveryCodes(tx,v.userId);
 await tx.auditLog.create({data:{action:v.purpose==='recovery'?'ADMIN_PASSKEY_RECOVERED':'ADMIN_PASSKEY_ENROLLED',actorId:v.userId,actorRole:'SUPER_ADMIN'}});return codes;
}
export async function beginAuthentication(userId:string,purpose:'login'|'step-up',target?:{method:string;path:string}) {
 const {rpID}=config();const user=await userFor(userId);if(!user.adminPasskeysEnabled)throw new PasskeyError('Passkeys are not enabled');
 if(purpose==='step-up'&&(!target||!['POST','PUT','PATCH','DELETE'].includes(target.method)||!/^\/api\/v1\/admin\/[A-Za-z0-9/_-]+$/.test(target.path)))throw new PasskeyError('Invalid operation',400);
 const keys=await prisma.adminPasskey.findMany({where:{userId}});
 const options=await generateAuthenticationOptions({rpID,userVerification:'required',allowCredentials:keys.map(k=>({id:k.id,transports:k.transports as AuthenticatorTransport[]}))});
 const row=await prisma.adminWebAuthnChallenge.create({data:{userId,purpose,sessionVersion:user.sessionVersion,challenge:options.challenge,...target,expiresAt:new Date(Date.now()+300000)}});return {challengeId:row.id,options};
}
export async function completeAuthentication(challengeId:string,response:AuthenticationResponseJSON,purpose:'login'|'step-up',expectedUserId?:string) {
 const {origin,rpID}=config();const c=await consumeChallenge(challengeId,[purpose],expectedUserId);
 try {
 const key=await prisma.adminPasskey.findUnique({where:{id:response.id}});if(!key||key.userId!==c.userId)throw new PasskeyError('Unknown passkey');
 let result:Awaited<ReturnType<typeof verifyAuthenticationResponse>>;
 try { result=await verifyAuthenticationResponse({response,expectedChallenge:c.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,credential:{id:key.id,publicKey:new Uint8Array(key.publicKey),counter:Number(key.counter),transports:key.transports as AuthenticatorTransport[]}}); }
 catch { throw new PasskeyError('Invalid passkey signature'); }
 if(!result.verified)throw new PasskeyError('Invalid passkey signature');
 return await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${c.userId} FOR UPDATE`;
 const user=await tx.user.findUnique({where:{id:c.userId}});if(!user||user.sessionVersion!==c.sessionVersion||!user.adminPasskeysEnabled||user.role!=='SUPER_ADMIN'||user.tenantId||user.isSuspended||user.deletedAt||(user.loginLockedUntil&&user.loginLockedUntil>new Date()))throw new PasskeyError('Session changed');
 const changed=await tx.adminPasskey.updateMany({where:{id:key.id,userId:c.userId,counter:key.counter},data:{counter:BigInt(result.authenticationInfo.newCounter),lastUsedAt:new Date()}});if(changed.count!==1)throw new PasskeyError('Passkey changed');
 await tx.user.update({where:{id:user.id},data:{loginFailedAttempts:0,loginLockedUntil:null}});
 const approval=purpose==='step-up'?await tx.adminStepUpApproval.create({data:{userId:user.id,sessionVersion:user.sessionVersion,method:c.method!,path:c.path!,expiresAt:new Date(Date.now()+120000)}}):null;
 await tx.auditLog.create({data:{action:purpose==='login'?'ADMIN_PASSKEY_LOGIN':'ADMIN_PASSKEY_CONFIRMATION',actorId:user.id,actorRole:user.role}});return {user,approvalToken:approval?.id};
 });
 }catch(e){await recordSuperAdminLoginFailure(c.userId);throw e;}
}
export async function beginRecovery(email:string,password:string,code:string) {
 const user=await prisma.user.findFirst({where:{email:email.trim().toLowerCase(),role:'SUPER_ADMIN',tenantId:null,deletedAt:null,isSuspended:false,adminPasskeysEnabled:true}});
 if(!user)throw new PasskeyError('Invalid recovery credentials');await userFor(user.id);
 if(!user.passwordHash||!await bcrypt.compare(password,user.passwordHash)){await recordSuperAdminLoginFailure(user.id);throw new PasskeyError('Invalid recovery credentials');}
 const consumed=await prisma.adminRecoveryCode.updateMany({where:{userId:user.id,codeHash:hash(code),consumedAt:null},data:{consumedAt:new Date()}});
 if(consumed.count!==1){await recordSuperAdminLoginFailure(user.id);throw new PasskeyError('Invalid recovery credentials');}
 await prisma.auditLog.create({data:{action:'ADMIN_RECOVERY_STARTED',actorId:user.id,actorRole:user.role}});return beginRegistration(user.id,'recovery',user.sessionVersion);
}
export async function consumeApproval(userId:string,token:string|undefined,method:string,path:string) {
 const user=await userFor(userId);if(!user.adminPasskeysEnabled)throw new PasskeyError('فعّل مفتاح مرور من إعدادات الأمان قبل تنفيذ هذا الإجراء.',403);
 if(!token)throw new PasskeyError('Confirm this operation with your passkey',428);
 const consumed=await prisma.adminStepUpApproval.updateMany({where:{id:token,userId,sessionVersion:user.sessionVersion,method,path,consumedAt:null,expiresAt:{gt:new Date()}},data:{consumedAt:new Date()}});
 if(consumed.count!==1)throw new PasskeyError('Confirm this operation with your passkey',428);
 return user.sessionVersion;
}
export const requireAdminStepUp:RequestHandler=async(req,res,next)=>{try{await consumeApproval(req.user!.id,req.get('x-admin-approval'),req.method,req.originalUrl.split('?')[0]);next();}catch(e){if(e instanceof PasskeyError){res.status(e.status).json({error:e.message,code:e.status===428?'ADMIN_STEP_UP_REQUIRED':'PASSKEY_FAILED'});return;}next(e);}};
export const requireAdminApproval=requireAdminStepUp;
