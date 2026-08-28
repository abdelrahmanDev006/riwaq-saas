/**
 * Tenant URL helper for cross-subdomain navigation.
 * Dynamically resolves whether running on localhost vs production domain.
 */

export const getRootDomain = (): string => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // 1. Localhost or 127.0.0.1 development
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
      const port = window.location.port ? `:${window.location.port}` : ":3000";
      return `localhost${port}`;
    }

    // 2. Production domain (use window.location.hostname or strip subdomains)
    const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "").split(":")[0];
    if (envRoot && !envRoot.includes("localhost")) {
      return envRoot;
    }

    const parts = hostname.split(".");
    if (parts.length >= 2) {
      return parts.slice(-2).join(".");
    }
    return hostname;
  }

  const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0];
  return envRoot;
};

export const getTenantUrl = (subdomain: string, path = ""): string => {
  if (typeof window === "undefined") {
    const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0];
    const isLocal = envRoot.includes("localhost");
    return `${isLocal ? "http" : "https"}://${subdomain}.${envRoot}${path}`;
  }

  const proto = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port ? `:${window.location.port}` : "";

  // 1. Localhost or 127.0.0.1 development
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
    return `${proto}//${subdomain}.localhost${port}${path}`;
  }

  // 2. Production or custom domain
  const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "").split(":")[0];
  let rootDomain = envRoot && !envRoot.includes("localhost") ? envRoot : "";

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
    const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0];
    const isLocal = envRoot.includes("localhost");
    return `${subdomain}.${isLocal ? "localhost:3000" : envRoot}`;
  }

  const hostname = window.location.hostname;
  const port = window.location.port ? `:${window.location.port}` : "";

  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
    return `${subdomain}.localhost${port}`;
  }

  const envRoot = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "").split(":")[0];
  let rootDomain = envRoot && !envRoot.includes("localhost") ? envRoot : "";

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
