/** One message for Slack. `text` is what a phone shows when it can't show the blocks. */
export interface SlackMessage {
  text: string;
  /** Slack's Block Kit. */
  blocks: Record<string, unknown>[];
}
