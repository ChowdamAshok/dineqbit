package com.dineqbit;

import jakarta.persistence.*;

/** The server's one Web Push key pair, in its own table with room for the full text. */
@Entity
@Table(name = "push_keys")
public class PushKey {
  @Id public Long id = 1L;
  @Column(length = 200) public String publicKey;
  @Column(length = 500) public String privateKey;
}
