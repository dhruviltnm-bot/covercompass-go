import { apiFetch } from "@/api/client";
import type { Notification, NotificationListResponse } from "@/api/types";

export interface ListNotificationsParams {
  read?: boolean;
  page?: number;
  page_size?: number;
}

/**
 * GET /api/v1/notifications — the caller's own notification inbox (demo guide §5b, added
 * 2026-08-19 to the demo guide though the endpoint itself already existed). Self-scoped, no role
 * restriction. Flat pagination envelope, same shape as GET /submissions.
 */
export function listNotifications(
  params: ListNotificationsParams = {},
): Promise<NotificationListResponse> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) query.set(key, String(value));
  }
  const qs = query.toString();
  return apiFetch<NotificationListResponse>(`/notifications${qs ? `?${qs}` : ""}`);
}

/** GET /api/v1/notifications/unread-count — the bell icon's badge count (in-app channel only). */
export async function getUnreadNotificationCount(): Promise<number> {
  const response = await apiFetch<{ count: number }>("/notifications/unread-count");
  return response.count;
}

/** POST /api/v1/notifications/{id}/read — mark one notification read (e.g. on click). */
export function markNotificationRead(notificationId: string): Promise<Notification> {
  return apiFetch<Notification>(`/notifications/${notificationId}/read`, { method: "POST" });
}
