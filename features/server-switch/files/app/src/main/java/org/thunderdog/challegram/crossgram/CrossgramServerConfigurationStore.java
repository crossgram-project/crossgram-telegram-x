package org.thunderdog.challegram.crossgram;

import java.io.File;

public final class CrossgramServerConfigurationStore {
  public interface Backend {
    String get (String key);
    void put (String key, String value);
    void remove (String key);
  }

  private static final String KEY_PREFIX = "crossgram_server_configuration_";
  private final Backend backend;

  public CrossgramServerConfigurationStore (Backend backend) {
    this.backend = backend;
  }

  public CrossgramServerConfiguration load (int accountId) {
    String raw = loadRaw(accountId);
    return raw == null ? null : CrossgramServerConfiguration.parse(raw);
  }

  public String loadRaw (int accountId) {
    String raw = backend.get(key(accountId));
    return raw == null || raw.trim().isEmpty() ? null : raw;
  }

  public CrossgramServerConfiguration save (int accountId, String json) {
    CrossgramServerConfiguration configuration = CrossgramServerConfiguration.parse(json);
    backend.put(key(accountId), configuration.serialize());
    return configuration;
  }

  public void clear (int accountId) {
    backend.remove(key(accountId));
  }

  public static String key (int accountId) {
    return KEY_PREFIX + accountId;
  }

  public static String databaseDirectory (
    String officialDirectory,
    CrossgramServerConfiguration configuration
  ) {
    if (configuration == null) return officialDirectory;
    return new File(new File(officialDirectory, "crossgram"), configuration.databaseNamespace()).getPath();
  }
}

