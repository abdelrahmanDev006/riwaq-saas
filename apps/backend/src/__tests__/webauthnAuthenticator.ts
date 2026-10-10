import crypto from 'node:crypto';
import { encodeCBOR } from '@levischuck/tiny-cbor';
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');
export function authenticator() {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const jwk = publicKey.export({ format: 'jwk' });
    const id = crypto.randomBytes(32);
    const cose = encodeCBOR(new Map<any, any>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x!, 'base64url')], [-3, Buffer.from(jwk.y!, 'base64url')]]));
    const data = (counter: number, flags: number) => { const n = Buffer.alloc(4); n.writeUInt32BE(counter); return Buffer.concat([crypto.createHash('sha256').update('admin.example.test').digest(), Buffer.from([flags]), n]); };
    return {
        id: b64(id),
        register(challenge: string, origin = 'https://admin.example.test', uv = true) {
            const client = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge, origin }));
            const len = Buffer.alloc(2);
            len.writeUInt16BE(id.length);
            const auth = Buffer.concat([data(0, uv ? 0x45 : 0x41), Buffer.alloc(16), len, id, Buffer.from(cose)]);
            return { id: b64(id), rawId: b64(id), type: 'public-key' as const, clientExtensionResults: {}, response: { clientDataJSON: b64(client), attestationObject: b64(encodeCBOR(new Map<any, any>([['fmt', 'none'], ['attStmt', new Map()], ['authData', auth]]))), transports: ['internal' as const] } };
        },
        authenticate(challenge: string, counter = 1, origin = 'https://admin.example.test', valid = true) {
            const client = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge, origin }));
            const auth = data(counter, 0x05);
            const sig = crypto.sign('sha256', Buffer.concat([auth, crypto.createHash('sha256').update(client).digest()]), privateKey);
            if (!valid)
                sig[8] ^= 1;
            return { id: b64(id), rawId: b64(id), type: 'public-key' as const, clientExtensionResults: {}, response: { clientDataJSON: b64(client), authenticatorData: b64(auth), signature: b64(sig) } };
        }
    };
}
