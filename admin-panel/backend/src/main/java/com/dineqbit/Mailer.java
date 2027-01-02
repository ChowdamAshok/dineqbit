package com.dineqbit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Sends plain emails when SMTP is configured in local.properties (spring.mail.*
 * and app.mail.from). Does nothing otherwise.
 */
@Component
public class Mailer {
  static final Logger log = LoggerFactory.getLogger(Mailer.class);
  final JavaMailSender sender;
  @Value("${app.mail.from:${spring.mail.username:}}")
  String from;

  public Mailer(ObjectProvider<JavaMailSender> p) {
    sender = p.getIfAvailable();
  }
  volatile String lastError = "";

  public boolean enabled() {
    return sender != null && from != null && !from.isBlank();
  }

  public boolean send(String to, String subject, String text) {
    if (!enabled())
      return false;
    try {
      SimpleMailMessage m = new SimpleMailMessage();
      m.setFrom(from);
      m.setTo(to);
      m.setSubject(subject);
      m.setText(text);
      sender.send(m);
      return true;
    } catch (Exception e) {
      lastError = String.valueOf(e.getMessage()); log.error("Email to {} failed: {}", to, e.getMessage());
      return false;
    }
  }
}
