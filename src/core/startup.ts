import { replaceOnce } from "./text-edit.js";

const file = "Tdlib.java";

export const upstreamTdlibStartup = `      client.send(tdlib.parameters, result -> {
        long elapsed = SystemClock.uptimeMillis() - time;
        TDLib.Tag.td_init("SetTdlibParameters response in %dms, accountId:%d, ok:%b", elapsed, tdlib.accountId, result.getConstructor() == TdApi.Ok.CONSTRUCTOR);
        if (result.getConstructor() == TdApi.Error.CONSTRUCTOR) {
          Tracer.onTdlibFatalError(tdlib, TdApi.SetTdlibParameters.class, (TdApi.Error) result, stackTrace);
        }
        openTimeoutSignal.cancel();
        tdlib.setIsOptimizing(false);
      });`;

const crossgramTdlibStartup = `      TdApi.OptionValue crossgramOptionValue = tdlib.crossgramServerConfiguration == null
        ? new TdApi.OptionValueEmpty()
        : new TdApi.OptionValueString(tdlib.crossgramServerConfiguration.serialize());
      // TDLib processes requests in order, but SetOption isn't resolved until
      // SetTdlibParameters completes initialization. Waiting for the option
      // callback here deadlocks startup on the Optimizing Database screen.
      client.send(new TdApi.SetOption(
        CrossgramServerConfiguration.TDLIB_OPTION_NAME, crossgramOptionValue), ignored -> { });
      client.send(tdlib.parameters, result -> {
        long elapsed = SystemClock.uptimeMillis() - time;
        TDLib.Tag.td_init("SetTdlibParameters response in %dms, accountId:%d, ok:%b", elapsed, tdlib.accountId, result.getConstructor() == TdApi.Ok.CONSTRUCTOR);
        if (result.getConstructor() == TdApi.Error.CONSTRUCTOR) {
          Tracer.onTdlibFatalError(tdlib, TdApi.SetTdlibParameters.class, (TdApi.Error) result, stackTrace);
        }
        openTimeoutSignal.cancel();
        tdlib.setIsOptimizing(false);
      });`;

export function patchTdlibStartup(source: string): string {
  return replaceOnce(
    source,
    upstreamTdlibStartup,
    crossgramTdlibStartup,
    "CrossgramServerConfiguration.TDLIB_OPTION_NAME",
    file,
  );
}
