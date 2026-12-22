const endpoint = process.env.FINALIZER_URL ?? "http://app:3000/api/cron/finalize";
const secret = process.env.CRON_SECRET;
if (!secret) throw new Error("CRON_SECRET is required");
async function tick(){try{const response=await fetch(endpoint,{method:"POST",headers:{authorization:`Bearer ${secret}`}});if(!response.ok)throw new Error(`HTTP ${response.status}`);const result=await response.json();process.stdout.write(`${new Date().toISOString()} finalization ${JSON.stringify(result)}\n`)}catch(error){process.stderr.write(`${new Date().toISOString()} finalization failed: ${String(error)}\n`)}}
await tick();
setInterval(tick,60_000);
