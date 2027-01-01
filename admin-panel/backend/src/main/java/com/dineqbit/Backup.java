package com.dineqbit;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.metamodel.EntityType;
import java.io.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Automated database backups. Every night (and on demand from the Super Admin
 * panel) every table is exported to one compressed JSON file.
 * Files are kept for BACKUP_KEEP runs (default 14). Point BACKUP_DIR at a
 * persistent disk, and download copies off the server regularly.
 */
@Service
public class Backup {
  static final Logger log = LoggerFactory.getLogger(Backup.class);
  @PersistenceContext
  EntityManager em;
  final BackupRepo recs;
  final AuditRepo audits;
  final PlatformTransactionManager txm;
  final Platform pf;
  @Value("${app.backup.dir:backups}")
  String dir;
  @Value("${app.backup.keep:14}")
  int keep;
  @Value("${app.backup.enabled:true}")
  boolean enabled;
  @Value("${app.audit-keep-days:90}")
  int auditDays;
  final ObjectMapper om = new ObjectMapper().findAndRegisterModules()
      .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

  public Backup(BackupRepo r, AuditRepo a, PlatformTransactionManager t, Platform p) {
    recs = r;
    audits = a;
    txm = t;
    pf = p;
  }

  @Scheduled(cron = "${app.backup.cron:0 30 2 * * *}")
  public void nightly() {
    if (!enabled)
      return;
    try {
      run("SCHEDULED");
    } catch (Exception e) {
      log.error("Scheduled backup failed", e);
    }
  }

  @Scheduled(cron = "0 15 3 * * *")
  public void housekeeping() {
    try {
      new TransactionTemplate(txm)
          .executeWithoutResult(s -> audits.deleteByTsBefore(Instant.now().minus(auditDays, ChronoUnit.DAYS)));
      log.info("Audit trail older than {} days removed", auditDays);
    } catch (Exception e) {
      log.warn("Audit clean-up failed: {}", e.getMessage());
    }
  }

  public Path folder() {
    return Paths.get(dir).toAbsolutePath().normalize();
  }

  public Path file(M.BackupRec r) {
    Path p = folder().resolve(r.fileName).normalize();
    if (!p.startsWith(folder()))
      throw new IllegalStateException("Bad backup path");
    return p;
  }

  public synchronized M.BackupRec run(String by) {
    long t0 = System.currentTimeMillis();
    M.BackupRec rec = new M.BackupRec();
    rec.triggeredBy = by;
    String name = "dineqbit-"
        + DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss").withZone(ZoneOffset.UTC).format(Instant.now()) + ".json.gz";
    try {
      Files.createDirectories(folder());
      Path tmp = folder().resolve(name + ".part"), fin = folder().resolve(name);
      long rows = 0;
      int tables = 0;
      StringBuilder det = new StringBuilder();
      try (OutputStream os = new GZIPOutputStream(new BufferedOutputStream(Files.newOutputStream(tmp)));
          JsonGenerator g = om.getFactory().createGenerator(os)) {
        g.writeStartObject();
        g.writeStringField("app", "dineqbit");
        g.writeStringField("createdAt", Instant.now().toString());
        g.writeFieldName("tables");
        g.writeStartObject();
        for (EntityType<?> et : em.getMetamodel().getEntities()) {
          String n = et.getName();
          g.writeArrayFieldStart(n);
          long cnt = 0;
          int off = 0;
          while (true) {
            List<?> page = em.createQuery("select e from " + n + " e order by e.id").setFirstResult(off)
                .setMaxResults(500).getResultList();
            if (page.isEmpty())
              break;
            for (Object o : page)
              g.writeObject(o);
            cnt += page.size();
            off += page.size();
            if (page.size() < 500)
              break;
          }
          g.writeEndArray();
          rows += cnt;
          tables++;
          det.append(n).append('=').append(cnt).append(' ');
        }
        g.writeEndObject();
        g.writeEndObject();
      }
      Files.move(tmp, fin, StandardCopyOption.REPLACE_EXISTING);
      rec.fileName = name;
      rec.sizeBytes = Files.size(fin);
      rec.sha256 = sha(fin);
      rec.rowCount = rows;
      rec.tableCount = tables;
      rec.details = det.toString().trim();
      log.info("Backup {} written: {} rows, {} tables, {} bytes", name, rows, tables, rec.sizeBytes);
    } catch (Exception e) {
      rec.status = "FAILED";
      rec.fileName = name;
      String m = e.toString();
      rec.error = m.length() > 900 ? m.substring(0, 900) : m;
      log.error("Backup failed", e);
      try {
        Files.deleteIfExists(folder().resolve(name + ".part"));
      } catch (Exception ignore) {
      }
    }
    rec.durationMs = System.currentTimeMillis() - t0;
    rec = recs.save(rec);
    pf.audit("BACKUP_" + rec.status, by, "SYSTEM", null, rec.fileName + " - " + rec.rowCount + " rows");
    prune();
    return rec;
  }

  void prune() {
    try {
      List<M.BackupRec> all = recs.findTop60ByOrderByIdDesc();
      for (int i = keep; i < all.size(); i++) {
        M.BackupRec r = all.get(i);
        try {
          if (r.fileName != null)
            Files.deleteIfExists(file(r));
        } catch (Exception ignore) {
        }
        recs.deleteById(r.id);
      }
    } catch (Exception e) {
      log.warn("Backup clean-up failed: {}", e.getMessage());
    }
  }

  static String sha(Path p) throws Exception {
    MessageDigest md = MessageDigest.getInstance("SHA-256");
    byte[] buf = new byte[65536];
    try (InputStream in = Files.newInputStream(p)) {
      int n;
      while ((n = in.read(buf)) > 0)
        md.update(buf, 0, n);
    }
    StringBuilder sb = new StringBuilder();
    for (byte b : md.digest())
      sb.append(String.format("%02x", b));
    return sb.toString();
  }

  /**
   * Re-reads a backup file and checks it is complete: checksum matches and the
   * row counts add up.
   */
  public Map<String, Object> verify(M.BackupRec r) {
    Map<String, Object> out = new LinkedHashMap<>();
    try {
      Path p = file(r);
      if (!Files.exists(p)) {
        out.put("ok", false);
        out.put("message", "The backup file is missing from the server");
        return out;
      }
      boolean shaOk = r.sha256 != null && r.sha256.equals(sha(p));
      Map<String, Long> counts = new LinkedHashMap<>();
      long total = 0;
      try (JsonParser jp = om.getFactory()
          .createParser(new GZIPInputStream(new BufferedInputStream(Files.newInputStream(p))))) {
        if (jp.nextToken() != JsonToken.START_OBJECT)
          throw new IOException("Not a backup file");
        while (jp.nextToken() == JsonToken.FIELD_NAME) {
          String f = jp.currentName();
          jp.nextToken();
          if ("tables".equals(f)) {
            while (jp.nextToken() == JsonToken.FIELD_NAME) {
              String t = jp.currentName();
              jp.nextToken();
              long c = 0;
              while (jp.nextToken() != JsonToken.END_ARRAY) {
                jp.skipChildren();
                c++;
              }
              counts.put(t, c);
              total += c;
            }
          } else
            jp.skipChildren();
        }
      }
      boolean ok = shaOk && total == r.rowCount;
      out.put("ok", ok);
      out.put("checksumOk", shaOk);
      out.put("rows", total);
      out.put("expectedRows", r.rowCount);
      out.put("tables", counts);
      out.put("message",
          ok ? "Backup is complete and readable" : "Backup does not match what was recorded - run a new backup");
    } catch (Exception e) {
      out.put("ok", false);
      out.put("message", "Could not read the backup: " + e.getMessage());
    }
    return out;
  }
}
