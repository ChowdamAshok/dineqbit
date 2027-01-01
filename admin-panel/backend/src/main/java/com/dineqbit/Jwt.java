package com.dineqbit;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Minimal HS256 JWT: header.payload.signature (sub = account id, exp = expiry
 * seconds).
 */
public class Jwt {
  static final ObjectMapper M = new ObjectMapper();
  static final Base64.Encoder E = Base64.getUrlEncoder().withoutPadding();

  static String hmac(String secret, String data) throws Exception {
    Mac m = Mac.getInstance("HmacSHA256");
    m.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    return E.encodeToString(m.doFinal(data.getBytes(StandardCharsets.UTF_8)));
  }

  public static String sign(String secret, String role, long id, long ttlSeconds) {
    try {
      String h = E.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
      Map<String, Object> c = new LinkedHashMap<>();
      c.put("sub", String.valueOf(id));
      c.put("role", role);
      c.put("iat", System.currentTimeMillis() / 1000);
      c.put("exp", System.currentTimeMillis() / 1000 + ttlSeconds);
      String d = h + "." + E.encodeToString(M.writeValueAsBytes(c));
      return d + "." + hmac(secret, d);
    } catch (Exception e) {
      throw new RuntimeException(e);
    }
  }

  /**
   * Returns the claims, or null if the token is malformed, tampered with or
   * expired.
   */
  @SuppressWarnings("unchecked")
  public static Map<String, Object> verify(String secret, String token) {
    try {
      if (token == null)
        return null;
      String[] a = token.split("\\.");
      if (a.length != 3)
        return null;
      if (!MessageDigest.isEqual(hmac(secret, a[0] + "." + a[1]).getBytes(StandardCharsets.UTF_8),
          a[2].getBytes(StandardCharsets.UTF_8)))
        return null;
      Map<String, Object> c = (Map<String, Object>) M.readValue(Base64.getUrlDecoder().decode(a[1]), Map.class);
      if (((Number) c.get("exp")).longValue() < System.currentTimeMillis() / 1000)
        return null;
      return c;
    } catch (Exception e) {
      return null;
    }
  }
}
