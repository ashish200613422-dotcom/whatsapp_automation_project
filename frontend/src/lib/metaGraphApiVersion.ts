const configuredVersion = process.env.NEXT_PUBLIC_META_GRAPH_VERSION?.trim();

export const META_GRAPH_API_VERSION = configuredVersion
  ? configuredVersion.startsWith("v")
    ? configuredVersion
    : `v${configuredVersion}`
  : "v26.0";
