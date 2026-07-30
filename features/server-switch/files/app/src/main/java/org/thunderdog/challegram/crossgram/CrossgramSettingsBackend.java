package org.thunderdog.challegram.crossgram;

import org.thunderdog.challegram.unsorted.Settings;

public final class CrossgramSettingsBackend implements CrossgramServerConfigurationStore.Backend {
  @Override
  public String get (String key) {
    return Settings.instance().getString(key, null);
  }

  @Override
  public void put (String key, String value) {
    Settings.instance().putString(key, value);
  }

  @Override
  public void remove (String key) {
    Settings.instance().remove(key);
  }
}

