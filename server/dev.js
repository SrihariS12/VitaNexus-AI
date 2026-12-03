import { spawn } from 'node:child_process';

const child=spawn(process.execPath,['--env-file-if-exists=.env','--watch-path=server','server/vite-host.js'],{ stdio:'inherit' });
child.on('exit',code=>{ process.exitCode=code??0; });
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>child.kill(signal));
