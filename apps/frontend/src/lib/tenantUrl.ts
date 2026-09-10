/**
 * Tenant URL helper for cross-subdomain navigation.
 * Dynamically resolves whether running on localhost vs production domain.
 */

const DEFAULT_ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0];

export const getRootDomain = (): string => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // 1. Localhost or 127.0.0.1 development
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
      const port = window.location.port ? `:${window.location.port}` : ":3000";
      return `localhost${port}`;
    }

    // 2. Production domain
    if (DEFAULT_ROOT_DOMAIN && !DEFAULT_ROOT_DOMAIN.includes("localhost")) {
      return DEFAULT_ROOT_DOMAIN;
    }

    const parts = hostname.split(".");
    if (parts.length >= 2) {
      return parts.slice(-2).join(".");
    }
    return hostname;
  }

  return DEFAULT_ROOT_DOMAIN;
};

export const getTenantUrl = (subdomain: string, path = ""): string => {
  if (typeof window === "undefined") {
    const isLocal = DEFAULT_ROOT_DOMAIN.includes("localhost");
    return `${isLocal ? "http" : "https"}://${subdomain}.${DEFAULT_ROOT_DOMAIN}${path}`;
  }

  const proto = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port ? `:${window.location.port}` : "";

  // 1. Localhost or 127.0.0.1 development
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
    return `${proto}//${subdomain}.localhost${port}${path}`;
  }

  // 2. Production or custom domain
  let rootDomain = DEFAULT_ROOT_DOMAIN && !DEFAULT_ROOT_DOMAIN.includes("localhost") ? DEFAULT_ROOT_DOMAIN : "";

  if (!rootDomain) {
    const parts = hostname.split(".");
    if (parts.length >= 2) {
      rootDomain = parts.slice(-2).join(".");
    } else {
      rootDomain = hostname;
    }
  }

  const portSuffix = (port === ":80" || port === ":443") ? "" : port;
  return `${proto}//${subdomain}.${rootDomain}${portSuffix}${path}`;
};

export const getTenantHost = (subdomain: string): string => {
  if (typeof window === "undefined") {
    const isLocal = DEFAULT_ROOT_DOMAIN.includes("localhost");
    return `${subdomain}.${isLocal ? "localhost:3000" : DEFAULT_ROOT_DOMAIN}`;
  }

  const hostname = window.location.hostname;
  const port = window.location.port ? `:${window.location.port}` : "";

  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
    return `${subdomain}.localhost${port}`;
  }

  let rootDomain = DEFAULT_ROOT_DOMAIN && !DEFAULT_ROOT_DOMAIN.includes("localhost") ? DEFAULT_ROOT_DOMAIN : "";

  if (!rootDomain) {
    const parts = hostname.split(".");
    if (parts.length >= 2) {
      rootDomain = parts.slice(-2).join(".");
    } else {
      rootDomain = hostname;
    }
  }

  const portSuffix = (port === ":80" || port === ":443") ? "" : port;
  return `${subdomain}.${rootDomain}${portSuffix}`;
};
