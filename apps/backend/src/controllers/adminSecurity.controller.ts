import type { RequestHandler } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '@riwaq/database';
import { beginAuthentication, beginRecovery, beginRegistration, completeAuthentication, consumeApproval, installRegistration, PasskeyError, rotateRecoveryCodes, verifyRegistration } from '../utils/adminPasskeys';
import { createSession } from '../utils/authTokens';
import { setAdminAuthCookie, setAdminRefreshCookie, clearAdminAuthCookie } from '../utils/authCookies';
import { recordSuperAdminLoginFailure } from '../utils/loginOtp';
const handler=(fn:RequestHandler):RequestHandler=>async(req,res,next)=>{try{await fn(req,res,next);}catch(e){if(e instanceof PasskeyError){res.status(e.status).json({error:e.message,code:e.status===428?'ADMIN_STEP_UP_REQUIRED':'PASSKEY_FAILED'});return;}if(e instanceof Error&&(/(challenge|origin|RP ID|verification|signature|counter|response|credential|flags)/i.test(e.message))){res.status(401).json({error:'Invalid passkey response',code:'PASSKEY_FAILED'});return;}next(e);}};
function verificationBody(body: unknown): void {
 if(!body||typeof body!=='object')throw new PasskeyError('Invalid passkey request',400);
 const value=body as Record<string,unknown>;
 if(typeof value.challengeId!=='string'||!value.challengeId||typeof value.response!=='object'||!value.response||typeof (value.response as Record<string,unknown>).id!=='string')throw new PasskeyError('Challenge and response required',400);
 if(value.name!==undefined&&(typeof value.name!=='string'||value.name.length>100))throw new PasskeyError('Invalid passkey name',400);
}
export const passkeyLoginOptions=handler(async(req,res)=>{
 const email=typeof req.body.email==='string'?req.body.email.trim().toLowerCase():'';
 const user=await prisma.user.findFirst({where:{email,role:'SUPER_ADMIN',tenantId:null,deletedAt:null,isSuspended:false,adminPasskeysEnabled:true}});if(!user)throw new PasskeyError('Passkey login unavailable');res.json(await beginAuthentication(user.id,'login'));
});
export const passkeyLoginVerify=handler(async(req,res)=>{
 verificationBody(req.body);
 const {user}=await completeAuthentication(req.body.challengeId,req.body.response,'login');
 const {accessToken,refreshToken}=await createSession(user,{adminFactorVerified:true});setAdminAuthCookie(res,accessToken);setAdminRefreshCookie(res,refreshToken);
 res.json({token:accessToken,refreshToken,user:{id:user.id,email:user.email,name:`${user.firstName} ${user.lastName}`,role:user.role,platformAdminRole:user.platformAdminRole??'OWNER',adminPasskeysEnabled:true}});
});
export const securityStatus=handler(async(req,res)=>{
 const user=await prisma.user.findUniqueOrThrow({where:{id:req.user!.id}});const passkeys=await prisma.adminPasskey.findMany({where:{userId:user.id},select:{id:true,name:true,createdAt:true,lastUsedAt:true},orderBy:{createdAt:'asc'}});
 res.json({enabled:user.adminPasskeysEnabled,passkeys,recoveryCodesRemaining:await prisma.adminRecoveryCode.count({where:{userId:user.id,consumedAt:null}})});
});
export const registrationOptions=handler(async(req,res)=>{
 const user=await prisma.user.findUniqueOrThrow({where:{id:req.user!.id}});
 if(user.adminPasskeysEnabled){await consumeApproval(user.id,req.get('x-admin-approval'),req.method,req.originalUrl.split('?')[0]);res.json(await beginRegistration(user.id,'add'));return;}
 if(user.platformAdminRole!==null||!user.passwordHash||typeof req.body.password!=='string'||!await bcrypt.compare(req.body.password,user.passwordHash)){await recordSuperAdminLoginFailure(user.id);throw new PasskeyError('Password required for initial enrollment');}
 res.json(await beginRegistration(user.id,'initial',user.sessionVersion));
});
export const registrationVerify=handler(async(req,res)=>{
 verificationBody(req.body);
 const challenge=await prisma.adminWebAuthnChallenge.findUnique({where:{id:req.body.challengeId}});if(!challenge||!['initial','add'].includes(challenge.purpose))throw new PasskeyError('Invalid registration challenge');
 const verified=await verifyRegistration(req.body.challengeId,req.body.response,req.user!.id);const recoveryCodes=await prisma.$transaction(tx=>installRegistration(tx,verified,req.body.name));
 if(verified.purpose==='initial'){clearAdminAuthCookie(res);}res.json({recoveryCodes,requiresLogin:verified.purpose==='initial'});
});
export const recoveryOptions=handler(async(req,res)=>{if(!['email','password','code'].every(k=>typeof req.body[k]==='string'))throw new PasskeyError('Recovery credentials required',400);res.json(await beginRecovery(req.body.email,req.body.password,req.body.code));});
export const recoveryVerify=handler(async(req,res)=>{
 verificationBody(req.body);
 const challenge=await prisma.adminWebAuthnChallenge.findUnique({where:{id:req.body.challengeId}});if(challenge?.purpose!=='recovery')throw new PasskeyError('Invalid recovery capability');
 const verified=await verifyRegistration(req.body.challengeId,req.body.response);const recoveryCodes=await prisma.$transaction(tx=>installRegistration(tx,verified,req.body.name));clearAdminAuthCookie(res);res.json({recoveryCodes,requiresLogin:true});
});
export const stepUpOptions=handler(async(req,res)=>{res.json(await beginAuthentication(req.user!.id,'step-up',{method:req.body.method,path:req.body.path}));});
export const stepUpVerify=handler(async(req,res)=>{
 verificationBody(req.body);const result=await completeAuthentication(req.body.challengeId,req.body.response,'step-up',req.user!.id);res.json({approvalToken:result.approvalToken,expiresIn:120});});
export const removePasskey=handler(async(req,res)=>{
 const version=await consumeApproval(req.user!.id,req.get('x-admin-approval'),req.method,req.originalUrl.split('?')[0]);
 await prisma.$transaction(async tx=>{
  const userId=req.user!.id;await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const live=await tx.user.findUnique({where:{id:userId}});
  if(!live||live.sessionVersion!==version||live.role!=='SUPER_ADMIN'||live.tenantId||live.isSuspended||live.deletedAt||!live.adminPasskeysEnabled)throw new PasskeyError('Session changed');
  const count=await tx.adminPasskey.count({where:{userId}});if(count<=1)throw new PasskeyError('Cannot remove the final passkey',409);
  const deleted=await tx.adminPasskey.deleteMany({where:{id:String(req.params.id),userId}});if(!deleted.count)throw new PasskeyError('Passkey not found',404);
  await tx.user.update({where:{id:userId},data:{sessionVersion:{increment:1}}});
  await tx.refreshToken.updateMany({where:{userId,revokedAt:null},data:{revokedAt:new Date()}});
  await tx.adminWebAuthnChallenge.updateMany({where:{userId,consumedAt:null},data:{consumedAt:new Date()}});
  await tx.adminStepUpApproval.deleteMany({where:{userId}});
  await tx.auditLog.create({data:{action:'ADMIN_PASSKEY_REMOVED',actorId:userId,actorRole:'SUPER_ADMIN',entityId:String(req.params.id)}});
 });
 clearAdminAuthCookie(res);res.json({message:'Passkey removed',requiresLogin:true});
});
export const newRecoveryCodes=handler(async(req,res)=>{
 const version=await consumeApproval(req.user!.id,req.get('x-admin-approval'),req.method,req.originalUrl.split('?')[0]);
 const recoveryCodes=await prisma.$transaction(async tx=>{
  const userId=req.user!.id;await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const live=await tx.user.findUnique({where:{id:userId}});
  if(!live||live.sessionVersion!==version||!live.adminPasskeysEnabled||live.role!=='SUPER_ADMIN'||live.tenantId||live.isSuspended||live.deletedAt)throw new PasskeyError('Session changed');
  const codes=await rotateRecoveryCodes(tx,userId);
  await tx.user.update({where:{id:userId},data:{sessionVersion:{increment:1}}});
  await tx.refreshToken.updateMany({where:{userId,revokedAt:null},data:{revokedAt:new Date()}});
  await tx.adminWebAuthnChallenge.updateMany({where:{userId,consumedAt:null},data:{consumedAt:new Date()}});
  await tx.adminStepUpApproval.deleteMany({where:{userId}});
  await tx.auditLog.create({data:{action:'ADMIN_RECOVERY_CODES_ROTATED',actorId:userId,actorRole:'SUPER_ADMIN'}});return codes;
 });clearAdminAuthCookie(res);res.json({recoveryCodes,requiresLogin:true});
});
export const listSessions=handler(async(req,res)=>{const sessions=await prisma.refreshToken.findMany({where:{userId:req.user!.id,revokedAt:null,expiresAt:{gt:new Date()}},select:{id:true,createdAt:true,expiresAt:true},orderBy:{createdAt:'desc'}});res.json({sessions});});
export const revokeSession=handler(async(req,res)=>{const result=await prisma.refreshToken.updateMany({where:{id:String(req.params.id),userId:req.user!.id,revokedAt:null},data:{revokedAt:new Date()}});if(!result.count)throw new PasskeyError('Session not found',404);await prisma.auditLog.create({data:{action:'ADMIN_SESSION_REVOKED',actorId:req.user!.id,actorRole:'SUPER_ADMIN'}});res.json({message:'Session revoked'});});
export const revokeAllSessions=handler(async(req,res)=>{const userId=req.user!.id;await prisma.$transaction(async tx=>{await tx.user.update({where:{id:userId},data:{sessionVersion:{increment:1}}});await tx.refreshToken.updateMany({where:{userId,revokedAt:null},data:{revokedAt:new Date()}});await tx.auditLog.create({data:{action:'ADMIN_SESSIONS_REVOKED',actorId:userId,actorRole:'SUPER_ADMIN'}});});clearAdminAuthCookie(res);res.json({requiresLogin:true});});
export const rotatePassword=handler(async(req,res)=>{
 const {currentPassword,newPassword}=req.body??{};
 if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<12||Buffer.byteLength(newPassword,'utf8')>72)throw new PasskeyError('New password must have at least 12 characters and at most 72 bytes',400);
 const snapshot=await prisma.user.findUniqueOrThrow({where:{id:req.user!.id}});
 if(!snapshot.passwordHash||!await bcrypt.compare(currentPassword,snapshot.passwordHash)){await recordSuperAdminLoginFailure(snapshot.id);throw new PasskeyError('Current password is incorrect');}
 const version=await consumeApproval(snapshot.id,req.get('x-admin-approval'),req.method,req.originalUrl.split('?')[0]);
 const passwordHash=await bcrypt.hash(newPassword,12);
 await prisma.$transaction(async tx=>{
  const userId=snapshot.id;await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const live=await tx.user.findUnique({where:{id:userId}});
  if(!live||live.sessionVersion!==version||live.sessionVersion!==snapshot.sessionVersion||live.passwordHash!==snapshot.passwordHash||live.role!=='SUPER_ADMIN'||live.tenantId||live.isSuspended||live.deletedAt)throw new PasskeyError('Session changed');
  await tx.user.update({where:{id:userId},data:{passwordHash,sessionVersion:{increment:1},loginOtpCodeHash:null,loginOtpExpiresAt:null}});
  await tx.refreshToken.updateMany({where:{userId,revokedAt:null},data:{revokedAt:new Date()}});
  await tx.adminWebAuthnChallenge.updateMany({where:{userId,consumedAt:null},data:{consumedAt:new Date()}});
  await tx.adminStepUpApproval.deleteMany({where:{userId}});
  await tx.passwordResetToken.updateMany({where:{userId,consumedAt:null},data:{consumedAt:new Date()}});
  await tx.auditLog.create({data:{action:'ADMIN_PASSWORD_CHANGED',actorId:userId,actorRole:'SUPER_ADMIN'}});
 });clearAdminAuthCookie(res);res.json({requiresLogin:true});
});
