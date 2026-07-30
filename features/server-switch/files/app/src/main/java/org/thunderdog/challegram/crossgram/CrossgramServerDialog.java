package org.thunderdog.challegram.crossgram;

import android.app.AlertDialog;
import android.content.DialogInterface;
import android.text.InputType;
import android.widget.EditText;
import android.widget.Toast;

import org.thunderdog.challegram.telegram.Tdlib;
import org.thunderdog.challegram.theme.Theme;
import org.thunderdog.challegram.tool.UI;
import org.thunderdog.challegram.ui.IntroController;

public final class CrossgramServerDialog {
  private CrossgramServerDialog () { }

  public static void show (IntroController controller, Tdlib tdlib) {
    CrossgramServerConfigurationStore store = new CrossgramServerConfigurationStore(
      new CrossgramSettingsBackend());
    EditText editor = new EditText(controller.context());
    editor.setInputType(InputType.TYPE_CLASS_TEXT
      | InputType.TYPE_TEXT_FLAG_MULTI_LINE
      | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
    editor.setMinLines(10);
    editor.setHorizontallyScrolling(false);
    editor.setHint("{\"name\":\"Local Crossgram\",\"host\":\"127.0.0.1\",...}");
    String current = store.loadRaw(tdlib.id());
    if (current != null) {
      editor.setText(current);
      editor.setSelection(current.length());
    }

    AlertDialog dialog = controller.showAlert(new AlertDialog.Builder(controller.context(), Theme.dialogTheme())
      .setTitle("Crossgram Server")
      .setView(editor)
      .setPositiveButton("Apply", null)
      .setNeutralButton("Official Telegram", null)
      .setNegativeButton("Cancel", (target, which) -> target.dismiss()));

    dialog.getButton(DialogInterface.BUTTON_POSITIVE).setOnClickListener(view -> {
      try {
        CrossgramServerConfiguration configuration = store.save(tdlib.id(), editor.getText().toString());
        tdlib.restartForCrossgramServerChange();
        UI.showToast("Using " + configuration.name, Toast.LENGTH_SHORT);
        dialog.dismiss();
      } catch (IllegalArgumentException error) {
        editor.setError(error.getMessage());
      }
    });
    dialog.getButton(DialogInterface.BUTTON_NEUTRAL).setOnClickListener(view -> {
      store.clear(tdlib.id());
      tdlib.restartForCrossgramServerChange();
      UI.showToast("Using official Telegram", Toast.LENGTH_SHORT);
      dialog.dismiss();
    });
  }
}

