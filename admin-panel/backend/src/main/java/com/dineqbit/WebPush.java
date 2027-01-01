package com.dineqbit;

import java.math.BigInteger;
import java.net.URI;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.ECPublicKey;
import java.security.spec.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;

/** Web Push using only the JDK: message encryption (RFC 8291) and the VAPID signature (RFC 8292). */
final class WebPush {
  private static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();
  private static final Base64.Decoder DEC = Base64.getUrlDecoder();

  /** Returns {publicKey, privateKey} as text, to be created once and stored. */
  static String[] newKeys() throws GeneralSecurityException {
    KeyPair k = pair();
    return new String[] { ENC.encodeToString(raw((ECPublicKey) k.getPublic())), ENC.encodeToString(k.getPrivate().getEncoded()) };
  }

  static String vapid(String endpoint, String publicKey, String privateKey, String contact) throws GeneralSecurityException {
    URI u = URI.create(endpoint);
    String head = b64("{\"typ\":\"JWT\",\"alg\":\"ES256\"}");
    String body = b64("{\"aud\":\"" + u.getScheme() + "://" + u.getHost() + "\",\"exp\":" + (System.currentTimeMillis() / 1000 + 12 * 3600) + ",\"sub\":\"" + contact + "\"}");
    Signature s = Signature.getInstance("SHA256withECDSAinP1363Format");
    s.initSign(KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(DEC.decode(privateKey))));
    s.update((head + "." + body).getBytes(StandardCharsets.US_ASCII));
    return "vapid t=" + head + "." + body + "." + ENC.encodeToString(s.sign()) + ", k=" + publicKey;
  }

  static byte[] encrypt(byte[] message, String p256dh, String auth) throws GeneralSecurityException {
    byte[] theirs = DEC.decode(p256dh), secret = DEC.decode(auth), salt = new byte[16];
    new SecureRandom().nextBytes(salt);
    KeyPair mine = pair();
    ECPublicKey myPublic = (ECPublicKey) mine.getPublic();
    ECPoint point = new ECPoint(new BigInteger(1, Arrays.copyOfRange(theirs, 1, 33)), new BigInteger(1, Arrays.copyOfRange(theirs, 33, 65)));
    PublicKey their = KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(point, myPublic.getParams()));
    KeyAgreement ka = KeyAgreement.getInstance("ECDH");
    ka.init(mine.getPrivate());
    ka.doPhase(their, true);
    byte[] me = raw(myPublic);
    byte[] ikm = hkdf(secret, ka.generateSecret(), join("WebPush: info\0".getBytes(), theirs, me), 32);
    byte[] key = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(), 16);
    byte[] nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(), 12);
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, nonce));
    byte[] sealed = c.doFinal(join(message, new byte[] { 2 }));
    return join(salt, ByteBuffer.allocate(5).putInt(4096).put((byte) me.length).array(), me, sealed);
  }

  private static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length) throws GeneralSecurityException {
    Mac m = Mac.getInstance("HmacSHA256");
    m.init(new SecretKeySpec(salt, "HmacSHA256"));
    byte[] prk = m.doFinal(ikm);
    m.init(new SecretKeySpec(prk, "HmacSHA256"));
    m.update(info);
    m.update((byte) 1);
    return Arrays.copyOf(m.doFinal(), length);
  }

  private static KeyPair pair() throws GeneralSecurityException {
    KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
    g.initialize(new ECGenParameterSpec("secp256r1"));
    return g.generateKeyPair();
  }

  private static byte[] raw(ECPublicKey k) {
    return join(new byte[] { 4 }, fixed(k.getW().getAffineX()), fixed(k.getW().getAffineY()));
  }

  private static byte[] fixed(BigInteger n) {
    byte[] b = n.toByteArray(), out = new byte[32];
    int len = Math.min(b.length, 32);
    System.arraycopy(b, b.length - len, out, 32 - len, len);
    return out;
  }

  private static byte[] join(byte[]... parts) {
    int n = 0;
    for (byte[] p : parts) n += p.length;
    ByteBuffer b = ByteBuffer.allocate(n);
    for (byte[] p : parts) b.put(p);
    return b.array();
  }

  private static String b64(String s) {
    return ENC.encodeToString(s.getBytes(StandardCharsets.UTF_8));
  }
}
