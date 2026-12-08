/**
 * Lets other parts of the page (the command palette) start a countdown in
 * the Timer tool. The event is dispatched synchronously inside the user's
 * click/Enter, so the Timer can unlock audio for the alarm (browsers only
 * allow that during a user gesture) and report back whether it worked.
 */
export const TIMER_COMMAND_EVENT = "playground:timer-command";

export type TimerCommand =
  | { type: "start"; duration: number; label: string }
  /** Makes a countdown the shown one (and switches to the countdown tab). */
  | { type: "show"; id: number };

export interface TimerCommandDetail {
  command: TimerCommand;
  /** Set by the Timer: true = done, false = no free timer / unknown id. Undefined = no Timer mounted. */
  ok?: boolean;
}

export function sendTimerCommand(command: TimerCommand): boolean | undefined {
  const detail: TimerCommandDetail = { command };
  window.dispatchEvent(new CustomEvent<TimerCommandDetail>(TIMER_COMMAND_EVENT, { detail }));
  return detail.ok;
}
