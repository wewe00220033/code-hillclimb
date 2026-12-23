// The guard for every HTTP request: this machine only, unless the user names another host.
import { CliError } from './cli.mjs';

const LOOPBACK = ['localhost', '127.0.0.1', '::1'];

const bareHost = host => host.replace(/^\[|\]$/g, '').toLowerCase();

/** Parse a URL and refuse it unless it points at this machine or at a host the user allowed by name. */
export function requireAllowedUrl(address, allowHosts = []) {
  let url;
  try {
    url = new URL(address);
  } catch (error) {
    if (error instanceof TypeError) throw new CliError(`not a valid URL: ${address}`);
    throw error;
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new CliError(`only http and https are supported, not ${url.protocol}`);
  const host = bareHost(url.hostname);
  if (![...LOOPBACK, ...allowHosts.map(bareHost)].includes(host)) {
    throw new CliError(`refused: ${host} is not this machine. Pass --allow-host ${host} only for a system you own or may test.`);
  }
  return url;
}
