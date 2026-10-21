import {
  HiOutlineCalendar,
  HiOutlineClipboardList,
  HiOutlineCurrencyDollar,
  HiOutlineBell,
} from "react-icons/hi";
import { INotifications, INotificationItem } from "@/types/dashboard.type";
import { customFormatDate } from "@/utils/date-format.utils";

interface IDashboardNotificationsProps {
  notifications: INotifications;
}

export default function DashboardNotifications({
  notifications,
}: IDashboardNotificationsProps) {
  const items = notifications?.recent || [];

  return (
    <div className="bg-base-200/50 backdrop-blur-sm rounded-2xl border border-base-300 shadow-xs p-6">
      <div className="flex items-center justify-between pb-4 border-b border-base-300 mb-4">
        <div className="flex items-center gap-2">
          <HiOutlineBell className="text-primary text-2xl" />
          <h3 className="text-lg font-bold text-base-content">
            Recent Activity & Notifications
          </h3>
        </div>
        {notifications.unread > 0 && (
          <span className="badge badge-error badge-sm font-semibold">
            {notifications.unread} unread
          </span>
        )}
      </div>

      <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
        {items.length > 0 ? (
          items.map((notification: INotificationItem, index: number) => (
            <div
              key={index}
              className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                !notification.readAt
                  ? "bg-primary/5 border-primary/20"
                  : "bg-base-100 border-base-300/80"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  notification.type === "leave"
                    ? "bg-blue-500/10 text-blue-500"
                    : notification.type === "task" || notification.type === "project"
                      ? "bg-purple-500/10 text-purple-500"
                      : notification.type === "payroll"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : "bg-amber-500/10 text-amber-500"
                }`}
              >
                {notification.type === "leave" ? (
                  <HiOutlineCalendar className="text-lg" />
                ) : notification.type === "task" || notification.type === "project" ? (
                  <HiOutlineClipboardList className="text-lg" />
                ) : notification.type === "payroll" ? (
                  <HiOutlineCurrencyDollar className="text-lg" />
                ) : (
                  <HiOutlineBell className="text-lg" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-base-content leading-relaxed">
                  {notification.message}
                </p>
                <p className="text-[11px] text-base-content/50 mt-1 font-medium">
                  {customFormatDate(notification.timestamp, undefined, {
                    relative: true,
                  })}
                </p>
              </div>

              {!notification.readAt && (
                <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />
              )}
            </div>
          ))
        ) : (
          <p className="text-xs text-base-content/50 italic py-4 text-center">
            No notifications available.
          </p>
        )}
      </div>
    </div>
  );
}
