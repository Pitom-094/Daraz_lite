const cluster = require('cluster');
const os = require('os');

/**
 * Starts a service.
 *  - Normal mode: one process (used by `npm run dev`).
 *  - Cluster mode (`--cluster` flag or WEB_CONCURRENCY > 1): one worker per CPU core,
 *    all sharing the same port. Crashed workers are restarted automatically.
 *    This works because every service is stateless: sessions are JWTs and all
 *    state lives in MySQL.
 *  - Graceful shutdown: stop accepting connections, finish in-flight requests,
 *    close the MySQL pool, then exit.
 */
function startServer({ name, port, buildApp, pool }) {
  const wantCluster = process.argv.includes('--cluster') || Number(process.env.WEB_CONCURRENCY) > 1;
  const workers =
    Number(process.env.WEB_CONCURRENCY) ||
    (typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length);

  if (wantCluster && cluster.isPrimary && workers > 1) {
    console.log(`[${name}] primary ${process.pid} starting ${workers} workers on port ${port}`);
    for (let i = 0; i < workers; i++) cluster.fork({ WEB_WORKERS: String(workers) });

    let shuttingDown = false;
    cluster.on('exit', (worker, code, signal) => {
      if (shuttingDown) return;
      console.warn(`[${name}] worker ${worker.process.pid} died (${signal || code}), restarting...`);
      cluster.fork({ WEB_WORKERS: String(workers) });
    });

    const stopAll = () => {
      shuttingDown = true;
      for (const id in cluster.workers) cluster.workers[id].process.kill('SIGTERM');
      setTimeout(() => process.exit(0), 11_000).unref();
    };
    process.on('SIGTERM', stopAll);
    process.on('SIGINT', stopAll);
    return;
  }

  const app = buildApp();
  const server = app.listen(port, () => {
    const role = cluster.isWorker ? `worker ${process.pid}` : `pid ${process.pid}`;
    console.log(`${name} service running on http://localhost:${port} (${role})`);
  });

  // Connection timeouts: drop slow/idle clients instead of holding sockets forever
  server.keepAliveTimeout = 65_000; // longer than typical load balancer idle timeout (60s)
  server.headersTimeout = 66_000;
  server.requestTimeout = 30_000;

  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    console.log(`[${name}] ${signal} received, draining connections...`);
    server.close(async () => {
      try {
        if (pool) await pool.end();
      } catch {}
      process.exit(0);
    });
    // Force-exit if in-flight requests don't finish in time
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (err) => {
    console.error(`[${name}] unhandled rejection:`, err);
  });

  return server;
}

module.exports = { startServer };
