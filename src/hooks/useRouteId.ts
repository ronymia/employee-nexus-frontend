"use client";

import { useParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";

function resolveIdFromPath(
  paramId: string,
  path: string,
  parentSegment?: string,
): string {
  if (paramId && paramId !== "_") {
    return paramId;
  }

  const segments = path.split("/").filter(Boolean);
  if (parentSegment) {
    const parentIdx = segments.lastIndexOf(parentSegment);
    if (parentIdx !== -1 && segments[parentIdx + 1]) {
      const candidate = segments[parentIdx + 1];
      if (candidate !== "_") return candidate;
    }
  }

  if (segments.length >= 2) {
    const candidate = segments[segments.length - 2];
    if (candidate && candidate !== "_") return candidate;
  }

  return "";
}

/**
 * Reads dynamic `[id]` route params in both Next.js dev mode and static exports
 * served on Apache/OVH (where `.htaccess` rewrites `/<parent>/<id>/<action>` to
 * the pre-rendered `_` shell).
 */
export default function useRouteId(parentSegment?: string): string {
  const params = useParams();
  const pathname = usePathname();
  const paramId = typeof params?.id === "string" ? params.id : "";

  const [id, setId] = useState<string>(() => {
    const currentPath =
      typeof window !== "undefined" ? window.location.pathname : pathname || "";
    return resolveIdFromPath(paramId, currentPath, parentSegment);
  });

  useEffect(() => {
    const nextId = resolveIdFromPath(
      paramId,
      window.location.pathname,
      parentSegment,
    );
    if (nextId !== id) {
      setId(nextId);
    }
  }, [paramId, pathname, parentSegment, id]);

  return id;
}
