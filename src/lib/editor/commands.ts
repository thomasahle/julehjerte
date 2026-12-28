import type { Finger, NodeType } from "$lib/types/heart";
import {
  cloneSegments,
  splitBezierAt,
  updateFingerSegments,
} from "$lib/geometry/bezierSegments";
import { isHandleCollapsed } from "./nodes";

function shiftNodeTypesOnInsert(
  nodeTypes: Record<string, NodeType> | undefined,
  insertedAnchorIdx: number,
) {
  const src = nodeTypes ?? {};
  const next: Record<string, NodeType> = {};
  for (const [k, v] of Object.entries(src)) {
    const idx = Number(k);
    if (!Number.isFinite(idx)) continue;
    const shifted = idx >= insertedAnchorIdx ? idx + 1 : idx;
    next[String(shifted)] = v;
  }
  return next;
}

export function shiftNodeTypesOnDelete(
  nodeTypes: Record<string, NodeType> | undefined,
  deletedAnchorIdx: number,
) {
  const src = nodeTypes ?? {};
  const next: Record<string, NodeType> = {};
  for (const [k, v] of Object.entries(src)) {
    const idx = Number(k);
    if (!Number.isFinite(idx)) continue;
    if (idx === deletedAnchorIdx) continue;
    const shifted = idx > deletedAnchorIdx ? idx - 1 : idx;
    next[String(shifted)] = v;
  }
  return next;
}

/**
 * `finger` with a node added in segment `segmentIndex`, at `t` along it. The curve keeps its
 * shape: a bent segment is split where it is, the node a smooth one on it, with the handles that
 * takes. A straight segment without handles becomes two, the node a corner.
 */
export function insertNodeInFinger(
  finger: Finger,
  segmentIndex: number,
  t: number,
): { finger: Finger; insertedAnchorIdx: number } | null {
  const segments = finger.segments;
  if (!segments.length) return null;
  if (segmentIndex < 0 || segmentIndex >= segments.length) return null;

  const segs = cloneSegments(segments);
  const seg = segs[segmentIndex]!;
  const straight =
    isHandleCollapsed(seg.p1, seg.p0) && isHandleCollapsed(seg.p2, seg.p3);
  const [s1, s2] = splitBezierAt(seg, t);
  if (straight) {
    s1.p2 = { ...s1.p3 };
    s2.p1 = { ...s2.p0 };
  }
  segs.splice(segmentIndex, 1, s1, s2);

  const insertedAnchorIdx = segmentIndex + 1;
  const nodeTypes = shiftNodeTypesOnInsert(finger.nodeTypes, insertedAnchorIdx);
  if (!straight) nodeTypes[String(insertedAnchorIdx)] = "smooth";
  const nextFinger: Finger = {
    ...updateFingerSegments(finger, segs),
    nodeTypes,
  };
  return { finger: nextFinger, insertedAnchorIdx };
}
