package org.thunderdog.challegram.crossgram;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.jupiter.api.Test;

import java.io.File;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class CrossgramServerConfigurationTest {
  private static final String RSA_KEY = """
    -----BEGIN RSA PUBLIC KEY-----
    MIIBCgKCAQEA6LszBcC1LGzyr992NzE0ieY+BSaOW622Aa9Bd4ZHLl+TuFQ4lo4g
    5nKaMBwK/BIb9xUfg0Q29/2mgIR6Zr9krM7HjuIcCzFvDtr+L0GQjae9H0pRB2OO
    62cECs5HKhT5DZ98K33vmWiLowc621dQuwKWSQKjWf50XYFw42h21P2KXUGyp2y/
    +aEyZ+uVgLLQbRA1dEjSDZ2iGRy12Mk5gpYc397aYp438fsJoHIgJ2lgMv5h7WY9
    t6N/byY9Nw9p21Og3AoXSL2q/2IJ1WRUhebgAdGVMlV1fkuOQoEzR7EdpqtQD9Cs
    5+bfo3Nhmcyvk5ftB0WkJ9z6bNZ7yxrP8wIDAQAB
    -----END RSA PUBLIC KEY-----
    """.replace("\r\n", "\n");

  @Test
  void matchesSharedCrossLanguageVector () {
    JSONObject json = baseJson();
    json.put("dcs", new JSONArray().put(new JSONObject()
      .put("id", 2)
      .put("ip", "127.0.0.2")
      .put("port", 8443)));

    CrossgramServerConfiguration configuration = CrossgramServerConfiguration.parse(json.toString());

    assertEquals("crossgram-7d278243600017a2", configuration.id);
    assertEquals("347c7018a8b923139e47", configuration.databaseNamespace());
    assertFalse(configuration.enableSpecialConfig);
    assertEquals(5, configuration.datacenters.size());
    assertEquals("127.0.0.2", configuration.datacenters.get(1).ip);
  }

  @Test
  void defaultsSpecialConfigAndPreservesExplicitId () {
    JSONObject json = baseJson();
    json.remove("enable_special_config");
    json.put("id", "office-qq");

    CrossgramServerConfiguration configuration = CrossgramServerConfiguration.parse(json.toString());

    assertTrue(configuration.enableSpecialConfig);
    assertEquals("office-qq", configuration.id);
  }

  @Test
  void canonicalSerializationRoundTrips () {
    CrossgramServerConfiguration configuration = CrossgramServerConfiguration.parse(baseJson().toString());
    assertEquals(configuration.serialize(),
      CrossgramServerConfiguration.parse(configuration.serialize()).serialize());
  }

  @Test
  void rejectsHostnames () {
    JSONObject json = baseJson().put("host", "example.com");
    IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
      () -> CrossgramServerConfiguration.parse(json.toString()));
    assertTrue(error.getMessage().contains("IPv4 or IPv6"));
  }

  @Test
  void acceptsIpv6AndRejectsOutOfRangePorts () {
    CrossgramServerConfiguration ipv6 = CrossgramServerConfiguration.parse(
      baseJson().put("host", "2001:db8::1").toString());
    assertEquals("2001:db8::1", ipv6.host);

    JSONObject invalid = baseJson().put("port", 65536);
    assertThrows(IllegalArgumentException.class,
      () -> CrossgramServerConfiguration.parse(invalid.toString()));
  }

  @Test
  void rejectsInvalidPemAndDuplicateDatacenters () {
    assertThrows(IllegalArgumentException.class,
      () -> CrossgramServerConfiguration.parse(baseJson().put("rsa_key", "not a key").toString()));

    JSONArray dcs = new JSONArray()
      .put(new JSONObject().put("id", 1).put("ip", "127.0.0.1").put("port", 4430))
      .put(new JSONObject().put("id", 1).put("ip", "127.0.0.2").put("port", 4430));
    IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
      () -> CrossgramServerConfiguration.parse(baseJson().put("dcs", dcs).toString()));
    assertTrue(error.getMessage().contains("duplicate id 1"));
  }

  @Test
  void rejectsFractionalDatacenterIds () {
    JSONArray dcs = new JSONArray()
      .put(new JSONObject().put("id", 1.5).put("ip", "127.0.0.1").put("port", 4430));
    assertThrows(IllegalArgumentException.class,
      () -> CrossgramServerConfiguration.parse(baseJson().put("dcs", dcs).toString()));
  }

  @Test
  void storesSelectionsPerAccountAndClearsToOfficial () {
    MemoryBackend backend = new MemoryBackend();
    CrossgramServerConfigurationStore store = new CrossgramServerConfigurationStore(backend);
    CrossgramServerConfiguration saved = store.save(3, baseJson().toString());

    assertEquals(saved.serialize(), store.loadRaw(3));
    assertEquals(saved.id, store.load(3).id);
    assertNull(store.load(4));

    store.clear(3);
    assertNull(store.load(3));
  }

  @Test
  void isolatesOfficialAndCustomDatabaseDirectories () {
    CrossgramServerConfiguration first = CrossgramServerConfiguration.parse(baseJson().toString());
    CrossgramServerConfiguration second = CrossgramServerConfiguration.parse(
      baseJson().put("id", "another-server").toString());
    String official = new File("state", "tdlib3").getPath();

    assertEquals(official, CrossgramServerConfigurationStore.databaseDirectory(official, null));
    String firstPath = CrossgramServerConfigurationStore.databaseDirectory(official, first);
    String secondPath = CrossgramServerConfigurationStore.databaseDirectory(official, second);
    assertTrue(firstPath.endsWith(new File("crossgram", first.databaseNamespace()).getPath()));
    assertNotEquals(official, firstPath);
    assertNotEquals(firstPath, secondPath);
  }

  @Test
  void corruptedPersistenceFailsClosed () {
    MemoryBackend backend = new MemoryBackend();
    backend.put(CrossgramServerConfigurationStore.key(1), "{bad json");
    CrossgramServerConfigurationStore store = new CrossgramServerConfigurationStore(backend);
    assertThrows(IllegalArgumentException.class, () -> store.load(1));
  }

  private static JSONObject baseJson () {
    return new JSONObject()
      .put("name", "Local Crossgram")
      .put("enable_special_config", false)
      .put("host", "127.0.0.1")
      .put("port", 4430)
      .put("rsa_key", RSA_KEY);
  }

  private static final class MemoryBackend implements CrossgramServerConfigurationStore.Backend {
    private final Map<String, String> values = new HashMap<>();

    @Override
    public String get (String key) {
      return values.get(key);
    }

    @Override
    public void put (String key, String value) {
      values.put(key, value);
    }

    @Override
    public void remove (String key) {
      values.remove(key);
    }
  }
}
