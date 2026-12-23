import { PLUGS, playNight, problemsOf, startedAgain } from "./simulated.ts";
import { table } from "./table.ts";

/* `npm run plug-test`. Needs no keys, no Docker and no internet. */

console.log("Playing one calm night, then one night for each place to pull the plug...\n");
const [calm, ...nights] = await Promise.all([
  playNight(),
  ...PLUGS.map(async (plug) => ({ plug, night: await playNight(plug) })),
]);

const failed: string[] = [];
const rows = nights.map(({ plug, night }) => {
  const problems = problemsOf(night, calm, plug.step);
  failed.push(...problems.map((problem) => `${plug.name}: ${problem}`));
  return [
    plug.name,
    night.wentOnWith,
    startedAgain(night, calm).join(", ") || "nothing",
    problems.length === 0 ? "✅ same result" : "❌ different",
  ];
});
console.log(
  table(["Plug pulled while", "Went on with", "Started again", "End of the night"], rows),
);
console.log(
  `\nThe calm night: ${calm.state.tirionRuns} Tirion runs, ${calm.pullRequests} pull requests, ${calm.merges} merges, ${calm.slackMessages} Slack messages.`,
);
if (failed.length > 0) {
  console.error(`\n${failed.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(
    `${rows.length} of ${rows.length} nights ended just like it. No second pull request, merge or Slack message.`,
  );
}
