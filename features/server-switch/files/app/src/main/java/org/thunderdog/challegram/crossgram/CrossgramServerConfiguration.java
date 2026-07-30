package org.thunderdog.challegram.crossgram;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public final class CrossgramServerConfiguration {
  public static final String TDLIB_OPTION_NAME = "x_crossgram_server_configuration";

  public static final class Dc {
    public final int id;
    public final String ip;
    public final int port;

    private Dc (int id, String ip, int port) {
      this.id = id;
      this.ip = ip;
      this.port = port;
    }
  }

  public final String id;
  public final String name;
  public final boolean enableSpecialConfig;
  public final String host;
  public final int port;
  public final String rsaKey;
  public final List<Dc> datacenters;

  private CrossgramServerConfiguration (
    String id,
    String name,
    boolean enableSpecialConfig,
    String host,
    int port,
    String rsaKey,
    List<Dc> datacenters
  ) {
    this.id = id;
    this.name = name;
    this.enableSpecialConfig = enableSpecialConfig;
    this.host = host;
    this.port = port;
    this.rsaKey = rsaKey;
    this.datacenters = Collections.unmodifiableList(datacenters);
  }

  public static CrossgramServerConfiguration parse (String json) {
    if (json == null || json.trim().isEmpty()) {
      throw new IllegalArgumentException("Server configuration must be a JSON object.");
    }
    try {
      JSONObject root = new JSONObject(json);
      String name = requiredString(root, "name", "name");
      String host = requiredIp(root, "host", "host");
      int port = requiredPort(root, "port", "port");
      String rsaKey = requiredString(root, "rsa_key", "rsa_key");
      if (!rsaKey.startsWith("-----BEGIN RSA PUBLIC KEY-----")
        || !rsaKey.endsWith("-----END RSA PUBLIC KEY-----")) {
        throw new IllegalArgumentException("rsa_key must be a PKCS#1 RSA public key PEM.");
      }

      boolean enableSpecialConfig = true;
      if (root.has("enable_special_config")) {
        Object special = root.get("enable_special_config");
        if (!(special instanceof Boolean)) {
          throw new IllegalArgumentException("enable_special_config must be a boolean.");
        }
        enableSpecialConfig = (Boolean) special;
      }

      List<Dc> datacenters = new ArrayList<>();
      Set<Integer> ids = new HashSet<>();
      if (root.has("dcs")) {
        Object rawDcs = root.get("dcs");
        if (!(rawDcs instanceof JSONArray)) {
          throw new IllegalArgumentException("dcs must be an array.");
        }
        JSONArray dcs = (JSONArray) rawDcs;
        for (int index = 0; index < dcs.length(); index++) {
          Object rawDc = dcs.get(index);
          if (!(rawDc instanceof JSONObject)) {
            throw new IllegalArgumentException("dcs[" + index + "] must be an object.");
          }
          JSONObject dc = (JSONObject) rawDc;
          int id = requiredInteger(dc, "id", "dcs[" + index + "].id", 1, 1000);
          if (!ids.add(id)) {
            throw new IllegalArgumentException("dcs contains duplicate id " + id + ".");
          }
          datacenters.add(new Dc(
            id,
            requiredIp(dc, "ip", "dcs[" + index + "].ip"),
            requiredPort(dc, "port", "dcs[" + index + "].port")
          ));
        }
      }

      for (int id = 1; id <= 5; id++) {
        if (ids.add(id)) {
          datacenters.add(new Dc(id, host, port));
        }
      }
      datacenters.sort(Comparator.comparingInt(dc -> dc.id));

      CrossgramServerConfiguration provisional = new CrossgramServerConfiguration(
        "", name, enableSpecialConfig, host, port, rsaKey, datacenters);
      String id = root.has("id")
        ? requiredString(root, "id", "id")
        : "crossgram-" + hashPrefix(provisional.serializeForId(), 16);
      return new CrossgramServerConfiguration(
        id, name, enableSpecialConfig, host, port, rsaKey, datacenters);
    } catch (JSONException error) {
      throw new IllegalArgumentException("Server configuration is invalid JSON: " + error.getMessage(), error);
    }
  }

  public String databaseNamespace () {
    return hashPrefix(id, 20);
  }

  public String serialize () {
    StringBuilder json = new StringBuilder();
    json.append('{');
    appendStringProperty(json, "id", id);
    json.append(',');
    appendStringProperty(json, "name", name);
    appendConnectionProperties(json);
    json.append('}');
    return json.toString();
  }

  private String serializeForId () {
    StringBuilder json = new StringBuilder();
    json.append('{');
    appendConnectionProperties(json, false);
    json.append('}');
    return json.toString();
  }

  private void appendConnectionProperties (StringBuilder json) {
    appendConnectionProperties(json, true);
  }

  private void appendConnectionProperties (StringBuilder json, boolean prependComma) {
    if (prependComma) json.append(',');
    json.append(JSONObject.quote("enable_special_config")).append(':').append(enableSpecialConfig);
    json.append(',');
    appendStringProperty(json, "host", host);
    json.append(',').append(JSONObject.quote("port")).append(':').append(port);
    json.append(',');
    appendStringProperty(json, "rsa_key", rsaKey);
    json.append(',').append(JSONObject.quote("dcs")).append(':').append('[');
    for (int index = 0; index < datacenters.size(); index++) {
      if (index > 0) json.append(',');
      Dc dc = datacenters.get(index);
      json.append('{').append(JSONObject.quote("id")).append(':').append(dc.id).append(',');
      appendStringProperty(json, "ip", dc.ip);
      json.append(',').append(JSONObject.quote("port")).append(':').append(dc.port).append('}');
    }
    json.append(']');
  }

  private static void appendStringProperty (StringBuilder json, String name, String value) {
    json.append(JSONObject.quote(name)).append(':').append(JSONObject.quote(value));
  }

  private static String requiredString (JSONObject owner, String property, String field) throws JSONException {
    if (!owner.has(property) || !(owner.get(property) instanceof String)) {
      throw new IllegalArgumentException(field + " must be a non-empty string.");
    }
    String value = ((String) owner.get(property)).trim();
    if (value.isEmpty()) {
      throw new IllegalArgumentException(field + " must be a non-empty string.");
    }
    return value;
  }

  private static String requiredIp (JSONObject owner, String property, String field) throws JSONException {
    String value = requiredString(owner, property, field);
    if (!isNumericIp(value)) {
      throw new IllegalArgumentException(field + " must be an IPv4 or IPv6 address.");
    }
    return value;
  }

  private static boolean isNumericIp (String value) {
    if (value.indexOf(':') >= 0) {
      if (!value.matches("[0-9A-Fa-f:.]+")) return false;
      try {
        return InetAddress.getByName(value) instanceof Inet6Address;
      } catch (UnknownHostException ignored) {
        return false;
      }
    }
    String[] parts = value.split("\\.", -1);
    if (parts.length != 4) return false;
    for (String part : parts) {
      if (part.isEmpty() || !part.matches("[0-9]+")) return false;
      try {
        int item = Integer.parseInt(part);
        if (item < 0 || item > 255) return false;
      } catch (NumberFormatException ignored) {
        return false;
      }
    }
    return true;
  }

  private static int requiredPort (JSONObject owner, String property, String field) throws JSONException {
    return requiredInteger(owner, property, field, 1, 65535);
  }

  private static int requiredInteger (
    JSONObject owner,
    String property,
    String field,
    int minimum,
    int maximum
  ) throws JSONException {
    if (!owner.has(property) || !(owner.get(property) instanceof Number)) {
      throw new IllegalArgumentException(field + " must be an integer between " + minimum + " and " + maximum + ".");
    }
    Number number = (Number) owner.get(property);
    double raw = number.doubleValue();
    int value = number.intValue();
    if (!Double.isFinite(raw) || raw != value || value < minimum || value > maximum) {
      throw new IllegalArgumentException(field + " must be an integer between " + minimum + " and " + maximum + ".");
    }
    return value;
  }

  private static String hashPrefix (String value, int length) {
    try {
      byte[] hash = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
      StringBuilder hex = new StringBuilder(hash.length * 2);
      for (byte item : hash) hex.append(String.format(Locale.ROOT, "%02x", item & 0xff));
      return hex.substring(0, length);
    } catch (NoSuchAlgorithmException error) {
      throw new IllegalStateException("SHA-256 is unavailable", error);
    }
  }
}

