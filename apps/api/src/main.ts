import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createApplication } from './bootstrap';
// D216: a stray rejected promise (a timer's database call during a connection outage) is logged instead of stopping the process.
// On 2026-12-20 one such rejection in the FileMaker timer restarted the whole API twice during shop hours.
process.on('unhandledRejection', (reason) => {
  Logger.error(`Unhandled rejection: ${reason instanceof Error ? reason.message : String(reason)}`, undefined, 'Process');
});

async function bootstrap(): Promise<void> {
  const app = await createApplication();
  const config = app.get(ConfigService);
  await app.listen(
    config.getOrThrow<number>('PORT'),
    config.getOrThrow<string>('HOST'),
  );
}

void bootstrap().catch(() => {
  Logger.error(
    'API startup failed. Check environment configuration and port availability.',
    'Bootstrap',
  );
  process.exitCode = 1;
});
